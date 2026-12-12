"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { computeFollowUp, retryKeysFrom, sanitizeTestHistory, topProgressSurahs, type TestResult } from "../../../lib/progress-stats";

type Surah = { number: number; name: string; englishName: string; numberOfAyahs: number; revelationType: string };
type ReviewItem = { dueDate: string; interval: number; reviewedAt: string | null; needsFixation?: boolean; mismatchCount?: number };
type ProgressRow = { surah: Surah; memorized: number; review: number; percent: number };
const API = "https://api.alquran.cloud/v1";
const MEMORIZATION_KEY = "sakina.quran.memorization.v1";
const SCHEDULE_KEY = "sakina.quran.review-schedule.v1";
const DAILY_TARGET_KEY = "sakina.quran.daily-target.v1";
const REVIEW_HISTORY_KEY = "sakina.quran.review-history.v1";
const REVIEW_DETAILS_KEY = "sakina.quran.review-details.v1";
const TEST_HISTORY_KEY = "sakina.quran.self-test-history.v1";

function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
const DEFAULT_DAILY_TARGET = 5;
// حدث داخلي يُطلق بعد كل كتابة من هذه الصفحة، لأن حدث "storage" لا يصل للتبويب نفسه.
const LOCAL_CHANGE_EVENT = "sakina:local-storage-change";
let clientClock: Date | null = null;

function subscribeToClientClock(onChange: () => void) {
  if (!clientClock) clientClock = new Date();
  onChange();
  return () => {};
}

function useClientClock() {
  return useSyncExternalStore(subscribeToClientClock, () => clientClock, () => null);
}

function subscribeToStorage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(LOCAL_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(LOCAL_CHANGE_EVENT, onChange);
  };
}

// يعيد النص الخام (primitive) لتبقى قيمة snapshot ثابتة بين الاستدعاءات.
function readRawValue(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function useStoredRaw(key: string): string | null {
  return useSyncExternalStore(subscribeToStorage, () => readRawValue(key), () => null);
}

function parseObject<T>(raw: string | null): T {
  if (!raw) return {} as T;
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as T) : ({} as T);
  } catch {
    return {} as T;
  }
}

function parseTestHistory(raw: string | null): TestResult[] {
  if (!raw) return [];
  try {
    return sanitizeTestHistory(JSON.parse(raw));
  } catch {
    return [];
  }
}

function parseDailyTarget(raw: string | null): number {
  const value = Number(raw);
  return Number.isInteger(value) && value >= 1 && value <= 50 ? value : DEFAULT_DAILY_TARGET;
}

export default function QuranProgressPage() {
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"all" | "started" | "completed">("all");
  const now = useClientClock();

  // البيانات المحفوظة تُقرأ عبر useSyncExternalStore (لا setState داخل useEffect).
  // نشتق القيم المحللة من النص الخام بـuseMemo، فتبقى المراجع ثابتة ما دام النص لم يتغير.
  const memorizationRaw = useStoredRaw(MEMORIZATION_KEY);
  const scheduleRaw = useStoredRaw(SCHEDULE_KEY);
  const reviewHistoryRaw = useStoredRaw(REVIEW_HISTORY_KEY);
  const reviewDetailsRaw = useStoredRaw(REVIEW_DETAILS_KEY);
  const historyRaw = useStoredRaw(TEST_HISTORY_KEY);
  const dailyTargetRaw = useStoredRaw(DAILY_TARGET_KEY);

  const memorization = useMemo(() => parseObject<Record<string, "memorized" | "review">>(memorizationRaw), [memorizationRaw]);
  const schedule = useMemo(() => parseObject<Record<string, ReviewItem>>(scheduleRaw), [scheduleRaw]);
  const reviewHistory = useMemo(() => parseObject<Record<string, number>>(reviewHistoryRaw), [reviewHistoryRaw]);
  const reviewDetails = useMemo(() => parseObject<Record<string, string[]>>(reviewDetailsRaw), [reviewDetailsRaw]);
  const history = useMemo(() => parseTestHistory(historyRaw), [historyRaw]);
  const dailyTarget = useMemo(() => parseDailyTarget(dailyTargetRaw), [dailyTargetRaw]);

  useEffect(() => {
    fetch(`${API}/surah`)
      .then((response) => { if (!response.ok) throw new Error(); return response.json(); })
      .then((result) => setSurahs(result.data as Surah[]))
      .catch(() => setError("تعذر تحميل فهرس السور. تحقق من الإنترنت ثم أعد المحاولة."))
      .finally(() => setLoading(false));
  }, []);

  const rows = useMemo<ProgressRow[]>(() => surahs.map((surah) => {
    let memorized = 0;
    let review = 0;
    for (let ayah = 1; ayah <= surah.numberOfAyahs; ayah++) {
      const status = memorization[`${surah.number}:${ayah}`];
      if (status === "memorized") memorized++;
      if (status === "review") review++;
    }
    return { surah, memorized, review, percent: Math.round((memorized / surah.numberOfAyahs) * 100) };
  }), [surahs, memorization]);

  const totalAyahs = rows.reduce((sum, row) => sum + row.surah.numberOfAyahs, 0);
  const totalMemorized = rows.reduce((sum, row) => sum + row.memorized, 0);
  const totalReview = rows.reduce((sum, row) => sum + row.review, 0);
  const overallPercent = totalAyahs ? Math.round((totalMemorized / totalAyahs) * 100) : 0;
  const today = now ? localDate(now) : "";
  const dueEntries = Object.entries(schedule).filter(([key, item]) =>
    /^\d+:\d+$/.test(key) && item && typeof item.dueDate === "string" && item.dueDate <= today && memorization[key] === "memorized"
  );
  const retryKeys = retryKeysFrom(history, memorization);
  const reviewPlanKeys = [...new Set([...dueEntries.map(([key]) => key), ...retryKeys])];
  const overdueCount = dueEntries.filter(([, item]) => item.dueDate < today).length;
  const dueTodayCount = dueEntries.filter(([, item]) => item.dueDate === today).length;
  const newAyahCount = Math.min(dailyTarget, Math.max(0, totalAyahs - totalMemorized));
  const nextUnmemorized = rows.find((row) => row.memorized < row.surah.numberOfAyahs);
  const nextAyah = nextUnmemorized
    ? Array.from({ length: nextUnmemorized.surah.numberOfAyahs }, (_, index) => index + 1)
        .find((ayah) => memorization[`${nextUnmemorized.surah.number}:${ayah}`] !== "memorized")
    : null;
  const visibleRows = rows.filter((row) => filter === "all" || (filter === "started" && row.memorized > 0 && row.memorized < row.surah.numberOfAyahs) || (filter === "completed" && row.memorized === row.surah.numberOfAyahs));

  // متابعة المراجعة: كل رقم مشتق من سجل مخزّن فعلياً، عبر مكتبة progress-stats.
  const followUp = computeFollowUp({ memorization, schedule, reviewHistory, reviewDetails, history, now: now ?? new Date(0) });
  const { scheduledKeys, reviewedAyahCount, fixationKeys, active7, active30, adherence7, adherence30, timeline, timelineMax } = followUp;
  const surahNames = new Map(surahs.map((surah) => [surah.number, surah.name]));
  const topSurahs = topProgressSurahs(rows, 3);

  function ayahLabel(key: string) {
    const [surah, ayah] = key.split(":").map(Number);
    return `${surahNames.get(surah) ?? surah} · الآية ${ayah.toLocaleString("ar")}`;
  }

  function changeTarget(value: number) {
    const safe = Math.min(50, Math.max(1, Math.floor(value) || 1));
    try {
      window.localStorage.setItem(DAILY_TARGET_KEY, String(safe));
    } catch {
      // تعذّر الحفظ (مساحة التخزين أو وضع خاص): نُبقي القيمة السابقة ظاهرة بدل إظهار قيمة غير محفوظة.
    }
    window.dispatchEvent(new Event(LOCAL_CHANGE_EVENT));
  }

  return (
    <main dir="rtl" className="min-h-screen bg-[#f5f6f0] px-4 py-6 text-[#1d3027]">
      <div className="mx-auto max-w-4xl">
        <Link href="/quran" className="text-sm text-[#688271]">← العودة إلى المصحف</Link>
        <header className="mb-6 mt-7 rounded-[28px] bg-[#174c38] p-6 text-white shadow-sm">
          <p className="text-sm text-[#e9d49a]">سَكِينَة · رحلتك مع القرآن</p>
          <h1 className="mt-3 text-3xl font-bold">إنجاز الحفظ</h1>
          <p className="mt-3 text-sm leading-7 text-[#e7efe7]">تابع ما حفظته في كل سورة، واضبط وردك اليومي للحفظ والمراجعة.</p>
          <div className="mt-6">
            <div className="flex items-end justify-between gap-3"><span className="text-sm text-[#e7efe7]">نسبة الحفظ الإجمالية</span><strong className="text-3xl tabular-nums">{overallPercent}%</strong></div>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-[#e9d49a] transition-all" style={{ width: `${overallPercent}%` }} /></div>
            <p className="mt-2 text-xs text-[#e7efe7]">{totalMemorized.toLocaleString("ar")} من {totalAyahs.toLocaleString("ar")} آية · قيد المراجعة يدوياً: {totalReview.toLocaleString("ar")}</p>
          </div>
        </header>

        <section className="mb-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#e1e7dd] bg-white p-4"><p className="text-xs text-[#68786d]">السور المكتملة</p><p className="mt-2 text-2xl font-bold text-[#174c38] tabular-nums">{rows.filter((row) => row.memorized === row.surah.numberOfAyahs).length} / 114</p></div>
          <div className="rounded-2xl border border-[#e1e7dd] bg-white p-4"><p className="text-xs text-[#68786d]">آيات قيد المراجعة</p><p className="mt-2 text-2xl font-bold text-[#80632d] tabular-nums">{totalReview}</p></div>
          <div className="rounded-2xl border border-[#e1e7dd] bg-white p-4"><p className="text-xs text-[#68786d]">مراجعات مستحقة اليوم</p><p className="mt-2 text-2xl font-bold text-[#174c38] tabular-nums">{dueEntries.length}</p></div>
        </section>

        <section className="mb-5 rounded-2xl border border-[#e1e7dd] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="font-bold text-[#174c38]">خطة اليوم · {today}</p><p className="mt-1 text-xs leading-6 text-[#68786d]">ورد حفظ جديد ثابت، مع مراجعة الآيات المستحقة أو التي أظهرت في آخر تسميع أنها تحتاج إلى تثبيت، ثم الانتقال إلى الحفظ الجديد.</p></div>
            <label className="flex items-center gap-2 text-sm"><span className="text-[#68786d]">آيات جديدة يومياً</span><input type="number" min="1" max="50" value={dailyTarget} onChange={(event) => changeTarget(Number(event.target.value))} className="w-16 rounded-lg border border-[#e1e7dd] bg-[#ffffff] px-2 py-2 text-center font-bold text-[#174c38]" /></label>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-[#f5f7f1] p-4"><p className="text-xs text-[#68786d]">الحفظ الجديد المقترح</p><p className="mt-1 text-xl font-bold text-[#174c38]">{newAyahCount} آيات</p><p className="mt-1 text-xs text-[#68786d]">{nextUnmemorized ? `ابدأ من ${nextUnmemorized.surah.name} · الآية ${nextAyah ?? "—"}` : "أتممت حفظ جميع الآيات المسجلة."}</p></div>
            <div className="rounded-xl bg-[#faf6eb] p-4"><p className="text-xs text-[#92763d]">مراجعة الحفظ السابق</p><p className="mt-1 text-xl font-bold text-[#80632d]">{reviewPlanKeys.length} آية ضمن مراجعة اليوم</p><p className="mt-1 text-xs text-[#92763d]">{dueTodayCount} موعدها اليوم · {overdueCount} متأخرة · {retryKeys.length} تحتاج تثبيتاً حسب آخر تسميع.</p></div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2"><Link href={nextUnmemorized && nextAyah ? `/quran?surah=${nextUnmemorized.surah.number}#ayah-${nextAyah}` : "/quran"} className="rounded-full bg-[#174c38] px-4 py-2.5 text-sm font-semibold text-white">ابدأ الحفظ من المصحف</Link><Link href="/quran/review" className="rounded-full border border-[#e1e7dd] px-4 py-2.5 text-sm font-semibold text-[#174c38]">ابدأ مراجعة اليوم ({reviewPlanKeys.length})</Link><Link href="/quran/test" className="rounded-full border border-[#e1e7dd] px-4 py-2.5 text-sm font-semibold text-[#174c38]">اختبر حفظك</Link></div>
        </section>

        <section className="mb-5">
          <h2 className="mb-3 font-bold text-[#174c38]">متابعة المراجعة</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#e1e7dd] bg-white p-4"><p className="text-xs text-[#68786d]">آيات محفوظة</p><p className="mt-2 text-2xl font-bold text-[#174c38] tabular-nums">{totalMemorized.toLocaleString("ar")}</p></div>
            <div className="rounded-2xl border border-[#e1e7dd] bg-white p-4"><p className="text-xs text-[#68786d]">مجدولة للمراجعة</p><p className="mt-2 text-2xl font-bold text-[#174c38] tabular-nums">{scheduledKeys.length.toLocaleString("ar")}</p><p className="mt-1 text-[11px] text-[#68786d]">لها موعد مراجعة قادم</p></div>
            <div className="rounded-2xl border border-[#e1e7dd] bg-white p-4"><p className="text-xs text-[#68786d]">مراجعات متأخرة</p><p className="mt-2 text-2xl font-bold text-[#80632d] tabular-nums">{overdueCount.toLocaleString("ar")}</p><p className="mt-1 text-[11px] text-[#68786d]">تجاوزت موعدها</p></div>
            <div className="rounded-2xl border border-[#e1e7dd] bg-white p-4"><p className="text-xs text-[#68786d]">آيات راجعتها فعلياً</p><p className="mt-2 text-2xl font-bold text-[#174c38] tabular-nums">{reviewedAyahCount.toLocaleString("ar")}</p><p className="mt-1 text-[11px] text-[#68786d]">من صفحة المراجعة، آخر 90 يوماً</p></div>
            <div className="rounded-2xl border border-[#e1e7dd] bg-white p-4"><p className="text-xs text-[#68786d]">الالتزام خلال 7 أيام</p><p className="mt-2 text-2xl font-bold text-[#174c38] tabular-nums">{adherence7}%</p><p className="mt-1 text-[11px] text-[#68786d]">{active7.toLocaleString("ar")} من 7 أيام بمراجعة</p></div>
            <div className="rounded-2xl border border-[#e1e7dd] bg-white p-4"><p className="text-xs text-[#68786d]">الالتزام خلال 30 يوماً</p><p className="mt-2 text-2xl font-bold text-[#174c38] tabular-nums">{adherence30}%</p><p className="mt-1 text-[11px] text-[#68786d]">{active30.toLocaleString("ar")} من 30 يوماً بمراجعة</p></div>
          </div>
          <p className="mt-2 text-xs leading-6 text-[#68786d]">«مجدولة» تعني آية محفوظة لها موعد مراجعة قادم. «راجعتها فعلياً» تحسب المراجعات المكتملة من صفحة المراجعة فقط. الالتزام هو نسبة الأيام التي سُجّلت فيها مراجعة.</p>
        </section>

        <section className="mb-5 rounded-2xl border border-[#e1e7dd] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-[#174c38]">نشاط آخر 30 يوماً</h2>
            <div className="flex gap-3 text-xs text-[#68786d]">
              <span className="flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#719477]" />مراجعات</span>
              <span className="flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#e0c27a]" />تسميعات</span>
            </div>
          </div>
          <div className="mt-4 flex h-32 items-end gap-[3px]" role="img" aria-label="رسم بياني لعدد المراجعات والتسميعات خلال آخر 30 يوماً">
            {timeline.map((day) => (
              <div key={day.date} title={`${day.date}: ${day.reviews} مراجعة، ${day.tests} تسميع`} className="flex h-full flex-1 items-end gap-[1px]">
                <div className="w-1/2 rounded-t-sm bg-[#719477]" style={{ height: `${(day.reviews / timelineMax) * 100}%`, minHeight: day.reviews ? 3 : 0 }} />
                <div className="w-1/2 rounded-t-sm bg-[#e0c27a]" style={{ height: `${(day.tests / timelineMax) * 100}%`, minHeight: day.tests ? 3 : 0 }} />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[10px] text-[#68786d]"><span>قبل 30 يوماً</span><span>اليوم</span></div>
          <p className="mt-3 text-xs leading-6 text-[#68786d]">يعرض الرسم عدد المراجعات المسجّلة وعدد محاولات التسميع في كل يوم. لا يُخزَّن تاريخ إضافة كل آية إلى الحفظ، لذلك لا يُعرض تطور الحفظ نفسه عبر الزمن. سجل التسميع يحتفظ بآخر 200 محاولة فقط.</p>
        </section>

        <section className="mb-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#e1e7dd] bg-white p-5">
            <h2 className="font-bold text-[#174c38]">أكثر السور تقدماً</h2>
            {topSurahs.length === 0 ? (
              <p className="mt-3 text-sm text-[#68786d]">لم تحدد أي آية محفوظة بعد.</p>
            ) : (
              <ol className="mt-3 space-y-3">
                {topSurahs.map((row, index) => (
                  <li key={row.surah.number} className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-[#174c38]">{index + 1}. {row.surah.name}</span>
                    <span className="shrink-0 font-bold tabular-nums text-[#80632d]">{row.percent}% · {row.memorized.toLocaleString("ar")} آية</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
          <div className="rounded-2xl border border-[#e1e7dd] bg-white p-5">
            <h2 className="font-bold text-[#174c38]">آيات تحتاج إلى تثبيت ({fixationKeys.length.toLocaleString("ar")})</h2>
            <p className="mt-1 text-xs leading-6 text-[#68786d]">آيات حفظتها وأظهر آخر تسميع أو مراجعة أنها تحتاج إلى تثبيت.</p>
            {fixationKeys.length === 0 ? (
              <p className="mt-3 text-sm text-[#68786d]">لا توجد آيات تحتاج إلى تثبيت حالياً.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {fixationKeys.slice(0, 10).map((key) => {
                  const [surah, ayah] = key.split(":");
                  return (
                    <li key={key}>
                      <Link href={`/quran?surah=${surah}#ayah-${ayah}`} className="block rounded-lg bg-[#faf6eb] px-3 py-2 text-sm text-[#80632d]">{ayahLabel(key)}</Link>
                    </li>
                  );
                })}
              </ul>
            )}
            {fixationKeys.length > 10 && <p className="mt-2 text-xs text-[#68786d]">وهناك {(fixationKeys.length - 10).toLocaleString("ar")} آية أخرى تحتاج إلى تثبيت لم تُعرض هنا.</p>}
          </div>
        </section>

        {error && <div role="alert" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{error}</div>}
        <section className="rounded-2xl border border-[#e1e7dd] bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="font-bold text-[#174c38]">تقدّم السور</h2><p className="mt-1 text-xs text-[#68786d]">يعتمد التقدم على الآيات التي حددتها «محفوظة» من المصحف.</p></div>
            <div className="flex gap-1 rounded-full bg-[#f1f4ee] p-1 text-xs">
              <button onClick={() => setFilter("all")} className={`rounded-full px-3 py-2 ${filter === "all" ? "bg-white font-bold text-[#174c38] shadow-sm" : "text-[#68786d]"}`}>الكل</button>
              <button onClick={() => setFilter("started")} className={`rounded-full px-3 py-2 ${filter === "started" ? "bg-white font-bold text-[#174c38] shadow-sm" : "text-[#68786d]"}`}>بدأت</button>
              <button onClick={() => setFilter("completed")} className={`rounded-full px-3 py-2 ${filter === "completed" ? "bg-white font-bold text-[#174c38] shadow-sm" : "text-[#68786d]"}`}>مكتملة</button>
            </div>
          </div>
          {loading && <p className="py-8 text-center text-sm text-[#68786d]">جارٍ تحميل فهرس القرآن...</p>}
          {!loading && <div className="mt-4 divide-y divide-[#edf0e9]">
            {visibleRows.map((row) => <div key={row.surah.number} className="py-3 first:pt-0 last:pb-0">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0"><p className="font-semibold text-[#174c38]">{row.surah.number}. {row.surah.name}</p><p className="mt-1 text-xs text-[#68786d]">{row.memorized} من {row.surah.numberOfAyahs} آية محفوظة</p></div>
                <span className="shrink-0 text-sm font-bold tabular-nums text-[#80632d]">{row.percent}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#edf1e9]"><div className="h-full rounded-full bg-[#719477]" style={{ width: `${row.percent}%` }} /></div>
            </div>)}
            {visibleRows.length === 0 && <p className="py-8 text-center text-sm text-[#68786d]">{filter === "completed" ? "لم تسجل أي سورة مكتملة بعد." : "لم تبدأ حفظ أي سورة بعد."}</p>}
          </div>}
        </section>
        <p className="mt-5 text-center text-xs leading-6 text-[#68786d]">تُحسب النسب من علامات الحفظ المخزنة محلياً على هذا الجهاز. تغيير هدف الحفظ اليومي لا يغيّر سجل حفظك.</p>
      </div>
    </main>
  );
}
