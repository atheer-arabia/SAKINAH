"use client";

import Link from "next/link";
import { useState } from "react";
import { useClientValue, useStoredState } from "../lib/browser-state";

type IconName = "prayer" | "moon" | "heart" | "sparkle" | "sun" | "settings" | "hands" | "beads";
function Icon({ name, className = "h-6 w-6" }: { name: IconName; className?: string }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return <svg aria-hidden="true" viewBox="0 0 24 24" className={className} {...common}>
    {name === "prayer" && <><path d="M12 3v4m-5 2 5-2 5 2M5 20h14M7 20l1-8h8l1 8" /><path d="M9 12V9m6 3V9" /></>}
    {name === "moon" && <path d="M20.2 15.4A8.5 8.5 0 0 1 8.6 3.8 8.7 8.7 0 1 0 20.2 15.4Z" />}
    {name === "heart" && <path d="M20.8 8.8c0 4.2-8.8 10-8.8 10s-8.8-5.8-8.8-10A4.6 4.6 0 0 1 12 6.2a4.6 4.6 0 0 1 8.8 2.6Z" />}
    {name === "sparkle" && <><path d="m12 2 1.8 7.2L21 12l-7.2 1.8L12 21l-1.8-7.2L3 12l7.2-2.8L12 2Z" /><path d="m19 2 .7 2.3L22 5l-2.3.7L19 8l-.7-2.3L16 5l2.3-.7L19 2Z" /></>}
    {name === "sun" && <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>}
    {name === "settings" && <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.1 1.9-1.8 1.8-1.9-1.1-.1-.1a7.8 7.8 0 0 1-1.8.7l-.5 2.1h-2.6l-.5-2.1a7.8 7.8 0 0 1-1.8-.7l-.1.1-1.9 1.1-1.8-1.8 1.1-1.9.1-.1a7.8 7.8 0 0 1-.7-1.8L4 12.7v-2.6l2.1-.5a7.8 7.8 0 0 1 .7-1.8l-.1-.1-1.1-1.9 1.8-1.8 1.9 1.1.1.1a7.8 7.8 0 0 1 1.8-.7l.5-2.1h2.6l.5 2.1a7.8 7.8 0 0 1 1.8.7l.1-.1 1.9-1.1 1.8 1.8-1.1 1.9-.1.1a7.8 7.8 0 0 1 .7 1.8l2.1.5v2.6l-2.1.5a7.8 7.8 0 0 1-.7 1.8Z" /></>}
    {name === "hands" && <><path d="M8 11V5a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v7-3a1.5 1.5 0 0 1 3 0v6c0 4-2.5 7-6.5 7h-2c-2 0-3.5-1-4.5-2.5L3 13a1.7 1.7 0 0 1 2.5-2.2L8 13" /></>}
    {name === "beads" && <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="4" r="1" /><circle cx="19" cy="9" r="1" /><circle cx="18" cy="16" r="1" /><circle cx="12" cy="20" r="1" /><circle cx="5" cy="16" r="1" /><circle cx="5" cy="8" r="1" /></>}
  </svg>;
}
const sections = [
  { href: "/prayer", title: "الصلاة والقبلة", description: "مواقيت الصلاة، الصلاة القادمة، واتجاه القبلة", icon: "prayer" as const },
  { href: "/worship", title: "الأذكار اليومية", description: "أذكار الصباح والمساء مع العدّاد والتذكير", icon: "moon" as const },
  { href: "/tasbeeh", title: "المسبحة الإلكترونية", description: "تسبيح واستغفار وعدّاد يحفظ تقدمك", icon: "beads" as const },
  { href: "/deeds", title: "أعمال الخير", description: "خطوات يومية للصدقة والبر والإحسان", icon: "hands" as const },
  { href: "/journey", title: "رحلتي مع العبادات", description: "أهدافك وسجل التزامك اليومي والأسبوعي", icon: "heart" as const },
];
type Preferences = { dark: boolean; madhhab: string };
const PREFERENCES_KEY = "sakina.preferences.v1";
const DEFAULT_PREFERENCES: Preferences = { dark: false, madhhab: "shafii" };
function parsePreferences(raw: string | null): Preferences {
  if (!raw) return DEFAULT_PREFERENCES;
  try {
    const saved = JSON.parse(raw);
    return { dark: typeof saved?.dark === "boolean" ? saved.dark : false, madhhab: typeof saved?.madhhab === "string" ? saved.madhhab : "shafii" };
  } catch { return DEFAULT_PREFERENCES; }
}
function serializePreferences(value: Preferences) { return JSON.stringify(value); }
function formatToday() { return new Intl.DateTimeFormat("ar", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date()); }

export default function Home() {
  const [preferences, setPreferences] = useStoredState(PREFERENCES_KEY, parsePreferences, serializePreferences);
  const date = useClientValue(formatToday, "");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const dark = preferences.dark;
  return <main dir="rtl" className={`min-h-screen transition-colors duration-300 ${dark ? "bg-[#101b17] text-[#f5f0e5]" : "bg-transparent text-[#20352b]"}`}>
    <div className="mx-auto min-h-screen max-w-4xl px-4 pb-10 sm:px-7">
      <header className="flex items-center justify-between py-5">
        <Link href="/" className="flex items-center gap-3" aria-label="سكينة - الرئيسية">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#174c38] text-3xl text-[#e9d49a] shadow-sm">س</div>
          <div><h1 className="text-xl font-bold">سَكِينَة</h1><p className={`text-xs ${dark ? "text-[#aab9ae]" : "text-[#77877c]"}`}>رفيقك اليومي للعبادة</p></div>
        </Link>
        <div className="flex items-center gap-2">
          <button onClick={() => setSettingsOpen(!settingsOpen)} aria-label="الإعدادات" className="water-button flex h-11 w-11 items-center justify-center rounded-full"><Icon name="settings" /></button>
          <button onClick={() => setPreferences((current) => ({ ...current, dark: !current.dark }))} aria-label="تغيير المظهر" className="water-button flex h-11 w-11 items-center justify-center rounded-full">{dark ? <Icon name="sun" /> : <Icon name="moon" />}</button>
        </div>
      </header>
      {settingsOpen && <section className="water-card mb-6 rounded-3xl p-5">
        <div className="mb-4 flex items-center justify-between"><h2 className="font-bold">إعدادات سكينة</h2><button onClick={() => setSettingsOpen(false)} className="text-sm text-[#a88745]">إغلاق</button></div>
        <label htmlFor="madhhab" className="mb-2 block text-sm font-semibold">المذهب الفقهي المفضّل</label>
        <select id="madhhab" value={preferences.madhhab} onChange={(event) => setPreferences((current) => ({ ...current, madhhab: event.target.value }))} className="w-full rounded-xl border border-[#dfe5dc] bg-white p-3 text-[#20352b]">
          <option value="hanafi">الحنفي</option><option value="maliki">المالكي</option><option value="shafii">الشافعي</option><option value="hanbali">الحنبلي</option>
        </select>
        <Link href="/backup" className="mt-4 block rounded-xl border border-[#dfe6dc] bg-[#f5f7f1] px-4 py-3 text-sm font-semibold text-[#174c38]">النسخ الاحتياطي والاستعادة ←</Link>
      </section>}
      <section className="pt-5"><p className={`text-sm ${dark ? "text-[#b6c5b9]" : "text-[#718177]"}`}>{date || " "}</p><h2 className="mt-2 text-3xl font-bold leading-relaxed">السلام عليكم</h2><p className={`mt-1 text-sm ${dark ? "text-[#aab9ae]" : "text-[#78877d]"}`}>اجعل عبادتك رفيقة يومك، وخطواتك الصغيرة طريقاً للاستمرار.</p></section>
      <section className="water-glow relative mt-7 overflow-hidden rounded-[2rem] p-7 text-white sm:p-8">
        <div className="pointer-events-none absolute -left-8 -top-12 h-48 w-48 rounded-full border border-[#ffffff18]" />
        <div className="relative"><div className="flex items-center gap-2 text-sm text-[#e7d9ad]"><Icon name="moon" className="h-4 w-4" /><span>عبادتك وطمأنينتك</span></div>
          <h3 className="mt-5 text-2xl font-bold">ابدأ يومك بالقرب من الله</h3><p className="mt-2 max-w-sm text-sm leading-7 text-[#e0eee5]">تابع صلاتك، وأذكارك، وتسبيحك، واجعل لك أثراً من الخير كل يوم.</p>
          <Link href="/journey" className="water-gold mt-5 inline-flex rounded-full px-5 py-3 text-sm font-bold">متابعة عباداتي اليوم</Link>
        </div>
      </section>
      <section className="mt-8"><div className="mb-4"><h3 className="text-lg font-bold">أبواب العبادة</h3><p className={`mt-1 text-xs ${dark ? "text-[#aab9ae]" : "text-[#87938a]"}`}>أدواتك اليومية في مكان واحد</p></div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {sections.map((section) => <Link key={section.href} href={section.href} className="water-card rounded-3xl p-5 text-right transition hover:-translate-y-1 hover:shadow-lg">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e7efe7] text-[#174c38]"><Icon name={section.icon} /></div>
            <h4 className="mt-4 text-base font-bold">{section.title}</h4><p className={`mt-2 text-sm leading-7 ${dark ? "text-[#aab9ae]" : "text-[#849087]"}`}>{section.description}</p><p className="mt-3 text-xs font-semibold text-[#a88745]">فتح القسم ←</p>
          </Link>)}
        </div>
      </section>
      <section className="water-card mt-7 rounded-3xl p-5 text-center"><p className="text-sm font-semibold text-[#a88745]">﴿ أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ ﴾</p><p className="mt-2 text-xs text-[#87938a]">سَكِينَة · رفيقك اليومي للعبادة</p></section>
      <footer className="pb-5 pt-5 text-center text-xs text-[#9aa69b]">التقنية بذكاء، والحياة ببساطة.</footer>
    </div>
  </main>;
}
