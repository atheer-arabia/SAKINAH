"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useClientValue, useStoredRaw, useStoredState, writeStoredRaw } from "../../lib/browser-state";

type Surah = { number: number; name: string; englishName: string; numberOfAyahs: number; revelationType: string };
type Ayah = { number: number; numberInSurah: number; text: string; page?: number; audio?: string };
type SurahResponse = { data: { ayahs: Ayah[] } };
type TafsirResponse = { data: { ayahs: { numberInSurah: number; text: string }[] } };

const API = "https://api.alquran.cloud/v1";
const BOOKMARK_KEY = "sakina.quran.bookmark.v1";
const LAST_READ_KEY = "sakina.quran.lastread.v1";
const MEMORIZATION_KEY = "sakina.quran.memorization.v1";
const REVIEW_SCHEDULE_KEY = "sakina.quran.review-schedule.v1";
const READING_LOG_KEY = "sakina.quran.reading-log.v1";

const JOURNEY_GOALS_KEY = "sakina.journey.goals.v1";
const JOURNEY_HISTORY_KEY = "sakina.journey.history.v1";
const emptyJourneyGoals = { quran: false, adhkar: false, prayer: false, learning: false };

function syncJourneyQuranGoal() {
  const today = toLocalDate(new Date());
  try {
    const savedGoals = JSON.parse(localStorage.getItem(JOURNEY_GOALS_KEY) || "null");
    const goals = { ...emptyJourneyGoals, ...(savedGoals?.date === today ? savedGoals.goals : {}), quran: true };
    if (!writeStoredRaw(JOURNEY_GOALS_KEY, JSON.stringify({ date: today, goals }))) return;
    const savedHistory = JSON.parse(localStorage.getItem(JOURNEY_HISTORY_KEY) || "[]");
    const history = Array.isArray(savedHistory) ? savedHistory.filter((item) => item && item.date !== today) : [];
    history.push({ date: today, goals });
    history.sort((a, b) => a.date.localeCompare(b.date));
    writeStoredRaw(JOURNEY_HISTORY_KEY, JSON.stringify(history.slice(-90)));
  } catch {
    // يظل موضع القراءة والعلامة محفوظين حتى إن تعذر تحديث الرحلة.
  }
}
type ReviewItem = { dueDate: string; interval: number; reviewedAt: string | null };

function toLocalDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

type AyahState = { surah: number; ayahs: Ayah[]; error: string };

// الدوال التالية ثابتة على مستوى الوحدة، لأن useStoredState يعتمد على ثباتها.
function readRequestedSurah(): number {
  if (typeof window === "undefined") return 0;
  const value = Number(new URLSearchParams(window.location.search).get("surah"));
  return Number.isInteger(value) && value >= 1 && value <= 114 ? value : 0;
}

function parseSurahNumber(raw: string | null): number | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return Number.isInteger(parsed?.surah) && parsed.surah >= 1 && parsed.surah <= 114 ? parsed.surah : null;
  } catch {
    return null;
  }
}

function parseObjectRecord<T>(raw: string | null): T {
  if (!raw) return {} as T;
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as T) : ({} as T);
  } catch {
    return {} as T;
  }
}

function parseBookmark(raw: string | null): { surah: number; ayah: number } | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return typeof parsed?.surah === "number" && typeof parsed?.ayah === "number" ? parsed : null;
  } catch {
    return null;
  }
}

function parseMemorization(raw: string | null) {
  return parseObjectRecord<Record<string, "memorized" | "review">>(raw);
}

function parseReviewSchedule(raw: string | null) {
  return parseObjectRecord<Record<string, ReviewItem>>(raw);
}

function parseReadingLog(raw: string | null) {
  return parseObjectRecord<Record<string, string[]>>(raw);
}

function serializeJson<T>(value: T): string {
  return JSON.stringify(value);
}

export default function QuranPage() {
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [loadingSurahs, setLoadingSurahs] = useState(true);
  const [listError, setListError] = useState("");
  const [search, setSearch] = useState("");

  // السورة المختارة: اختيار المستخدم أولاً، ثم رابط الصفحة، ثم آخر موضع قراءة، ثم الفاتحة.
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const requestedSurah = useClientValue(readRequestedSurah, 0);
  const lastReadRaw = useStoredRaw(LAST_READ_KEY);
  const lastReadSurah = useMemo(() => parseSurahNumber(lastReadRaw), [lastReadRaw]);
  const selected = selectedChoice ?? (requestedSurah > 0 ? requestedSurah : lastReadSurah) ?? 1;

  // الآيات تُحفظ مع رقم السورة التي تخصها، فلا تُعرض آيات سورة سابقة لسورة أخرى.
  const [ayahState, setAyahState] = useState<AyahState | null>(null);
  const ayahView = ayahState?.surah === selected ? ayahState : null;
  const loadingAyahs = ayahView === null;
  const ayahs = ayahView?.ayahs ?? [];
  const error = listError || (ayahView?.error ?? "");

  // التفسير مرتبط بالسورة نفسها، فيُخفى تلقائياً عند تغيير السورة.
  const [tafsirCache, setTafsirCache] = useState<{ surah: number; entries: Record<number, string> } | null>(null);
  const [tafsirOpenSurah, setTafsirOpenSurah] = useState<number | null>(null);
  const [tafsirErr, setTafsirErr] = useState<{ surah: number; message: string } | null>(null);
  const [loadingTafsir, setLoadingTafsir] = useState(false);
  const tafsir: Record<number, string> = tafsirCache?.surah === selected ? tafsirCache.entries : {};
  const showTafsir = tafsirOpenSurah === selected;
  const tafsirError = tafsirErr?.surah === selected ? tafsirErr.message : "";

  const [bookmark, setBookmark] = useStoredState(BOOKMARK_KEY, parseBookmark, serializeJson);
  const [memorized, setMemorized] = useStoredState(MEMORIZATION_KEY, parseMemorization, serializeJson);
  const [reviewSchedule, setReviewSchedule] = useStoredState(REVIEW_SCHEDULE_KEY, parseReviewSchedule, serializeJson);
  const [readingLog, setReadingLog] = useStoredState(READING_LOG_KEY, parseReadingLog, serializeJson);
  const today = useClientValue(() => toLocalDate(new Date()), "");
  const readAyahs = useMemo(() => {
    const keys = Array.isArray(readingLog[today]) ? readingLog[today] : [];
    return Object.fromEntries(keys.map((key) => [key, true])) as Record<string, boolean>;
  }, [readingLog, today]);

  useEffect(() => {
    fetch(`${API}/surah`)
      .then((response) => { if (!response.ok) throw new Error(); return response.json(); })
      .then((result) => setSurahs(result.data))
      .catch(() => setListError("تعذر الاتصال بمصدر القرآن. تحقق من الإنترنت ثم أعد المحاولة."))
      .finally(() => setLoadingSurahs(false));
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`${API}/surah/${selected}/ar.alafasy`)
      .then((response) => { if (!response.ok) throw new Error(); return response.json(); })
      .then((result: SurahResponse) => {
        if (!active) return;
        setAyahState({ surah: selected, ayahs: result.data.ayahs, error: "" });
        writeStoredRaw(LAST_READ_KEY, JSON.stringify({ surah: selected, ayah: 1 }));
      })
      .catch(() => {
        if (active) setAyahState({ surah: selected, ayahs: [], error: "لم نتمكن من تحميل آيات السورة. تحقق من اتصال الإنترنت." });
      });
    return () => { active = false; };
  }, [selected]);

  const currentSurah = surahs.find((surah) => surah.number === selected);
  const filteredSurahs = useMemo(() => {
    const value = search.trim().toLowerCase();
    if (!value) return surahs;
    return surahs.filter((surah) => surah.name.includes(value) || surah.englishName.toLowerCase().includes(value) || String(surah.number) === value);
  }, [search, surahs]);

  async function loadTafsir() {
    if (showTafsir) {
      setTafsirOpenSurah(null);
      return;
    }
    if (tafsirCache?.surah === selected && Object.keys(tafsirCache.entries).length > 0) {
      setTafsirOpenSurah(selected);
      return;
    }
    setLoadingTafsir(true);
    setTafsirErr(null);
    try {
      const response = await fetch(`${API}/surah/${selected}/ar.muyassar`);
      if (!response.ok) throw new Error("tafsir");
      const result: TafsirResponse = await response.json();
      const entries: Record<number, string> = Object.fromEntries(result.data.ayahs.map((ayah) => [ayah.numberInSurah, ayah.text]));
      setTafsirCache({ surah: selected, entries });
      setTafsirOpenSurah(selected);
    } catch {
      setTafsirErr({ surah: selected, message: "تعذر تحميل التفسير الميسر حالياً. يمكنك المحاولة لاحقاً." });
    } finally {
      setLoadingTafsir(false);
    }
  }

  function setAyahMemorization(ayah: number, status: "memorized" | "review" | null) {
    const key = `${selected}:${ayah}`;
    setMemorized((current) => {
      const next = { ...current };
      if (status) next[key] = status;
      else delete next[key];
      return next;
    });
  }

  function scheduleAyahReview(ayah: number, status: "memorized" | "review" | null) {
    const key = `${selected}:${ayah}`;
    setAyahMemorization(ayah, status);
    setReviewSchedule((current) => {
      const next = { ...current };
      if (status === "memorized") {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        next[key] = { dueDate: toLocalDate(tomorrow), interval: 1, reviewedAt: null };
      } else if (!status) {
        delete next[key];
      }
      return next;
    });
  }

  function completeAyahReview(ayah: number) {
    const key = `${selected}:${ayah}`;
    setReviewSchedule((current) => {
      const previous = current[key] ?? { dueDate: toLocalDate(new Date()), interval: 1, reviewedAt: null };
      const nextInterval = previous.interval === 1 ? 3 : previous.interval === 3 ? 7 : previous.interval === 7 ? 14 : 30;
      const due = new Date();
      due.setDate(due.getDate() + nextInterval);
      return { ...current, [key]: { dueDate: toLocalDate(due), interval: nextInterval, reviewedAt: toLocalDate(new Date()) } };
    });
    setAyahMemorization(ayah, "memorized");
  }

  function markAyahRead(ayah: number) {
    const dayKey = toLocalDate(new Date());
    const ayahKey = `${selected}:${ayah}`;
    setReadingLog((current) => {
      const log: Record<string, string[]> = { ...current };
      const todayKeys = Array.isArray(log[dayKey]) ? log[dayKey] : [];
      if (!todayKeys.includes(ayahKey)) log[dayKey] = [...todayKeys, ayahKey];
      const validDates = Object.keys(log).filter((date) => date.length === 10 && date[4] === "-" && date[7] === "-").sort();
      return Object.fromEntries(validDates.slice(-90).map((date) => [date, log[date]]));
    });
    syncJourneyQuranGoal();
  }

  function saveBookmark(ayah: number) {
    const value = { surah: selected, ayah };
    setBookmark(value);
    writeStoredRaw(LAST_READ_KEY, JSON.stringify(value));
  }

  return (
    <main dir="rtl" className="min-h-screen bg-[#f5f6f0] px-4 py-6 text-[#1d3027]">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="text-sm text-[#688271]">← العودة إلى الرئيسية</Link>
        <header className="mb-6 mt-7 rounded-[28px] bg-[#174c38] p-6 text-white shadow-sm">
          <p className="text-sm text-[#e9d49a]">سَكِينَة · القرآن الكريم</p>
          <h1 className="mt-3 text-3xl font-bold">وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا</h1>
          <p className="mt-3 text-sm leading-7 text-[#e7efe7]">المصحف الشريف مع التلاوة، وحفظ موضع القراءة والعلامة المرجعية على جهازك.</p>
          {bookmark && <button onClick={() => setSelectedChoice(bookmark.surah)} className="mt-5 rounded-full bg-[#e9d49a] px-4 py-2 text-sm font-bold text-[#234b37]">متابعة من {surahs.find((s) => s.number === bookmark.surah)?.name ?? `السورة ${bookmark.surah}`} · الآية {bookmark.ayah}</button>}
          <Link href="/quran/review" className="mt-4 inline-flex rounded-full border border-white/30 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">مراجعة الحفظ · جدول المراجعات</Link>
          <Link href="/quran/progress" className="mr-2 mt-4 inline-flex rounded-full border border-white/30 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">إنجاز الحفظ · الخطة اليومية</Link>
          <Link href="/quran/test" className="mt-4 inline-flex rounded-full border border-white/30 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">التسميع الذاتي · اختبر حفظك</Link>
        </header>

        <section className="mb-5 rounded-2xl border border-[#e1e7dd] bg-white p-4">
          <label htmlFor="surah-search" className="mb-2 block text-sm font-semibold">ابحث عن سورة</label>
          <input id="surah-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="اسم السورة أو رقمها..." className="w-full rounded-xl border border-[#e1e7dd] bg-[#ffffff] px-4 py-3 outline-none focus:border-[#8eaa91]" />
          <label htmlFor="surah-select" className="mb-2 mt-4 block text-sm font-semibold">اختر السورة</label>
          <select id="surah-select" value={selected} onChange={(event) => setSelectedChoice(Number(event.target.value))} className="w-full rounded-xl border border-[#e1e7dd] bg-white px-4 py-3">
            {filteredSurahs.map((surah) => <option key={surah.number} value={surah.number}>{surah.number}. {surah.name} — {surah.numberOfAyahs} آية</option>)}
          </select>
          {loadingSurahs && <p className="mt-2 text-xs text-[#829187]">جارٍ تحميل فهرس السور...</p>}
        </section>

        {currentSurah && <div className="mb-4 flex items-center justify-between rounded-2xl bg-[#e7efe7] px-4 py-3"><div><h2 className="font-bold">{currentSurah.name}</h2><p className="mt-1 text-xs text-[#68786d]">{currentSurah.revelationType === "Meccan" ? "مكية" : "مدنية"} · {currentSurah.numberOfAyahs} آية</p></div><span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#c9d7c8] text-lg text-[#8b7138]">{currentSurah.number}</span></div>}
        {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div>}
        {loadingAyahs && <div className="rounded-2xl bg-white p-8 text-center text-sm text-[#68786d]">جارٍ تحميل الآيات والتلاوة...</div>}

        {!loadingAyahs && ayahs.length > 0 && (() => {
          const done = ayahs.filter((ayah) => memorized[`${selected}:${ayah.numberInSurah}`] === "memorized").length;
          const review = ayahs.filter((ayah) => memorized[`${selected}:${ayah.numberInSurah}`] === "review").length;
          const due = ayahs.filter((ayah) => {
            const item = reviewSchedule[`${selected}:${ayah.numberInSurah}`];
            return item && today !== "" && item.dueDate <= today;
          }).length;
          return <section className="mb-4 rounded-2xl border border-[#e1e7dd] bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <div><p className="font-bold text-[#174c38]">متابعة الحفظ · {currentSurah?.name}</p><p className="mt-1 text-xs text-[#68786d]">سجّل الآيات التي أتممت حفظها أو تحتاج إلى مراجعتها.</p></div>
              <span className="text-sm font-bold tabular-nums text-[#174c38]">{done}/{ayahs.length}</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#edf1e9]"><div className="h-full rounded-full bg-[#6c946d] transition-all" style={{ width: `${(done / ayahs.length) * 100}%` }} /></div>
            <p className="mt-2 text-xs text-[#68786d]">محفوظة: {done} · معلّمة للمراجعة: {review} · مستحقة اليوم: {due}</p>
          </section>;
        })()}
        {!loadingAyahs && ayahs.length > 0 && <section className="rounded-3xl border border-[#e1e7dd] bg-white p-4 shadow-sm sm:p-6">
          {selected !== 1 && selected !== 9 && <div className="mb-5 text-center text-xl leading-loose text-[#9a7a3b]">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f5f7f1] p-3"><div><p className="text-sm font-bold text-[#174c38]">التفسير الميسر</p><p className="mt-1 text-xs text-[#68786d]">شرح موجز لمعاني الآيات من مصدر التفسير الميسر.</p></div><button type="button" onClick={loadTafsir} disabled={loadingTafsir} className="rounded-full bg-[#174c38] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{loadingTafsir ? "جارٍ تحميل التفسير..." : showTafsir ? "إخفاء التفسير" : "عرض التفسير"}</button></div>
          {tafsirError && <p role="alert" className="mb-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">{tafsirError}</p>}
          <div className="space-y-8">{(() => {
            const pages = ayahs.reduce<{ page: number; ayahs: Ayah[] }[]>((groups, ayah) => {
              const pageNumber = ayah.page ?? (groups.length ? groups[groups.length - 1].page : 1);
              let group = groups[groups.length - 1];
              if (!group || group.page !== pageNumber) {
                group = { page: pageNumber, ayahs: [] };
                groups.push(group);
              }
              group.ayahs.push(ayah);
              return groups;
            }, []);
            return pages.map((page) => <article key={page.page} className="overflow-hidden rounded-[26px] border border-[#dfd4b8] bg-[#fffdf6] shadow-[0_8px_28px_rgba(48,67,48,0.07)]">
              <div className="flex items-center justify-between border-b border-[#e9e1cf] bg-[#f7f3e8] px-4 py-2.5 text-xs text-[#806b43]">
                <span>{currentSurah?.name}</span><span>صفحة {page.page}</span>
              </div>
              <div className="px-4 py-6 sm:px-7 sm:py-8">
                <p className="text-justify text-center text-[25px] leading-[2.45] text-[#243d30] sm:text-[28px]" lang="ar">
                  {page.ayahs.map((ayah) => <span key={ayah.number} id={`ayah-${ayah.numberInSurah}`} className="inline">
                    {ayah.text} <span className="mx-1 inline-flex h-7 min-w-7 items-center justify-center rounded-full border border-[#d9c99c] px-1.5 align-middle text-[11px] text-[#92763d]">{ayah.numberInSurah}</span>{" "}
                  </span>)}
                </p>
                {page.ayahs.map((ayah) => <div key={`tools-${ayah.number}`} className="mt-3 border-t border-[#eee8da] pt-2 first:mt-5">
                  {showTafsir && <div className="mb-2 rounded-xl border-r-2 border-[#c6ad70] bg-[#faf8f1] p-3"><p className="mb-1 text-xs font-bold text-[#8b7138]">تفسير الآية {ayah.numberInSurah}</p><p className="text-sm leading-7 text-[#58675b]">{tafsir[ayah.numberInSurah] || "لا يتوفر تفسير لهذه الآية في المصدر."}</p></div>}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="ml-1 text-xs font-bold text-[#8b7138]">الآية {ayah.numberInSurah}</span>
                    <button type="button" onClick={() => markAyahRead(ayah.numberInSurah)} disabled={Boolean(readAyahs[`${selected}:${ayah.numberInSurah}`])} className={`rounded-full px-3 py-1.5 text-[11px] ${readAyahs[`${selected}:${ayah.numberInSurah}`] ? "bg-[#dcebdc] text-[#174c38]" : "bg-[#edf3ed] text-[#416c51]"}`}>{readAyahs[`${selected}:${ayah.numberInSurah}`] ? "✓ قُرئت اليوم" : "تسجيل القراءة"}</button>
                    <button type="button" onClick={() => scheduleAyahReview(ayah.numberInSurah, memorized[`${selected}:${ayah.numberInSurah}`] === "memorized" ? null : "memorized")} className={`rounded-full px-3 py-1.5 text-[11px] ${memorized[`${selected}:${ayah.numberInSurah}`] === "memorized" ? "bg-[#dcebdc] text-[#174c38]" : "bg-[#f1f4ee] text-[#68796b]"}`}>{memorized[`${selected}:${ayah.numberInSurah}`] === "memorized" ? "✓ محفوظة" : "تحديد كمحفوظة"}</button>
                    {reviewSchedule[`${selected}:${ayah.numberInSurah}`] && (() => {
                      const item = reviewSchedule[`${selected}:${ayah.numberInSurah}`];
                      const isDue = today !== "" && item.dueDate <= today;
                      return <button type="button" disabled={!isDue} onClick={() => completeAyahReview(ayah.numberInSurah)} className="rounded-full bg-[#f6ebd5] px-3 py-1.5 text-[11px] text-[#80632d] disabled:opacity-50">{isDue ? "تمت المراجعة" : `موعدها: ${item.dueDate}`}</button>;
                    })()}
                    <button type="button" onClick={() => setAyahMemorization(ayah.numberInSurah, memorized[`${selected}:${ayah.numberInSurah}`] === "review" ? null : "review")} className={`rounded-full px-3 py-1.5 text-[11px] ${memorized[`${selected}:${ayah.numberInSurah}`] === "review" ? "bg-[#f6ebd5] text-[#80632d]" : "bg-[#f1f4ee] text-[#68796b]"}`}>{memorized[`${selected}:${ayah.numberInSurah}`] === "review" ? "قيد المراجعة ✓" : "تحتاج مراجعة"}</button>
                    <button type="button" onClick={() => saveBookmark(ayah.numberInSurah)} className={`rounded-full px-3 py-1.5 text-[11px] ${bookmark?.surah === selected && bookmark.ayah === ayah.numberInSurah ? "bg-[#e9dfc2] text-[#715827]" : "bg-[#edf3ed] text-[#416c51]"}`}>{bookmark?.surah === selected && bookmark.ayah === ayah.numberInSurah ? "★ علامة محفوظة" : "☆ حفظ علامة"}</button>
                    {ayah.audio && <audio controls preload="none" className="h-8 max-w-full" src={ayah.audio} aria-label={`تلاوة الآية ${ayah.numberInSurah}`} />}
                  </div>
                </div>)}
              </div>
            </article>);
          })()}</div>
          <div className="mt-6 flex items-center justify-between gap-3"><button disabled={selected <= 1} onClick={() => { setSelectedChoice(selected - 1); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="rounded-full border border-[#e1e7dd] px-4 py-2 text-sm disabled:opacity-40">السورة السابقة</button><span className="text-xs text-[#87958a]">{selected} / 114</span><button disabled={selected >= 114} onClick={() => { setSelectedChoice(selected + 1); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="rounded-full bg-[#174c38] px-4 py-2 text-sm text-white disabled:opacity-40">السورة التالية</button></div>
        </section>}
        <p className="mt-5 text-center text-xs leading-6 text-[#68786d]">النص القرآني والتلاوة يُحمّلان من خدمة AlQuran Cloud عند توفر الإنترنت. العلامة المرجعية وموضع القراءة يُحفظان محلياً على جهازك.</p>
      </div>
    </main>
  );
}
