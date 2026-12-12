"use client";

import Link from "next/link";
import { useState } from "react";
import { useStoredState } from "../../lib/browser-state";
type CounterState = { count: number; phrase: string };
const KEY = "sakina.tasbeeh.counter.v1";
const phrases = ["سُبْحَانَ اللَّهِ","الْحَمْدُ لِلَّهِ","اللَّهُ أَكْبَرُ","أَسْتَغْفِرُ اللَّهَ","لَا إِلَهَ إِلَّا اللَّهُ"];
function parse(raw: string | null): CounterState { try { const value = raw ? JSON.parse(raw) : null; return { count: Number.isSafeInteger(value?.count) && value.count >= 0 ? value.count : 0, phrase: phrases.includes(value?.phrase) ? value.phrase : phrases[0] }; } catch { return { count: 0, phrase: phrases[0] }; } }
function serialize(value: CounterState) { return JSON.stringify(value); }
export default function TasbeehPage() {
  const [state, setState] = useStoredState(KEY, parse, serialize);
  const [target, setTarget] = useState(33);
  const remaining = Math.max(0, target - (state.count % target || (state.count > 0 && state.count % target === 0 ? target : 0)));
  return <main dir="rtl" className="mx-auto min-h-screen w-full max-w-xl px-4 py-8 text-[#1d3027]">
    <Link href="/" className="text-sm font-semibold text-[#68786d]">← العودة إلى الرئيسية</Link>
    <header className="mb-8 mt-8"><p className="text-sm font-medium text-[#8b9b70]">سَكِينَة · ذكرٌ يطمئن القلب</p><h1 className="mt-2 text-3xl font-bold">المسبحة الإلكترونية</h1><p className="mt-2 text-sm leading-7 text-[#68786d]">اختر الذكر واضغط على العدّاد مع كل تسبيحة. يُحفظ العدد على جهازك.</p></header>
    <section className="water-card rounded-3xl p-5 text-center">
      <label htmlFor="dhikr-phrase" className="block text-sm font-semibold">الذكر</label>
      <select id="dhikr-phrase" value={state.phrase} onChange={(event) => setState((current) => ({ ...current, phrase: event.target.value }))} className="mt-2 w-full rounded-xl border border-[#dfe5dc] bg-white p-3 text-center text-[#174c38]">{phrases.map((phrase) => <option key={phrase}>{phrase}</option>)}</select>
      <p className="mt-8 text-sm text-[#68786d]">مجموع التسبيحات المسجّل</p><p className="mt-2 text-6xl font-bold tabular-nums text-[#174c38]">{state.count}</p>
      <button type="button" onClick={() => setState((current) => ({ ...current, count: current.count + 1 }))} className="water-primary mt-7 flex min-h-36 w-full items-center justify-center rounded-full text-2xl font-bold text-white shadow-lg active:scale-[0.98]">سبّح</button>
      <div className="mt-5 flex items-center justify-center gap-3"><label htmlFor="target" className="text-xs text-[#68786d]">هدف الدورة</label><select id="target" value={target} onChange={(event) => setTarget(Number(event.target.value))} className="rounded-lg border border-[#dfe5dc] bg-white px-3 py-2 text-sm"><option value={33}>33</option><option value={100}>100</option><option value={200}>200</option></select><span className="text-xs text-[#68786d]">المتبقي: {remaining}</span></div>
      <button type="button" onClick={() => setState((current) => ({ ...current, count: 0 }))} className="mt-5 rounded-full border border-[#dfe5dc] px-5 py-2 text-sm font-semibold text-[#68786d]">تصفير العدّاد</button>
    </section>
    <p className="mt-5 text-center text-xs leading-6 text-[#9aa59a]">العدّاد وسيلة مساعدة فقط، ويمكنك الذكر دون استخدامه.</p>
  </main>;
}
