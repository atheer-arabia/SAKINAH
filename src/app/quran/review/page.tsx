"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useClientValue, useStoredRaw, useStoredState, writeStoredRaw } from "../../../lib/browser-state";

type Surah = { number: number; name: string; englishName: string };
type Ayah = { numberInSurah: number; text: string };
type ReviewItem = { dueDate: string; interval: number; reviewedAt: string | null; needsFixation?: boolean; mismatchCount?: number };
type ReviewEntry = { key: string; surah: number; ayah: number; item: ReviewItem };
const API = "https://api.alquran.cloud/v1";
const SCHEDULE_KEY = "sakina.quran.review-schedule.v1";
const REVIEW_HISTORY_KEY = "sakina.quran.review-history.v1";
const REVIEW_DETAILS_KEY = "sakina.quran.review-details.v1";
const MEMORIZATION_KEY = "sakina.quran.memorization.v1";

function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function safeObject<T>(value: string | null): T {
  if (!value) return {} as T;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {} as T;
  } catch {
    return {} as T;
  }
}

function parseSchedule(raw: string | null) {
  return safeObject<Record<string, ReviewItem>>(raw);
}

function serializeJson<T>(value: T): string {
  return JSON.stringify(value);
}

export default function QuranReviewPage() {
  const [schedule, setSchedule] = useStoredState(SCHEDULE_KEY, parseSchedule, serializeJson);
  const memorizationRaw = useStoredRaw(MEMORIZATION_KEY);
  const memorization = useMemo(() => safeObject<Record<string, string>>(memorizationRaw), [memorizationRaw]);
  const [surahs, setSurahs] = useState<Record<number, string>>({});
  const [ayahTexts, setAyahTexts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    fetch(`${API}/surah`)
      .then((response) => { if (!response.ok) throw new Error(); return response.json(); })
      .then((result) => {
        const names: Record<number, string> = {};
        for (const surah of result.data as Surah[]) names[surah.number] = surah.name;
        setSurahs(names);
      })
      .catch(() => setError("تعذر تحميل أسماء السور. ستبقى أرقام السور ظاهرة ويمكنك إعادة المحاولة."))
      .finally(() => setLoading(false));
  }, [refresh]);

  const entries = useMemo(() => Object.entries(schedule)
    .map(([key, item]) => {
      const match = /^(\d+):(\d+)$/.exec(key);
      if (!match || !item || typeof item.dueDate !== "string") return null;
      return { key, surah: Number(match[1]), ayah: Number(match[2]), item };
    })
    .filter((entry): entry is ReviewEntry => !!entry && entry.surah >= 1 && entry.surah <= 114 && entry.ayah >= 1)
    .sort((a, b) => Number(!!b.item.needsFixation) - Number(!!a.item.needsFixation) || a.item.dueDate.localeCompare(b.item.dueDate) || a.surah - b.surah || a.ayah - b.ayah), [schedule]);

  const today = useClientValue(() => localDate(new Date()), "");
  const dueEntries = useMemo(() => entries.filter((entry) => (entry.item.dueDate <= today || entry.item.needsFixation === true) && memorization[entry.key] === "memorized"), [entries, memorization, today]);
  const upcoming = useMemo(() => entries.filter((entry) => entry.item.dueDate > today && entry.item.needsFixation !== true && memorization[entry.key] === "memorized"), [entries, memorization, today]);
  const dueBySurah = useMemo(() => {
    const grouped = new Map<number, ReviewEntry[]>();
    for (const entry of dueEntries) grouped.set(entry.surah, [...(grouped.get(entry.surah) ?? []), entry]);
    return [...grouped.entries()];
  }, [dueEntries]);

  useEffect(() => {
    let active = true;
    const missingSurahs = [...new Set(dueEntries.filter((entry) => !ayahTexts[entry.key]).map((entry) => entry.surah))];
    if (!missingSurahs.length) return;
    Promise.all(missingSurahs.map(async (surahNumber) => {
      try {
        const response = await fetch(`${API}/surah/${surahNumber}`);
        if (!response.ok) throw new Error();
        const result = await response.json();
        return (result.data.ayahs as Ayah[]).map((ayah) => ({ key: `${surahNumber}:${ayah.numberInSurah}`, text: ayah.text }));
      } catch {
        return [];
      }
    })).then((groups) => {
      if (!active) return;
      setAyahTexts((current) => ({ ...current, ...Object.fromEntries(groups.flat().map((item) => [item.key, item.text])) }));
    });
    return () => { active = false; };
  }, [dueEntries, ayahTexts]);

  function completeReview(entry: ReviewEntry) {
    const previousInterval = Number(entry.item.interval) || 1;
    const nextInterval = previousInterval < 3 ? 3 : previousInterval < 7 ? 7 : previousInterval < 14 ? 14 : 30;
    const due = new Date();
    due.setDate(due.getDate() + nextInterval);
    const next = {
      ...schedule,
      [entry.key]: { dueDate: localDate(due), interval: nextInterval, reviewedAt: today, needsFixation: false, mismatchCount: 0 },
    };
    setSchedule(next);
    try {
      const savedHistory = safeObject<Record<string, number>>(localStorage.getItem(REVIEW_HISTORY_KEY));
      const history = { ...savedHistory, [today]: (Number(savedHistory[today]) || 0) + 1 };
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - 89);
      const cutoffKey = localDate(cutoff);
      for (const date of Object.keys(history)) if (date < cutoffKey) delete history[date];
      writeStoredRaw(REVIEW_HISTORY_KEY, JSON.stringify(history));

      const savedDetails = safeObject<Record<string, string[]>>(localStorage.getItem(REVIEW_DETAILS_KEY));
      const dailyDetails = Array.isArray(savedDetails[today]) ? savedDetails[today] : [];
      const nextDetails = {
        ...savedDetails,
        [today]: [...new Set([...dailyDetails, entry.key])],
      };
      for (const date of Object.keys(nextDetails)) {
        if (date < cutoffKey || !/^\d{4}-\d{2}-\d{2}$/.test(date)) delete nextDetails[date];
      }
      writeStoredRaw(REVIEW_DETAILS_KEY, JSON.stringify(nextDetails));
    } catch {
      // يبقى تحديث موعد المراجعة محفوظاً حتى إن تعذر تحديث السجل الإحصائي.
    }
  }

  return (
    <main dir="rtl" className="min-h-screen bg-[#f7f8f3] px-4 py-6 text-[#20392d]">
      <div className="mx-auto max-w-3xl">
        <Link href="/quran" className="text-sm text-[#688271]">← العودة إلى المصحف</Link>
        <header className="mb-6 mt-7 rounded-[28px] bg-[#175c40] p-6 text-white shadow-sm">
          <p className="text-sm text-[#e8d7a8]">سَكِينَة · تثبيت الحفظ</p>
          <h1 className="mt-3 text-3xl font-bold">مراجعة الحفظ</h1>
          <p className="mt-3 text-sm leading-7 text-[#e1eee5]">الآيات المستحقة، إضافةً إلى الآيات التي تحتاج إلى تثبيت من آخر تسميع، مجمّعة هنا من مختلف سور القرآن.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <div className="rounded-xl bg-white/10 px-4 py-3"><p className="text-xs text-[#e1eee5]">مستحقة الآن</p><p className="mt-1 text-2xl font-bold tabular-nums">{dueEntries.length}</p></div>
            <div className="rounded-xl bg-white/10 px-4 py-3"><p className="text-xs text-[#e1eee5]">مواعيد قادمة</p><p className="mt-1 text-2xl font-bold tabular-nums">{upcoming.length}</p></div>
          </div>
        </header>

        {error && <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"><span>{error}</span><button type="button" onClick={() => { setError(""); setLoading(true); setRefresh((value) => value + 1); }} className="rounded-full border border-amber-300 bg-white px-4 py-2 text-xs font-semibold text-amber-900">إعادة المحاولة</button></div>}
        {loading && <p className="mb-4 text-sm text-[#718477]">جارٍ تجهيز قائمة المراجعة...</p>}

        {!loading && dueEntries.length === 0 && <section className="rounded-2xl border border-[#e5e9df] bg-white p-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#eaf0e8] text-2xl text-[#52765a]">✓</div>
          <h2 className="mt-4 text-xl font-bold text-[#315c43]">لا توجد مراجعات مستحقة الآن</h2>
          <p className="mt-2 text-sm leading-7 text-[#718477]">{upcoming.length ? `موعد المراجعة القادمة: ${upcoming[0].item.dueDate} · ${surahs[upcoming[0].surah] ?? `السورة ${upcoming[0].surah}`} · الآية ${upcoming[0].ayah}.` : "عند تحديد آية كمحفوظة من المصحف، ستُضاف تلقائياً إلى جدول المراجعة."}</p>
          <Link href="/quran" className="mt-5 inline-flex rounded-full bg-[#175c40] px-5 py-3 text-sm font-semibold text-white">الذهاب إلى المصحف</Link>
        </section>}

        <div className="space-y-5">
          {dueBySurah.map(([surahNumber, items]) => <section key={surahNumber} className="overflow-hidden rounded-2xl border border-[#e5e9df] bg-white">
            <div className="flex items-center justify-between bg-[#eaf0e8] px-4 py-3">
              <h2 className="font-bold text-[#315c43]">{surahs[surahNumber] ?? `السورة ${surahNumber}`}</h2>
              <span className="text-xs text-[#718477]">{items.length} آية مستحقة</span>
            </div>
            <div className="divide-y divide-[#edf0e9]">
              {items.map((entry) => <article key={entry.key} className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="rounded-full bg-[#f5f7f1] px-3 py-1 text-xs text-[#718477]">الآية {entry.ayah}</span>
                  <span className="text-xs text-[#9a7a3b]">موعدها: {entry.item.dueDate}</span>
                </div>
                {entry.item.needsFixation && <div className="mt-3 rounded-xl border border-[#ead8b5] bg-[#fbf4e7] px-3 py-2 text-xs leading-6 text-[#80632d]">تحتاج تثبيتاً من آخر تسميع{typeof entry.item.mismatchCount === "number" && entry.item.mismatchCount > 0 ? ` · ${entry.item.mismatchCount} مواضع اختلاف نصي` : ""}. ابدأ بها قبل بقية الآيات.</div>}
                <p className="mt-4 text-right text-xl leading-[2.1] text-[#243d30]">{ayahTexts[entry.key] ?? "جارٍ تحميل نص الآية..."}</p>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <span className="text-xs text-[#849187]">الفاصل الحالي: {entry.item.interval} يوم</span>
                  <button type="button" onClick={() => completeReview(entry)} className="rounded-full bg-[#175c40] px-4 py-2 text-xs font-semibold text-white">تمت المراجعة</button>
                </div>
              </article>)}
            </div>
          </section>)}
        </div>

        {upcoming.length > 0 && <section className="mt-6 rounded-2xl border border-[#e5e9df] bg-white p-4">
          <h2 className="font-bold text-[#315c43]">المراجعات القادمة</h2>
          <div className="mt-3 space-y-2">{upcoming.slice(0, 8).map((entry) => <div key={entry.key} className="flex items-center justify-between gap-3 text-sm"><span>{surahs[entry.surah] ?? `السورة ${entry.surah}`} · الآية {entry.ayah}</span><span className="text-xs tabular-nums text-[#849187]">{entry.item.dueDate}</span></div>)}</div>
        </section>}
        <p className="mt-6 text-center text-xs leading-6 text-[#8a968c]">تُحفظ مواعيد المراجعة على هذا الجهاز. نصوص الآيات تُحمّل من AlQuran Cloud عند توفر الإنترنت.</p>
      </div>
    </main>
  );
}
