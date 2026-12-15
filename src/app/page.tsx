"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useClientValue, useStoredRaw, useStoredState } from "../lib/browser-state";
import { PREFERENCES_KEY, parsePreferences, serializePreferences } from "@/lib/preferences";
import { ThemeToggle } from "@/components/theme";
import { useWorshipRecord } from "../lib/worship-store";
import { summarizeDay, TASBEEH_DAILY_TARGET } from "../lib/worship-record";

type IconName = "prayer" | "moon" | "heart" | "sparkle" | "sun" | "settings" | "hands" | "beads";
type PrayerTimes = { Fajr: string; Sunrise: string; Dhuhr: string; Asr: string; Maghrib: string; Isha: string };
type PrayerCache = { date?: string; timings?: PrayerTimes };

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
  { href: "/prayer", title: "الصلاة والقبلة", description: "مواقيت الصلاة واتجاه القبلة", icon: "prayer" as const },
  { href: "/worship", title: "الأذكار اليومية", description: "أذكار الصباح والمساء والورد", icon: "moon" as const },
  { href: "/tasbeeh", title: "المسبحة الإلكترونية", description: "التسبيح والاستغفار بالنقر أو الصوت", icon: "beads" as const },
  { href: "/deeds", title: "أبواب الخير", description: "تابع أعمال البر والإحسان اليومية", icon: "hands" as const },
  { href: "/journey", title: "رحلتي مع العبادات", description: "سجلّك اليومي والأسبوعي وأهدافك", icon: "heart" as const },
  { href: "/more", title: "المزيد من سكينة", description: "استكشف بقية الأدوات والإعدادات", icon: "sparkle" as const },
];

function localDateKey() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function formatToday() {
  return new Intl.DateTimeFormat("ar", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
}
function readPrayerCache(raw: string | null, today: string): PrayerTimes | null {
  if (!raw || !today) return null;
  try {
    const value = JSON.parse(raw) as PrayerCache;
    const times = value.timings;
    if (value.date !== today || !times) return null;
    const keys: (keyof PrayerTimes)[] = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];
    if (!keys.every((key) => typeof times[key] === "string" && /^\d{1,2}:\d{2}/.test(times[key]))) return null;
    return times;
  } catch {
    return null;
  }
}
function nextPrayer(times: PrayerTimes | null) {
  if (!times) return null;
  const now = new Date();
  const prayers = [
    ["Fajr", "الفجر"], ["Dhuhr", "الظهر"], ["Asr", "العصر"], ["Maghrib", "المغرب"], ["Isha", "العشاء"],
  ] as const;
  const candidates: { label: string; time: string; at: Date }[] = [];
  for (const [key, label] of prayers) {
    const match = times[key].match(/^(\d{1,2}):(\d{2})/);
    if (!match) continue;
    const at = new Date(now);
    at.setHours(Number(match[1]), Number(match[2]), 0, 0);
    if (at.getTime() <= now.getTime()) at.setDate(at.getDate() + 1);
    candidates.push({ label, time: times[key].slice(0, 5), at });
  }
  const next = candidates.sort((a, b) => a.at.getTime() - b.at.getTime())[0];
  if (!next) return null;
  return { ...next, remaining: Math.max(0, Math.floor((next.at.getTime() - now.getTime()) / 60000)) };
}
function clockLabel(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours ? `بعد ${hours} س و${rest} د` : `بعد ${rest} دقيقة`;
}

export default function Home() {
  const [preferences, setPreferences] = useStoredState(PREFERENCES_KEY, parsePreferences, serializePreferences);
  const date = useClientValue(formatToday, "");
  const today = useClientValue(localDateKey, "");
  const record = useWorshipRecord();
  const summary = summarizeDay(record, today);
  const prayerRaw = useStoredRaw("sakina.prayer-times.v1");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const times = useMemo(() => readPrayerCache(prayerRaw, today), [prayerRaw, today]);
  const upcoming = useMemo(() => nextPrayer(times), [times, today]);
  const completion = summary.prayersDone + Number(summary.adhkarMorning) + Number(summary.adhkarEvening) + Number(summary.tasbeehDone);
  const total = summary.prayersTotal + 3;
  const percent = Math.round((completion / total) * 100);

  return <main dir="rtl" className="min-h-screen bg-transparent pb-8 text-[#20352b] transition-colors duration-300">
    <div className="mx-auto max-w-4xl px-4 sm:px-7">
      <header className="flex items-center justify-between py-5">
        <Link href="/" className="flex items-center gap-3" aria-label="سكينة - الرئيسية">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#174c38] text-3xl text-[#e9d49a] shadow-sm">س</div>
          <div><h1 className="text-xl font-bold">سَكِينَة</h1><p className="text-xs text-[#5e6b62]">رفيقك اليومي للعبادة</p></div>
        </Link>
        <div className="flex items-center gap-2">
          <button onClick={() => setSettingsOpen(!settingsOpen)} aria-label="الإعدادات" className="water-button flex h-11 w-11 items-center justify-center rounded-full"><Icon name="settings" /></button>
          <ThemeToggle />
        </div>
      </header>

      {settingsOpen && <section className="water-card mb-6 rounded-3xl p-5">
        <div className="mb-4 flex items-center justify-between"><h2 className="font-bold">إعدادات سكينة</h2><button onClick={() => setSettingsOpen(false)} className="text-sm text-[#7c6433]">إغلاق</button></div>
        <label htmlFor="madhhab" className="mb-2 block text-sm font-semibold">المذهب الفقهي المفضّل</label>
        <select id="madhhab" value={preferences.madhhab} onChange={(event) => setPreferences((current) => ({ ...current, madhhab: event.target.value }))} className="w-full rounded-xl border border-[#dfe5dc] bg-white p-3 text-[#20352b]">
          <option value="hanafi">الحنفي</option><option value="maliki">المالكي</option><option value="shafii">الشافعي</option><option value="hanbali">الحنبلي</option>
        </select>
        <Link href="/backup" className="mt-4 block rounded-xl border border-[#dfe6dc] bg-[#f5f7f1] px-4 py-3 text-sm font-semibold text-[#174c38]">النسخ الاحتياطي والاستعادة ←</Link>
      </section>}

      <section className="pt-4">
        <p className="text-sm text-[#5e6b63]">{date || " "}</p>
        <h2 className="mt-2 text-3xl font-bold leading-relaxed">السلام عليكم</h2>
        <p className="mt-1 text-sm leading-7 text-[#5e6961]">اجعل عبادتك رفيقة يومك، وخطواتك الصغيرة طريقاً للاستمرار.</p>
      </section>

      <section className="water-glow relative mt-6 overflow-hidden rounded-[2rem] p-6 text-white sm:p-8">
        <div className="pointer-events-none absolute -left-8 -top-12 h-48 w-48 rounded-full border border-[#ffffff18]" />
        <div className="relative">
          <div className="flex items-center gap-2 text-sm text-[#e7d9ad]"><Icon name="sun" className="h-4 w-4" /><span>ملخص عبادتك اليوم</span></div>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
            <div><h3 className="text-2xl font-bold">خطوة بخطوة</h3><p className="mt-2 text-sm text-[#e0eee5]">إنجاز العبادات الأساسية المسجّلة</p></div>
            <div className="text-left"><p className="text-4xl font-bold tabular-nums">{percent}%</p><p className="mt-1 text-xs text-[#e0eee5]">{completion} من {total}</p></div>
          </div>
          <div className="mt-5 h-2 overflow-hidden rounded-full bg-[#ffffff30]"><div className="h-full rounded-full bg-[#e9d49a] transition-all" style={{ width: `${percent}%` }} /></div>
          <div className="mt-5 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-white/10 p-3"><p className="text-xl font-bold tabular-nums">{summary.prayersDone}/5</p><p className="mt-1 text-[11px] text-[#e0eee5]">الصلوات</p></div>
            <div className="rounded-2xl bg-white/10 p-3"><p className="text-xl font-bold tabular-nums">{Number(summary.adhkarMorning) + Number(summary.adhkarEvening)}/2</p><p className="mt-1 text-[11px] text-[#e0eee5]">الأذكار</p></div>
            <div className="rounded-2xl bg-white/10 p-3"><p className="text-xl font-bold tabular-nums">{summary.goodDeedsDone}/{summary.goodDeedsTotal}</p><p className="mt-1 text-[11px] text-[#e0eee5]">أعمال الخير</p></div>
          </div>
          <Link href="/journey" className="water-gold mt-5 inline-flex rounded-full px-5 py-3 text-sm font-bold">تفاصيل رحلتي اليومية</Link>
        </div>
      </section>

      <section className="water-card mt-5 rounded-3xl p-5">
        <div className="flex items-center justify-between gap-3">
          <div><p className="text-xs font-semibold text-[#80632e]">الصلاة القادمة</p>
            {upcoming ? <><h3 className="mt-1 text-2xl font-bold text-[#174c38]">{upcoming.label}</h3><p className="mt-1 text-sm text-[#5d6b61]">{upcoming.time} · {clockLabel(upcoming.remaining)}</p></> : <><h3 className="mt-1 text-lg font-bold text-[#174c38]">مواقيت الصلاة غير متاحة</h3><p className="mt-1 text-xs text-[#5d6b61]">حدّث مواقيت اليوم لعرض الصلاة القادمة بدقة.</p></>}
          </div>
          <Link href="/prayer" className="water-button rounded-full px-4 py-2 text-xs font-bold text-[#174c38]">المواقيت والقبلة</Link>
        </div>
        <p className="mt-3 border-t border-[#dfe7dc] pt-3 text-xs leading-6 text-[#667168]">{times ? "الوقت محسوب من مواقيت اليوم المحفوظة على جهازك." : "لن نعرض وقتاً تقديرياً أو قديماً على أنه موعد الصلاة القادمة."}</p>
      </section>

      <section className="mt-7">
        <div className="mb-3 flex items-end justify-between"><div><h3 className="text-lg font-bold">متابعة يومك</h3><p className="mt-1 text-xs text-[#616a63]">كل قسم يحدّث سجلك تلقائياً</p></div><Link href="/journey" className="text-xs font-semibold text-[#80632e]">عرض السجل ←</Link></div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Link href="/prayer" className="water-card rounded-2xl p-4"><Icon name="prayer" className="h-5 w-5 text-[#174c38]" /><p className="mt-3 text-sm font-bold">الصلاة</p><p className="mt-1 text-xs text-[#5d6b61]">{summary.prayersDone} من 5</p></Link>
          <Link href="/worship" className="water-card rounded-2xl p-4"><Icon name="moon" className="h-5 w-5 text-[#174c38]" /><p className="mt-3 text-sm font-bold">الأذكار</p><p className="mt-1 text-xs text-[#5d6b61]">{Number(summary.adhkarMorning) + Number(summary.adhkarEvening)} من 2</p></Link>
          <Link href="/tasbeeh" className="water-card rounded-2xl p-4"><Icon name="beads" className="h-5 w-5 text-[#174c38]" /><p className="mt-3 text-sm font-bold">التسبيح</p><p className="mt-1 text-xs text-[#5d6b61]">{summary.tasbeeh} من {TASBEEH_DAILY_TARGET}</p></Link>
          <Link href="/deeds" className="water-card rounded-2xl p-4"><Icon name="hands" className="h-5 w-5 text-[#174c38]" /><p className="mt-3 text-sm font-bold">أعمال الخير</p><p className="mt-1 text-xs text-[#5d6b61]">{summary.goodDeedsDone} من {summary.goodDeedsTotal}</p></Link>
        </div>
      </section>

      <section className="mt-8">
        <div className="mb-4"><h3 className="text-lg font-bold">أبواب سكينة</h3><p className="mt-1 text-xs text-[#616a63]">انتقل مباشرة إلى ما تحتاجه الآن</p></div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {sections.map((section) => <Link key={section.href} href={section.href} className="water-card flex items-center gap-4 rounded-3xl p-4 text-right transition hover:-translate-y-0.5 hover:shadow-lg">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#e7efe7] text-[#174c38]"><Icon name={section.icon} /></div>
            <div className="min-w-0 flex-1"><h4 className="text-sm font-bold">{section.title}</h4><p className="mt-1 text-xs leading-6 text-[#606963]">{section.description}</p></div>
            <span className="text-sm text-[#7c6433]" aria-hidden="true">←</span>
          </Link>)}
        </div>
      </section>

      <section className="water-card mt-7 rounded-3xl p-5 text-center"><p className="text-sm font-semibold text-[#7c6433]">خطوة صغيرة مع الذكر، وطمأنينة تكبر يوماً بعد يوم.</p><p className="mt-2 text-xs text-[#616a63]">سَكِينَة · رفيقك اليومي للعبادة</p></section>
      <footer className="pb-5 pt-5 text-center text-xs text-[#616962]">التقنية بذكاء، والحياة ببساطة.</footer>
    </div>
  </main>;
}
