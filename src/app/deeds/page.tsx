"use client";

import Link from "next/link";
import { useStoredState } from "../../lib/browser-state";
const KEY = "sakina.good-deeds.daily.v1";
const items = [
  { id: "parents", title: "برّ الوالدين", detail: "كلمة طيبة أو مساعدة أو سؤال واهتمام." },
  { id: "charity", title: "صدقة وإحسان", detail: "صدقة ولو قليلة، أو مساعدة محتاج." },
  { id: "family", title: "صلة الرحم", detail: "اتصال أو زيارة أو سؤال عن قريب." },
  { id: "kindness", title: "الإحسان إلى الناس", detail: "مساعدة شخص أو قضاء حاجة." },
  { id: "smile", title: "الكلمة الطيبة", detail: "ابتسامة أو كلمة ترفع معنويات أحد." },
  { id: "service", title: "خدمة ومبادرة", detail: "إزالة أذى أو عمل نافع في البيت أو المجتمع." },
];
function todayKey() { return new Date().toLocaleDateString("en-CA"); }
type Saved = { date: string; done: string[] };
function parse(raw: string | null): Saved { try { const v = raw ? JSON.parse(raw) : null; return v?.date === todayKey() && Array.isArray(v.done) ? { date: v.date, done: v.done.filter((x: unknown) => typeof x === "string") } : { date: todayKey(), done: [] }; } catch { return { date: todayKey(), done: [] }; } }
function serialize(value: Saved) { return JSON.stringify(value); }
export default function DeedsPage() {
  const [saved, setSaved] = useStoredState(KEY, parse, serialize);
  const done = new Set(saved.done);
  return <main dir="rtl" className="mx-auto min-h-screen w-full max-w-2xl px-4 py-8 text-[#1d3027]">
    <Link href="/" className="text-sm font-semibold text-[#68786d]">← العودة إلى الرئيسية</Link>
    <header className="mb-7 mt-8"><p className="text-sm font-medium text-[#8b9b70]">سَكِينَة · أبواب الخير</p><h1 className="mt-2 text-3xl font-bold">أعمال الخير اليومية</h1><p className="mt-2 text-sm leading-7 text-[#68786d]">اختر عملاً تنوي القيام به اليوم، وسجّل ما أنجزته. القائمة للتذكير وليست حصراً لأعمال البر.</p></header>
    <section className="water-card rounded-3xl p-5"><div className="mb-4 flex items-center justify-between"><h2 className="font-bold text-[#174c38]">قائمة اليوم</h2><span className="text-xs text-[#9a762f]">{done.size} / {items.length} أُنجزت</span></div>
      <div className="space-y-3">{items.map((item) => <label key={item.id} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#e5eadf] bg-white/70 p-4"><input type="checkbox" checked={done.has(item.id)} onChange={(event) => setSaved((current) => ({ date: todayKey(), done: event.target.checked ? [...new Set([...current.done, item.id])] : current.done.filter((id) => id !== item.id) }))} className="mt-1 h-5 w-5 accent-[#175c40]" /><span><span className="block text-sm font-bold text-[#354b3d]">{item.title}</span><span className="mt-1 block text-xs leading-6 text-[#68786d]">{item.detail}</span></span></label>)}</div>
      <button type="button" onClick={() => setSaved({ date: todayKey(), done: [] })} className="mt-5 rounded-full border border-[#dfe5dc] px-4 py-2 text-xs font-semibold text-[#68786d]">مسح علامات اليوم</button>
    </section>
    <p className="mt-5 text-xs leading-6 text-[#9aa59a]">تتجدد القائمة بحسب تاريخ الجهاز. سجّل ما تريد تذكّره فقط، ولا تجعلها مقياساً لقيمة يومك.</p>
  </main>;
}
