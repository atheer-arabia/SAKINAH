"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useClientValue, useStoredState } from "../../../lib/browser-state";

type Surah = { number: number; name: string; numberOfAyahs: number };
type Ayah = { numberInSurah: number; text: string; audio?: string };
type ReviewItem = { dueDate: string; interval: number; reviewedAt: string | null; needsFixation?: boolean; mismatchCount?: number };
type TestResult = { date: string; surah: number; ayah: number; rating: "mastered" | "retry"; matchedWords?: number; missingWords?: number; extraWords?: number; totalWords?: number };
type SpeechAlternativeLike = { transcript: string };
type SpeechResultLike = { 0: SpeechAlternativeLike; isFinal: boolean };
type SpeechEventLike = { resultIndex: number; results: ArrayLike<SpeechResultLike> };
type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

function normalizeArabic(value: string) {
  return value
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/ـ/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[ؤئ]/g, "ء")
    .replace(/[^\u0621-\u064A\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compareRecitation(expected: string, spoken: string) {
  const target = normalizeArabic(expected).split(" ").filter(Boolean);
  const heard = normalizeArabic(spoken).split(" ").filter(Boolean);
  const table = Array.from({ length: target.length + 1 }, () => Array<number>(heard.length + 1).fill(0));
  for (let i = 1; i <= target.length; i += 1) {
    for (let j = 1; j <= heard.length; j += 1) {
      table[i][j] = target[i - 1] === heard[j - 1]
        ? table[i - 1][j - 1] + 1
        : Math.max(table[i - 1][j], table[i][j - 1]);
    }
  }
  const aligned: Array<{ word: string; heard?: string; status: "matched" | "missing" | "extra" }> = [];
  let i = target.length;
  let j = heard.length;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && target[i - 1] === heard[j - 1]) {
      aligned.push({ word: target[i - 1], heard: heard[j - 1], status: "matched" });
      i -= 1;
      j -= 1;
    } else if (i > 0 && (j === 0 || table[i - 1][j] >= table[i][j - 1])) {
      aligned.push({ word: target[i - 1], status: "missing" });
      i -= 1;
    } else {
      aligned.push({ word: heard[j - 1], status: "extra" });
      j -= 1;
    }
  }
  aligned.reverse();
  const matched = aligned.filter((item) => item.status === "matched").length;
  return { rows: aligned, matched, total: target.length, extra: aligned.filter((item) => item.status === "extra").length };
}
const API = "https://api.alquran.cloud/v1";
const MEMORIZATION_KEY = "sakina.quran.memorization.v1";
const SCHEDULE_KEY = "sakina.quran.review-schedule.v1";
const TEST_HISTORY_KEY = "sakina.quran.self-test-history.v1";

function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
// دوال التحليل والتسلسل ثابتة على مستوى الوحدة، لأن useStoredState يعتمد على ثباتها.
function parseObjectRecord<T>(raw: string | null): T {
  if (!raw) return {} as T;
  try {
    const value: unknown = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value) ? (value as T) : ({} as T);
  } catch {
    return {} as T;
  }
}

function parseMemorization(raw: string | null) {
  return parseObjectRecord<Record<string, string>>(raw);
}

function parseSchedule(raw: string | null) {
  return parseObjectRecord<Record<string, ReviewItem>>(raw);
}

function parseHistory(raw: string | null): TestResult[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TestResult[]) : [];
  } catch {
    return [];
  }
}

function serializeJson<T>(value: T): string {
  return JSON.stringify(value);
}

function readSpeechSupport(): boolean {
  if (typeof window === "undefined") return false;
  const speechWindow = window as SpeechWindow;
  return Boolean(speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition);
}
function nextReviewInterval(interval: number) {
  if (interval <= 1) return 3;
  if (interval <= 3) return 7;
  if (interval <= 7) return 14;
  return 30;
}

export default function QuranSelfTestPage() {
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [selected, setSelected] = useState(1);
  const [sessionMode, setSessionMode] = useState<"smart" | "random">("smart");
  const [memorization, setMemorization] = useStoredState(MEMORIZATION_KEY, parseMemorization, serializeJson);
  const [schedule, setSchedule] = useStoredState(SCHEDULE_KEY, parseSchedule, serializeJson);
  const [ayahs, setAyahs] = useState<Ayah[]>([]);
  const [questionKeys, setQuestionKeys] = useState<string[]>([]);
  const [position, setPosition] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [answers, setAnswers] = useState<("mastered" | "retry")[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingAyahs, setLoadingAyahs] = useState(false);
  const [error, setError] = useState("");
  const [finished, setFinished] = useState(false);
  const [history, setHistory] = useStoredState(TEST_HISTORY_KEY, parseHistory, serializeJson);
  const today = useClientValue(() => localDate(new Date()), "");
  const speechSupported = useClientValue(readSpeechSupport, false);
  const [speechStatus, setSpeechStatus] = useState<"idle" | "listening" | "ended" | "error">("idle");
  const [speechError, setSpeechError] = useState("");
  const [transcript, setTranscript] = useState("");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    fetch(`${API}/surah`)
      .then((response) => { if (!response.ok) throw new Error(); return response.json(); })
      .then((result) => setSurahs(result.data as Surah[]))
      .catch(() => setError("تعذر تحميل فهرس السور. تحقق من الإنترنت ثم أعد المحاولة."))
      .finally(() => setLoading(false));
  }, []);

  const currentSurah = surahs.find((surah) => surah.number === selected);
  const candidates = useMemo(() => {
    if (!currentSurah) return [];
    return Array.from({ length: currentSurah.numberOfAyahs }, (_, index) => index + 1)
      .filter((ayah) => memorization[`${selected}:${ayah}`] === "memorized");
  }, [currentSurah, memorization, selected]);

  const smartCandidates = useMemo(() => {
    const latestRating = new Map<string, TestResult["rating"]>();
    for (const item of history) {
      const key = `${item.surah}:${item.ayah}`;
      if (!latestRating.has(key)) latestRating.set(key, item.rating);
    }
    const ranked = candidates.map((ayah) => {
      const key = `${selected}:${ayah}`;
      const review = schedule[key];
      const dueDate = review?.dueDate ?? today;
      const isDue = dueDate <= today;
      const overdueDays = isDue
        ? Math.max(0, Math.floor((new Date(`${today}T00:00:00`).getTime() - new Date(`${dueDate}T00:00:00`).getTime()) / 86400000))
        : 0;
      return {
        ayah,
        isDue,
        needsRetry: latestRating.get(key) === "retry",
        overdueDays,
        dueDate,
        interval: review?.interval ?? 1,
        reviewedAt: review?.reviewedAt ?? "",
      };
    });
    const dueItems = ranked.filter((item) => item.isDue);
    const pool = dueItems.length ? dueItems : ranked;
    return [...pool].sort((a, b) =>
      Number(b.needsRetry) - Number(a.needsRetry) ||
      b.overdueDays - a.overdueDays ||
      a.dueDate.localeCompare(b.dueDate) ||
      a.interval - b.interval ||
      a.reviewedAt.localeCompare(b.reviewedAt) ||
      a.ayah - b.ayah
    ).map((item) => item.ayah);
  }, [candidates, history, schedule, selected, today]);

  const currentAyahNumber = questionKeys[position] ? Number(questionKeys[position].split(":")[1]) : null;
  const currentAyah = ayahs.find((ayah) => ayah.numberInSurah === currentAyahNumber);
  const testedCount = answers.length;
  const masteredCount = answers.filter((answer) => answer === "mastered").length;

  function stopListening() {
    recognitionRef.current?.stop();
  }

  function startListening() {
    const speechWindow = window as SpeechWindow;
    const SpeechRecognitionConstructor = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!SpeechRecognitionConstructor) {
      setSpeechError("التعرّف الصوتي غير مدعوم في هذا المتصفح. يمكنك متابعة التسميع اليدوي.");
      setSpeechStatus("error");
      return;
    }
    recognitionRef.current?.abort();
    setTranscript("");
    setSpeechError("");
    setSpeechStatus("listening");
    try {
      const recognition = new SpeechRecognitionConstructor();
      recognition.lang = "ar-SA";
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.onresult = (event) => {
        let text = "";
        for (let index = 0; index < event.results.length; index += 1) {
          text += event.results[index][0].transcript + " ";
        }
        setTranscript(text.trim());
      };
      recognition.onerror = (event) => {
        const messages: Record<string, string> = {
          "not-allowed": "لم يُسمح باستخدام الميكروفون. راجع إذن الميكروفون للمتصفح.",
          "service-not-allowed": "خدمة التعرّف الصوتي غير متاحة أو غير مسموح بها.",
          "audio-capture": "لم يتم العثور على ميكروفون صالح.",
          network: "تعذر الاتصال بخدمة التعرّف الصوتي.",
          "no-speech": "لم يُلتقط كلام. حاول مجدداً وتحدث بوضوح.",
          aborted: "تم إيقاف الالتقاط الصوتي.",
        };
        setSpeechError(messages[event.error] || `تعذر إكمال التعرّف الصوتي: ${event.error}`);
        setSpeechStatus("error");
      };
      recognition.onend = () => {
        setSpeechStatus((current) => current === "listening" ? "ended" : current);
        recognitionRef.current = null;
      };
      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setSpeechStatus("error");
      setSpeechError("تعذر تشغيل الميكروفون. تحقق من إذن المتصفح ثم حاول مجدداً.");
    }
  }

  async function startTest() {
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    setTranscript("");
    setSpeechStatus("idle");
    setSpeechError("");
    setError("");
    setFinished(false);
    setRevealed(false);
    setAnswers([]);
    setPosition(0);
    if (!candidates.length) {
      setError("لا توجد آيات محددة كمحفوظة في هذه السورة. علّم بعض الآيات كمحفوظة من المصحف أولاً.");
      return;
    }
    setLoadingAyahs(true);
    try {
      const response = await fetch(`${API}/surah/${selected}/ar.alafasy`);
      if (!response.ok) throw new Error();
      const result = await response.json();
      const loaded = result.data.ayahs as Ayah[];
      const selectedAyahs = sessionMode === "smart"
        ? smartCandidates.slice(0, Math.min(5, smartCandidates.length))
        : [...candidates].sort(() => Math.random() - 0.5).slice(0, Math.min(5, candidates.length));
      setAyahs(loaded);
      setQuestionKeys(selectedAyahs.map((ayah) => `${selected}:${ayah}`));
    } catch {
      setError("تعذر تحميل آيات الاختبار. تحقق من اتصال الإنترنت ثم أعد المحاولة.");
    } finally {
      setLoadingAyahs(false);
    }
  }

  function recordAnswer(rating: "mastered" | "retry") {
    if (!currentAyahNumber || !currentAyah) return;
    const key = `${selected}:${currentAyahNumber}`;
    const today = localDate(new Date());
    const previous = schedule[key] ?? { dueDate: today, interval: 1, reviewedAt: null };
    const comparison = transcript.trim() ? compareRecitation(currentAyah.text, transcript) : null;
    const mismatchCount = comparison ? comparison.rows.filter((row) => row.status !== "matched").length : 0;
    const needsFixation = rating === "retry";
    const interval = rating === "mastered" ? nextReviewInterval(previous.interval) : 1;
    const due = new Date();
    due.setDate(due.getDate() + (rating === "mastered" ? interval : 1));
    const nextSchedule = {
      ...schedule,
      [key]: {
        dueDate: localDate(due),
        interval,
        reviewedAt: today,
        needsFixation,
        mismatchCount: comparison ? mismatchCount : 0,
      },
    };
    const nextMemorization = { ...memorization, [key]: "memorized" };
    const result: TestResult = {
      date: today, surah: selected, ayah: currentAyahNumber, rating,
      ...(comparison ? {
        matchedWords: comparison.matched,
        missingWords: comparison.rows.filter((row) => row.status === "missing").length,
        extraWords: comparison.extra,
        totalWords: comparison.total,
      } : {}),
    };
    const nextHistory = [result, ...history].slice(0, 200);
    setSchedule(nextSchedule);
    setMemorization(nextMemorization);
    setHistory(nextHistory);
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    setTranscript("");
    setSpeechStatus("idle");
    setSpeechError("");
    setAnswers((current) => [...current, rating]);
    setRevealed(false);
    if (position + 1 >= questionKeys.length) setFinished(true);
    else setPosition((current) => current + 1);
  }

  function resetTest() {
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    setTranscript("");
    setSpeechStatus("idle");
    setSpeechError("");
    setQuestionKeys([]);
    setAyahs([]);
    setAnswers([]);
    setPosition(0);
    setRevealed(false);
    setFinished(false);
    setError("");
  }

  const todayHistory = today ? history.filter((item) => item.date === today) : [];
  const todayMastered = todayHistory.filter((item) => item.rating === "mastered").length;
  const weeklyStats = useMemo(() => {
    if (!today) {
      return { days: [], recentHistory: history.slice(0, 10).map((item) => ({
        ...item,
        surahName: surahs.find((surah) => surah.number === item.surah)?.name ?? `سورة رقم ${item.surah}`,
      })), total: 0, mastered: 0, retry: 0, needsReview: [], maxDaily: 1 };
    }
    const baseDate = new Date(`${today}T12:00:00`);
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(baseDate);
      date.setDate(date.getDate() - (6 - index));
      const key = localDate(date);
      const entries = history.filter((item) => item.date === key);
      return {
        key,
        label: new Intl.DateTimeFormat("ar", { weekday: "short" }).format(date),
        total: entries.length,
        mastered: entries.filter((item) => item.rating === "mastered").length,
        retry: entries.filter((item) => item.rating === "retry").length,
      };
    });
    const seen = new Set<string>();
    const latestByAyah = history.filter((item) => {
      const key = `${item.surah}:${item.ayah}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const needsReview = latestByAyah
      .filter((item) => item.rating === "retry")
      .slice(0, 8)
      .map((item) => ({
        ...item,
        surahName: surahs.find((surah) => surah.number === item.surah)?.name ?? `سورة رقم ${item.surah}`,
      }));
    const recentHistory = history.slice(0, 10).map((item) => ({
      ...item,
      surahName: surahs.find((surah) => surah.number === item.surah)?.name ?? `سورة رقم ${item.surah}`,
    }));
    return {
      days,
      recentHistory,
      total: days.reduce((sum, day) => sum + day.total, 0),
      mastered: days.reduce((sum, day) => sum + day.mastered, 0),
      retry: days.reduce((sum, day) => sum + day.retry, 0),
      needsReview,
      maxDaily: Math.max(1, ...days.map((day) => day.total)),
    };
  }, [history, surahs, today]);

  return (
    <main dir="rtl" className="min-h-screen bg-[#f5f6f0] px-4 py-6 text-[#1d3027]">
      <div className="mx-auto max-w-3xl">
        <Link href="/quran" className="text-sm text-[#688271]">← العودة إلى المصحف</Link>
        <header className="mb-6 mt-7 rounded-[28px] bg-[#174c38] p-6 text-white shadow-sm">
          <p className="text-sm text-[#e9d49a]">سَكِينَة · اختبر تثبيت حفظك</p>
          <h1 className="mt-3 text-3xl font-bold">التسميع الذاتي</h1>
          <p className="mt-3 text-sm leading-7 text-[#e7efe7]">اختر سورة، استحضر الآية من حفظك، ويمكنك استخدام الميكروفون لعرض تفريغ تقريبي للكلام. القرار النهائي في تقييم الحفظ لك.</p>
          <div className="mt-5 flex gap-3">
            <div className="rounded-xl bg-white/10 px-4 py-3"><p className="text-xs text-[#e7efe7]">أسئلة اليوم</p><p className="mt-1 text-2xl font-bold tabular-nums">{todayHistory.length}</p></div>
            <div className="rounded-xl bg-white/10 px-4 py-3"><p className="text-xs text-[#e7efe7]">إتقان اليوم</p><p className="mt-1 text-2xl font-bold tabular-nums">{todayMastered}</p></div>
          </div>
        </header>

        <section className="mb-5 rounded-2xl border border-[#e1e7dd] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-[#174c38]">سجل تقدمك</h2>
            <span className="text-xs text-[#68786d]">آخر 7 أيام · محفوظ على هذا الجهاز</span>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-[#f5f7f1] p-3 text-center">
              <p className="text-xs text-[#68786d]">محاولات</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-[#174c38]">{weeklyStats.total}</p>
            </div>
            <div className="rounded-xl bg-[#e7efe7] p-3 text-center">
              <p className="text-xs text-[#688271]">متقنة</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-[#174c38]">{weeklyStats.mastered}</p>
            </div>
            <div className="rounded-xl bg-[#faf0df] p-3 text-center">
              <p className="text-xs text-[#80632d]">تحتاج مراجعة</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-[#80632d]">{weeklyStats.retry}</p>
            </div>
          </div>
          <div className="mt-5">
            <p className="mb-3 text-xs font-semibold text-[#688271]">نشاط التسميع اليومي</p>
            <div className="grid grid-cols-7 items-end gap-2">
              {weeklyStats.days.map((day) => <div key={day.key} className="flex min-w-0 flex-col items-center gap-2">
                <span className="text-[10px] tabular-nums text-[#68786d]">{day.total}</span>
                <div className="flex h-24 w-full items-end overflow-hidden rounded-md bg-[#f1f4ed]">
                  <div className="flex w-full flex-col justify-end" style={{ height: "100%" }}>
                    <div className="w-full bg-[#d8b875]" style={{ height: `${(day.retry / weeklyStats.maxDaily) * 100}%` }} />
                    <div className="w-full bg-[#719477]" style={{ height: `${(day.mastered / weeklyStats.maxDaily) * 100}%` }} />
                  </div>
                </div>
                <span className="text-[10px] text-[#68786d]">{day.label}</span>
              </div>)}
            </div>
            <div className="mt-3 flex flex-wrap gap-4 text-[11px] text-[#68786d]">
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-[#719477]" /> متقن</span>
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-[#d8b875]" /> يحتاج مراجعة</span>
            </div>
          </div>
          <div className="mt-5 border-t border-[#edf0e9] pt-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#174c38]">آيات تحتاج إلى إعادة مراجعة</h3>
              <span className="text-xs text-[#68786d]">حسب آخر تقييم لكل آية</span>
            </div>
            {weeklyStats.needsReview.length ? <ul className="mt-3 divide-y divide-[#edf0e9]">
              {weeklyStats.needsReview.map((item) => <li key={`${item.surah}:${item.ayah}`} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-semibold text-[#174c38]">{item.surahName} · الآية {item.ayah}</p>
                  <p className="mt-1 text-[11px] text-[#68786d]">آخر تقييم: {item.date}</p>
                </div>
                <span className="shrink-0 rounded-full bg-[#faf0df] px-3 py-1.5 text-xs font-semibold text-[#80632d]">تحتاج مراجعة</span>
              </li>)}
            </ul> : <p className="mt-3 rounded-xl bg-[#f5f7f1] p-3 text-xs leading-6 text-[#68786d]">لا توجد آيات مسجلة حالياً على أنها تحتاج إلى مراجعة. استمر في جلسات التسميع لتحديث هذا السجل.</p>}
            {weeklyStats.needsReview.length > 0 && <p className="mt-2 text-[11px] leading-5 text-[#68786d]">تظهر هنا حتى 8 آيات، وفق أحدث تقييم محفوظ لكل آية. أعد اختبارها من جلسة التسميع المعتادة.</p>}
          </div>
          <div className="mt-5 border-t border-[#edf0e9] pt-4">
            <h3 className="text-sm font-bold text-[#174c38]">آخر محاولاتك</h3>
            {weeklyStats.recentHistory.length ? <ul className="mt-2 divide-y divide-[#edf0e9]">
              {weeklyStats.recentHistory.map((item, index) => <li key={`${item.date}:${item.surah}:${item.ayah}:${index}`} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-semibold text-[#174c38]">{item.surahName} · الآية {item.ayah}</p>
                  <p className="mt-1 text-[11px] text-[#68786d]">{item.date}</p>
                </div>
                <span className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${item.rating === "mastered" ? "bg-[#e7efe7] text-[#174c38]" : "bg-[#faf0df] text-[#80632d]"}`}>{item.rating === "mastered" ? "متقن" : "تحتاج مراجعة"}</span>
              </li>)}
            </ul> : <p className="mt-3 text-xs text-[#68786d]">لم تسجل أي محاولة بعد. ستظهر نتائجك هنا بعد أول جلسة.</p>}
          </div>
        </section>

        {!questionKeys.length && !finished && <section className="rounded-2xl border border-[#e1e7dd] bg-white p-5">
          <h2 className="font-bold text-[#174c38]">إعداد جلسة التسميع</h2>
          <label htmlFor="test-surah" className="mb-2 mt-4 block text-sm font-semibold">اختر السورة</label>
          <select id="test-surah" value={selected} onChange={(event) => setSelected(Number(event.target.value))} className="w-full rounded-xl border border-[#e1e7dd] bg-white px-4 py-3">
            {surahs.map((surah) => <option key={surah.number} value={surah.number}>{surah.number}. {surah.name}</option>)}
          </select>
          <div className="mt-4 rounded-xl bg-[#f5f7f1] p-4">
            <p className="text-sm font-bold text-[#174c38]">{currentSurah?.name ?? "السورة المحددة"}</p>
            <p className="mt-1 text-xs leading-6 text-[#68786d]">لديك {candidates.length} آية مسجلة كمحفوظة. {smartCandidates.length} آية ضمن قائمة أولوية المراجعة الذكية حالياً.</p>
          </div>
          <fieldset className="mt-4">
            <legend className="mb-2 text-sm font-semibold text-[#174c38]">طريقة اختيار الآيات</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${sessionMode === "smart" ? "border-[#719477] bg-[#f1f6ef]" : "border-[#e1e7dd]"}`}>
                <input type="radio" name="session-mode" value="smart" checked={sessionMode === "smart"} onChange={() => setSessionMode("smart")} className="mt-1 accent-[#174c38]" />
                <span><span className="block text-sm font-bold text-[#174c38]">مراجعة ذكية</span><span className="mt-1 block text-xs leading-5 text-[#68786d]">تبدأ بالآيات المستحقة والمتأخرة والتي احتاجت مراجعة سابقاً.</span></span>
              </label>
              <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${sessionMode === "random" ? "border-[#719477] bg-[#f1f6ef]" : "border-[#e1e7dd]"}`}>
                <input type="radio" name="session-mode" value="random" checked={sessionMode === "random"} onChange={() => setSessionMode("random")} className="mt-1 accent-[#174c38]" />
                <span><span className="block text-sm font-bold text-[#174c38]">اختيار عشوائي</span><span className="mt-1 block text-xs leading-5 text-[#68786d]">اختبر آيات مختلفة من كامل محفوظك في السورة.</span></span>
              </label>
            </div>
          </fieldset>
          {loading && <p className="mt-3 text-xs text-[#68786d]">جارٍ تحميل فهرس السور...</p>}
          {error && <p role="alert" className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{error}</p>}
          <button type="button" disabled={loading || loadingAyahs || !candidates.length} onClick={startTest} className="mt-5 w-full rounded-full bg-[#174c38] px-5 py-3 text-sm font-semibold text-white disabled:opacity-40">{loadingAyahs ? "جارٍ إعداد الأسئلة..." : "ابدأ التسميع"}</button>
          <p className="mt-3 text-center text-xs text-[#68786d]">لا تظهر إلا الآيات التي سبق أن علّمتها كمحفوظة.</p>
        </section>}

        {questionKeys.length > 0 && !finished && currentAyahNumber !== null && <section className="rounded-2xl border border-[#e1e7dd] bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <span className="rounded-full bg-[#e7efe7] px-3 py-1.5 text-xs font-semibold text-[#174c38]">{currentSurah?.name} · الآية {currentAyahNumber}</span>
            <span className="text-xs tabular-nums text-[#68786d]">السؤال {position + 1} من {questionKeys.length}</span>
          </div>
          <div className="mt-5 h-2 overflow-hidden rounded-full bg-[#edf1e9]"><div className="h-full rounded-full bg-[#719477]" style={{ width: `${((position + 1) / questionKeys.length) * 100}%` }} /></div>
          <div className="my-8 rounded-2xl bg-[#f5f7f1] px-4 py-10 text-center">
            <p className="text-sm font-semibold text-[#174c38]">استحضر الآية من حفظك</p>
            <p className="mt-3 text-sm leading-7 text-[#68786d]">حاول تسميع الآية بصوت مسموع قبل كشف النص، ثم قارن تلاوتك بالنص.</p>
            {revealed ? <p className="mt-6 text-right text-[25px] leading-[2.2] text-[#243d30]">{currentAyah?.text ?? "تعذر العثور على نص الآية."}</p> : <div className="mt-6 text-3xl tracking-[0.4em] text-[#b8c7b8]">•••••</div>}
          </div>
          <div className="mb-5 rounded-2xl border border-[#e1e7dd] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-[#174c38]">التسميع عبر الميكروفون</p>
              <span className="text-xs text-[#68786d]">{!speechSupported ? "غير مدعوم في هذا المتصفح" : speechStatus === "listening" ? "يستمع الآن..." : speechStatus === "ended" ? "انتهى الالتقاط" : speechStatus === "error" ? "تعذر الالتقاط" : "جاهز"}</span>
            </div>
            <p className="mt-2 text-xs leading-6 text-[#68786d]">اضغط للبدء وتحدث بالآية. قد يعتمد التعرف على خدمة المتصفح أو النظام وقد يحتاج إلى الإنترنت؛ لا يرسل التطبيق تسجيلاً صوتياً إلى خادمه، لكن لا يمكن ضمان أن المعالجة الصوتية محلية.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {speechStatus === "listening" ? <button type="button" onClick={stopListening} className="rounded-full bg-[#80632d] px-4 py-2.5 text-sm font-semibold text-white">إيقاف الاستماع</button> : <button type="button" disabled={!speechSupported} onClick={startListening} className="rounded-full bg-[#174c38] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40">ابدأ التسميع الصوتي</button>}
              {transcript && <button type="button" onClick={() => { setTranscript(""); setSpeechError(""); setSpeechStatus("idle"); }} className="rounded-full border border-[#e1e7dd] px-4 py-2.5 text-sm text-[#68786d]">مسح النص</button>}
            </div>
            {speechError && <p role="alert" className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-6 text-amber-800">{speechError}</p>}
            {transcript && <div className="mt-3 rounded-xl bg-[#f5f7f1] p-3">
              <p className="text-xs font-semibold text-[#688271]">النص الذي تعرّف عليه المتصفح</p>
              <p className="mt-2 text-base leading-8 text-[#243d30]">{transcript}</p>
            </div>}
            {!speechSupported && <p className="mt-2 text-xs text-[#68786d]">طريقة التسميع اليدوي تبقى متاحة أدناه.</p>}
          </div>
          {!revealed ? <button type="button" onClick={() => setRevealed(true)} className="w-full rounded-full bg-[#174c38] px-5 py-3 text-sm font-semibold text-white">اكشف نص الآية وقارن</button> : <div>
            {currentAyah?.audio && <audio controls preload="none" src={currentAyah.audio} className="mb-4 w-full" aria-label="استمع إلى تلاوة الآية للمقارنة" />}
            {transcript && currentAyah?.text && <div className="mb-5 rounded-xl border border-[#e1e7dd] p-4">
              <p className="text-sm font-bold text-[#174c38]">مقارنة تقريبية للكلمات</p>
              <p className="mt-1 text-xs leading-6 text-[#68786d]">هذه مقارنة نصية آلية غير دقيقة بالضرورة؛ قد يخطئ التعرف الصوتي، ولا تقيس التجويد أو صحة التلاوة شرعياً.</p>
              {(() => {
                const comparison = compareRecitation(currentAyah.text, transcript);
                return <>
                  <p className="mt-3 text-xs font-semibold text-[#688271]">تطابق {comparison.matched} من {comparison.total} كلمة بحسب ترتيب الكلمات</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {comparison.rows.map((row, index) => <span key={index} className={`rounded-lg px-2 py-1 text-sm ${row.status === "matched" ? "bg-[#e5efe4] text-[#174c38]" : row.status === "missing" ? "bg-[#faf0df] text-[#80632d]" : "bg-[#e8edf7] text-[#40577c]"}`}>{row.status === "extra" ? `+ ${row.word}` : row.status === "missing" ? `− ${row.word}` : row.word}</span>)}
                  </div>
                  {comparison.extra > 0 && <p className="mt-2 text-xs text-[#68786d]">كلمات إضافية في النص المسموع: {comparison.extra}</p>}
                </>;
              })()}
            </div>}
            <p className="mb-3 text-center text-sm font-semibold text-[#174c38]">كيف كان تسميعك؟</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={() => recordAnswer("mastered")} className="rounded-xl bg-[#e5efe4] px-4 py-3 text-sm font-bold text-[#174c38]">متقن · أديتها بشكل صحيح</button>
              <button type="button" onClick={() => recordAnswer("retry")} className="rounded-xl bg-[#faf0df] px-4 py-3 text-sm font-bold text-[#80632d]">أحتاج إلى مراجعة</button>
            </div>
          </div>}
          <button type="button" onClick={resetTest} className="mt-5 w-full rounded-full border border-[#e1e7dd] px-4 py-2.5 text-xs text-[#68786d]">إنهاء الجلسة</button>
        </section>}

        {finished && <section className="rounded-2xl border border-[#e1e7dd] bg-white p-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#e7efe7] text-2xl text-[#52765a]">✓</div>
          <h2 className="mt-4 text-2xl font-bold text-[#174c38]">انتهت جلسة التسميع</h2>
          <p className="mt-2 text-sm text-[#68786d]">أجبت عن {testedCount} آيات، وأتقنت {masteredCount} منها.</p>
          <div className="mt-5 h-3 overflow-hidden rounded-full bg-[#edf1e9]"><div className="h-full rounded-full bg-[#719477]" style={{ width: `${testedCount ? (masteredCount / testedCount) * 100 : 0}%` }} /></div>
          <p className="mt-3 text-sm font-bold text-[#174c38]">{testedCount ? Math.round((masteredCount / testedCount) * 100) : 0}% إتقان في هذه الجلسة</p>
          <p className="mt-3 text-xs leading-6 text-[#68786d]">تم تحديث مواعيد المراجعة وفق تقييمك. الآيات التي تحتاج إلى مراجعة ستعود خلال يوم، والآيات المتقنة تنتقل إلى الفاصل التالي.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2"><button type="button" onClick={resetTest} className="rounded-full bg-[#174c38] px-5 py-3 text-sm font-semibold text-white">جلسة جديدة</button><Link href="/quran/progress" className="rounded-full border border-[#e1e7dd] px-5 py-3 text-sm font-semibold text-[#174c38]">عرض إنجاز الحفظ</Link></div>
        </section>}

        <p className="mt-5 text-center text-xs leading-6 text-[#68786d]">التقييم النهائي يعتمد على مراجعتك الشخصية. تفريغ الكلام ومقارنة الكلمات مساعدان تقريبيان فقط ولا يصححان التجويد أو يحكمان على صحة التلاوة. تُحفظ نتائج الجلسات ومواعيد المراجعة على هذا الجهاز.</p>
      </div>
    </main>
  );
}
