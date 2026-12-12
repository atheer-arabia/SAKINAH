"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useClientValue, useStoredState } from "../../lib/browser-state";

type GoalKey = "prayer" | "adhkar" | "tasbeeh" | "goodDeed";
type DayGoals = Record<GoalKey, boolean>;
type Tracker = { days: Record<string, Partial<DayGoals>> };
const KEY = "sakina.worship.tracker.v1";
const goalItems: { key: GoalKey; title: string; description: string; href: string }[] = [
  { key: "prayer", title: "المحافظة على الصلوات", description: "تابع مواقيت الصلاة واجعلها أساس يومك.", href: "/prayer" },
  { key: "adhkar", title: "أذكار الصباح والمساء", description: "أتمم وردك من الأذكار.", href: "/worship" },
  { key: "tasbeeh", title: "التسبيح والاستغفار", description: "اجعل لسانك رطباً بذكر الله.", href: "/tasbeeh" },
  { key: "goodDeed", title: "عمل خير اليوم", description: "صدقة أو بر أو إحسان أو مساعدة.", href: "/deeds" },
];
const empty: DayGoals = { prayer: false, adhkar: false, tasbeeh: false, goodDeed: false };
function dayKey(date = new Date()) { return date.toLocaleDateString("en-CA"); }
function labelDate() { return new Intl.DateTimeFormat("ar", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date()); }
function parseTracker(raw: string | null): Tracker {
  if (!raw) return { days: {} };
  try { const value = JSON.parse(raw); return value && value.days && typeof value.days === "object" ? { days: value.days } : { days: {} }; }
  catch { return { days: {} }; }
}
function serializeTracker(value: Tracker) { return JSON.stringify(value); }

export default function JourneyPage() {
  const today = useClientValue(dayKey, "");
  const dateLabel = useClientValue(labelDate, "");
  const [tracker, setTracker] = useStoredState(KEY, parseTracker, serializeTracker);
  const todayGoals = useMemo(() => ({ ...empty, ...(tracker.days[today] ?? {}) }), [tracker, today]);
  const completed = goalItems.filter((item) => todayGoals[item.key]).length;
  const percentage = Math.round((completed / goalItems.length) * 100);
  const week = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const date = new Date(); date.setDate(date.getDate() - (6 - index));
    const key = dayKey(date);
    const goals = { ...empty, ...(tracker.days[key] ?? {}) };
    return { key, label: new Intl.DateTimeFormat("ar", { weekday: "short" }).format(date), count: goalItems.filter((item) => goals[item.key]).length, recorded: Boolean(tracker.days[key]) };
  }), [tracker]);
  function toggle(key: GoalKey) {
    setTracker((current) => {
      const previous = { ...empty, ...(current.days[today] ?? {}) };
      return { days: { ...current.days, [today]: { ...previous, [key]: !previous[key] } } };
    });
  }
  return <main dir="rtl" className="mx-auto min-h-screen w-full max-w-3xl px-4 py-8 text-[#1d3027]">
    <Link href="/" className="text-sm font-semibold text-[#68786d]">← العودة إلى الرئيسية</Link>
    <header className="mb-7 mt-8"><p className="mb-2 text-sm font-medium text-[#8b9b70]">سَكِينَة · الاستمرار أهم من الكثرة</p><h1 className="text-3xl font-bold">رحلتي مع العبادات</h1><p className="mt-2 text-sm text-[#68786d]">{dateLabel}</p><p className="mt-3 text-sm leading-7 text-[#68786d]">سجّل ما أنجزته من عبادات وأعمال خير. هذه المتابعة شخصية للتنظيم، وليست حكماً على قبول العمل.</p></header>
    <section className="water-glow rounded-3xl p-5 text-white"><div className="flex items-center justify-between gap-4"><div><p className="text-sm text-[#e9d49a]">إنجاز اليوم</p><p className="mt-2 text-3xl font-bold tabular-nums">{percentage}%</p><p className="mt-1 text-xs text-[#e7efe7]">{completed} من {goalItems.length} أهداف مكتملة</p></div><div className="flex h-20 w-20 items-center justify-center rounded-full border-[6px] border-[#d9c58f] text-2xl font-bold text-[#f0dfae]">{completed}/{goalItems.length}</div></div><div className="mt-5 h-2 overflow-hidden rounded-full bg-[#ffffff30]"><div className="h-full rounded-full bg-[#e9d49a] transition-all" style={{ width: `${percentage}%` }} /></div></section>
    <section className="mt-6"><h2 className="mb-3 font-bold">أهداف اليوم</h2><div className="space-y-3">{goalItems.map((item) => <div key={item.key} className={`water-card flex items-center gap-3 rounded-2xl p-4 ${todayGoals[item.key] ? "border-[#cbdcc9] bg-[#f3f7f0]" : ""}`}><button type="button" role="checkbox" aria-checked={todayGoals[item.key]} onClick={() => toggle(item.key)} className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-sm font-bold ${todayGoals[item.key] ? "border-[#174c38] bg-[#174c38] text-white" : "border-[#cbd7c9] bg-white text-transparent"}`}>✓</button><Link href={item.href} className="min-w-0 flex-1"><p className="text-sm font-bold text-[#354b3d]">{item.title}</p><p className="mt-1 text-xs text-[#68786d]">{item.description}</p></Link><span className="text-xs text-[#9a762f]">←</span></div>)}</div></section>
    <section className="water-card mt-7 rounded-2xl p-5"><div className="flex items-center justify-between"><div><h2 className="font-bold text-[#174c38]">إيقاع الأسبوع</h2><p className="mt-1 text-xs text-[#68786d]">الأيام التي سجلت فيها إنجازاً</p></div><p className="text-sm font-bold text-[#174c38]">{week.filter((day) => day.count > 0).length}/7</p></div><div className="mt-5 grid grid-cols-7 gap-2">{week.map((day) => <div key={day.key} className="text-center"><div className={`flex h-11 items-center justify-center rounded-xl text-xs font-bold ${day.count ? "bg-[#174c38] text-white" : "border border-dashed border-[#dfe6dc] text-[#aab5aa]"}`}>{day.count || "—"}</div><p className="mt-2 text-[10px] text-[#68786d]">{day.label}</p></div>)}</div></section>
    <p className="mt-6 rounded-2xl bg-[#f0f3ec] p-4 text-xs leading-6 text-[#68786d]">لا تُقاس العبادة بالأرقام وحدها، ولا تعني العلامات اكتمال العمل أو قبوله. اجعلها وسيلة تذكير وتنظيم فحسب.</p>
  </main>;
}
