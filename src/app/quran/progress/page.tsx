"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type Surah = { number: number; name: string; englishName: string; numberOfAyahs: number; revelationType: string };
type ReviewItem = { dueDate: string; interval: number; reviewedAt: string | null };
type ProgressRow = { surah: Surah; memorized: number; review: number; percent: number };
const API = "https://api.alquran.cloud/v1";
const MEMORIZATION_KEY = "sakina.quran.memorization.v1";
const SCHEDULE_KEY = "sakina.quran.review-schedule.v1";
const DAILY_TARGET_KEY = "sakina.quran.daily-target.v1";

function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function readObject<T>(key: string): T {
  try {
    const value = localStorage.getItem(key);
    if (!value) return {} as T;
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {} as T;
  } catch {
    return {} as T;
  }
}

export default function QuranProgressPage() {
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [memorization, setMemorization] = useState<Record<string, "memorized" | "review">>({});
  const [schedule, setSchedule] = useState<Record<string, ReviewItem>>({});
  const [history, setHistory] = useState<Array<{ date: string; surah: number; ayah: number; rating: "mastered" | "retry" }>>([]);
  const [dailyTarget, setDailyTarget] = useState(5);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"all" | "started" | "completed">("all");

  useEffect(() => {
    setMemorization(readObject<Record<string, "memorized" | "review">>(MEMORIZATION_KEY));
    setSchedule(readObject<Record<string, ReviewItem>>(SCHEDULE_KEY));
    try {
      const rawHistory = localStorage.getItem("sakina.quran.self-test-history.v1");
      const parsedHistory = rawHistory ? JSON.parse(rawHistory) : [];
      if (Array.isArray(parsedHistory)) setHistory(parsedHistory);
    } catch { /* تجاهل سجل التسميع التالف */ }
    const savedTarget = Number(localStorage.getItem(DAILY_TARGET_KEY));
    if (Number.isInteger(savedTarget) && savedTarget >= 1 && savedTarget <= 50) setDailyTarget(savedTarget);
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
  const today = localDate(new Date());
  const latestRating = new Map<string, "mastered" | "retry">();
  for (const item of history) {
    const key = `${item.surah}:${item.ayah}`;
    if (!latestRating.has(key)) latestRating.set(key, item.rating);
  }
  const dueEntries = Object.entries(schedule).filter(([key, item]) =>
    /^\d+:\d+$/.test(key) && item && typeof item.dueDate === "string" && item.dueDate <= today && memorization[key] === "memorized"
  );
  const retryKeys = [...latestRating.entries()]
    .filter(([key, rating]) => rating === "retry" && memorization[key] === "memorized")
    .map(([key]) => key);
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

  function changeTarget(value: number) {
    const safe = Math.min(50, Math.max(1, Math.floor(value) || 1));
    setDailyTarget(safe);
    localStorage.setItem(DAILY_TARGET_KEY, String(safe));
  }

  return (
    <main dir="rtl" className="min-h-screen bg-[#f7f8f3] px-4 py-6 text-[#20392d]">
      <div className="mx-auto max-w-4xl">
        <Link href="/quran" className="text-sm text-[#688271]">← العودة إلى المصحف</Link>
        <header className="mb-6 mt-7 rounded-[28px] bg-[#175c40] p-6 text-white shadow-sm">
          <p className="text-sm text-[#e8d7a8]">سَكِينَة · رحلتك مع القرآن</p>
          <h1 className="mt-3 text-3xl font-bold">إنجاز الحفظ</h1>
          <p className="mt-3 text-sm leading-7 text-[#e1eee5]">تابع ما حفظته في كل سورة، واضبط وردك اليومي للحفظ والمراجعة.</p>
          <div className="mt-6">
            <div className="flex items-end justify-between gap-3"><span className="text-sm text-[#e1eee5]">نسبة الحفظ الإجمالية</span><strong className="text-3xl tabular-nums">{overallPercent}%</strong></div>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-[#e8d49b] transition-all" style={{ width: `${overallPercent}%` }} /></div>
            <p className="mt-2 text-xs text-[#e1eee5]">{totalMemorized.toLocaleString("ar")} من {totalAyahs.toLocaleString("ar")} آية · قيد المراجعة يدوياً: {totalReview.toLocaleString("ar")}</p>
          </div>
        </header>

        <section className="mb-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#e5e9df] bg-white p-4"><p className="text-xs text-[#849187]">السور المكتملة</p><p className="mt-2 text-2xl font-bold text-[#315c43] tabular-nums">{rows.filter((row) => row.memorized === row.surah.numberOfAyahs).length} / 114</p></div>
          <div className="rounded-2xl border border-[#e5e9df] bg-white p-4"><p className="text-xs text-[#849187]">آيات قيد المراجعة</p><p className="mt-2 text-2xl font-bold text-[#80632d] tabular-nums">{totalReview}</p></div>
          <div className="rounded-2xl border border-[#e5e9df] bg-white p-4"><p className="text-xs text-[#849187]">مراجعات مستحقة اليوم</p><p className="mt-2 text-2xl font-bold text-[#315c43] tabular-nums">{dueEntries.length}</p></div>
        </section>

        <section className="mb-5 rounded-2xl border border-[#e5e9df] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="font-bold text-[#315c43]">خطة اليوم · {today}</p><p className="mt-1 text-xs leading-6 text-[#849187]">ورد حفظ جديد ثابت، مع مراجعة الآيات المستحقة أو التي أظهرت في آخر تسميع أنها تحتاج إلى تثبيت، ثم الانتقال إلى الحفظ الجديد.</p></div>
            <label className="flex items-center gap-2 text-sm"><span className="text-[#718477]">آيات جديدة يومياً</span><input type="number" min="1" max="50" value={dailyTarget} onChange={(event) => changeTarget(Number(event.target.value))} className="w-16 rounded-lg border border-[#dfe6dc] bg-[#fbfcf9] px-2 py-2 text-center font-bold text-[#315c43]" /></label>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-[#f5f7f1] p-4"><p className="text-xs text-[#849187]">الحفظ الجديد المقترح</p><p className="mt-1 text-xl font-bold text-[#315c43]">{newAyahCount} آيات</p><p className="mt-1 text-xs text-[#849187]">{nextUnmemorized ? `ابدأ من ${nextUnmemorized.surah.name} · الآية ${nextAyah ?? "—"}` : "أتممت حفظ جميع الآيات المسجلة."}</p></div>
            <div className="rounded-xl bg-[#faf6eb] p-4"><p className="text-xs text-[#92763d]">مراجعة الحفظ السابق</p><p className="mt-1 text-xl font-bold text-[#80632d]">{reviewPlanKeys.length} آية ضمن مراجعة اليوم</p><p className="mt-1 text-xs text-[#92763d]">{dueTodayCount} موعدها اليوم · {overdueCount} متأخرة · {retryKeys.length} تحتاج تثبيتاً حسب آخر تسميع.</p></div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2"><Link href={nextUnmemorized && nextAyah ? `/quran?surah=${nextUnmemorized.surah.number}#ayah-${nextAyah}` : "/quran"} className="rounded-full bg-[#175c40] px-4 py-2.5 text-sm font-semibold text-white">ابدأ الحفظ من المصحف</Link><Link href="/quran/review" className="rounded-full border border-[#dfe6dc] px-4 py-2.5 text-sm font-semibold text-[#315c43]">ابدأ مراجعة اليوم ({reviewPlanKeys.length})</Link><Link href="/quran/test" className="rounded-full border border-[#dfe6dc] px-4 py-2.5 text-sm font-semibold text-[#315c43]">اختبر حفظك</Link></div>
        </section>

        {error && <div role="alert" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{error}</div>}
        <section className="rounded-2xl border border-[#e5e9df] bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="font-bold text-[#315c43]">تقدّم السور</h2><p className="mt-1 text-xs text-[#849187]">يعتمد التقدم على الآيات التي حددتها «محفوظة» من المصحف.</p></div>
            <div className="flex gap-1 rounded-full bg-[#f1f4ee] p-1 text-xs">
              <button onClick={() => setFilter("all")} className={`rounded-full px-3 py-2 ${filter === "all" ? "bg-white font-bold text-[#315c43] shadow-sm" : "text-[#718477]"}`}>الكل</button>
              <button onClick={() => setFilter("started")} className={`rounded-full px-3 py-2 ${filter === "started" ? "bg-white font-bold text-[#315c43] shadow-sm" : "text-[#718477]"}`}>بدأت</button>
              <button onClick={() => setFilter("completed")} className={`rounded-full px-3 py-2 ${filter === "completed" ? "bg-white font-bold text-[#315c43] shadow-sm" : "text-[#718477]"}`}>مكتملة</button>
            </div>
          </div>
          {loading && <p className="py-8 text-center text-sm text-[#849187]">جارٍ تحميل فهرس القرآن...</p>}
          {!loading && <div className="mt-4 divide-y divide-[#edf0e9]">
            {visibleRows.map((row) => <div key={row.surah.number} className="py-3 first:pt-0 last:pb-0">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0"><p className="font-semibold text-[#315c43]">{row.surah.number}. {row.surah.name}</p><p className="mt-1 text-xs text-[#849187]">{row.memorized} من {row.surah.numberOfAyahs} آية محفوظة</p></div>
                <span className="shrink-0 text-sm font-bold tabular-nums text-[#80632d]">{row.percent}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#edf1e9]"><div className="h-full rounded-full bg-[#719477]" style={{ width: `${row.percent}%` }} /></div>
            </div>)}
            {visibleRows.length === 0 && <p className="py-8 text-center text-sm text-[#849187]">{filter === "completed" ? "لم تسجل أي سورة مكتملة بعد." : "لم تبدأ حفظ أي سورة بعد."}</p>}
          </div>}
        </section>
        <p className="mt-5 text-center text-xs leading-6 text-[#8a968c]">تُحسب النسب من علامات الحفظ المخزنة محلياً على هذا الجهاز. تغيير هدف الحفظ اليومي لا يغيّر سجل حفظك.</p>
      </div>
    </main>
  );
}
