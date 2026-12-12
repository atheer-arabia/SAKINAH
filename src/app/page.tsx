"use client";

import Link from "next/link";
import { useState } from "react";
import { useClientValue, useStoredState } from "../lib/browser-state";

type IconName = "book" | "moon" | "sparkle" | "heart" | "sun" | "settings";

function Icon({ name, className = "h-5 w-5" }: { name: IconName; className?: string }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} {...common}>
      {name === "book" && <><path d="M12 7v13" /><path d="M3.5 5.5c3.2-1.1 6-.5 8.5 1.5v13c-2.5-2-5.3-2.6-8.5-1.5z" /><path d="M20.5 5.5c-3.2-1.1-6-.5-8.5 1.5v13c2.5-2 5.3-2.6 8.5-1.5z" /></>}
      {name === "moon" && <path d="M20.2 15.4A8.5 8.5 0 0 1 8.6 3.8 8.7 8.7 0 1 0 20.2 15.4Z" />}
      {name === "sparkle" && <><path d="m12 2 1.8 7.2L21 12l-7.2 1.8L12 21l-1.8-7.2L3 12l7.2-2.8L12 2Z" /><path d="m19 2 .7 2.3L22 5l-2.3.7L19 8l-.7-2.3L16 5l2.3-.7L19 2Z" /></>}
      {name === "heart" && <path d="M20.8 8.8c0 4.2-8.8 10-8.8 10s-8.8-5.8-8.8-10A4.6 4.6 0 0 1 12 6.2a4.6 4.6 0 0 1 8.8 2.6Z" />}
      {name === "sun" && <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>}
      {name === "settings" && <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.1 1.9-1.8 1.8-1.9-1.1-.1-.1a7.8 7.8 0 0 1-1.8.7l-.5 2.1h-2.6l-.5-2.1a7.8 7.8 0 0 1-1.8-.7l-.1.1-1.9 1.1-1.8-1.8 1.1-1.9.1-.1a7.8 7.8 0 0 1-.7-1.8L4 12.7v-2.6l2.1-.5a7.8 7.8 0 0 1 .7-1.8l-.1-.1-1.1-1.9 1.8-1.8 1.9 1.1.1.1a7.8 7.8 0 0 1 1.8-.7l.5-2.1h2.6l.5 2.1a7.8 7.8 0 0 1 1.8.7l.1-.1 1.9-1.1 1.8 1.8-1.1 1.9-.1.1a7.8 7.8 0 0 1 .7 1.8l2.1.5v2.6l-2.1.5a7.8 7.8 0 0 1-.7 1.8Z" /></>}
    </svg>
  );
}

const sections = [
  { href: "/quran", title: "القرآن الكريم", description: "المصحف والتفسير والتلاوة والحفظ", icon: "book" as const, tone: "green" },
  { href: "/worship", title: "العبادات", description: "الصلاة والأذكار والقبلة", icon: "moon" as const, tone: "gold" },
  { href: "/knowledge", title: "العلم الشرعي", description: "الفقه والحديث والسيرة", icon: "sparkle" as const, tone: "blue" },
  { href: "/journey", title: "رحلتي", description: "متابعة وردك وأهدافك اليومية", icon: "heart" as const, tone: "rose" },
];

const madhhabNames: Record<string, string> = {
  hanafi: "الحنفي",
  maliki: "المالكي",
  shafii: "الشافعي",
  hanbali: "الحنبلي",
};

type Madhhab = "hanafi" | "maliki" | "shafii" | "hanbali";
type Preferences = { dark: boolean; madhhab: Madhhab };

const PREFERENCES_KEY = "sakina.preferences.v1";
const MADHHABS: readonly string[] = ["hanafi", "maliki", "shafii", "hanbali"];
const DEFAULT_PREFERENCES: Preferences = { dark: false, madhhab: "shafii" };

function parsePreferences(raw: string | null): Preferences {
  if (!raw) return DEFAULT_PREFERENCES;
  try {
    const saved = JSON.parse(raw);
    return {
      dark: typeof saved?.dark === "boolean" ? saved.dark : DEFAULT_PREFERENCES.dark,
      madhhab: MADHHABS.includes(saved?.madhhab) ? (saved.madhhab as Madhhab) : DEFAULT_PREFERENCES.madhhab,
    };
  } catch (error) {
    console.error("تعذر تحميل إعدادات سكينة:", error);
    return DEFAULT_PREFERENCES;
  }
}

function serializePreferences(value: Preferences): string {
  return JSON.stringify(value);
}

function formatToday(): string {
  return new Intl.DateTimeFormat("ar", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  }).format(new Date());
}

export default function Home() {
  const [preferences, setPreferences] = useStoredState(PREFERENCES_KEY, parsePreferences, serializePreferences);
  const { dark, madhhab } = preferences;
  const date = useClientValue(formatToday, "");
  const [settingsOpen, setSettingsOpen] = useState(false);

  function setDark(value: boolean) {
    setPreferences((current) => ({ ...current, dark: value }));
  }

  function setMadhhab(value: Madhhab) {
    setPreferences((current) => ({ ...current, madhhab: value }));
  }

  return (
    <main dir="rtl" className={`min-h-screen transition-colors duration-300 ${dark ? "bg-[#101b17] text-[#f5f0e5]" : "bg-[#f5f6f0] text-[#1d3027]"}`} >
      <div className="mx-auto min-h-screen max-w-4xl px-4 pb-10 sm:px-7">
        <header className="flex items-center justify-between py-5">
          <Link href="/" className="flex items-center gap-3" aria-label="سكينة - الرئيسية">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#174c38] text-3xl text-[#e9d49a] shadow-sm">س</div>
            <div>
              <h1 className="text-xl font-bold tracking-normal">سَكِينَة</h1>
              <p className={`text-xs ${dark ? "text-[#aab9ae]" : "text-[#77877c]"}`}>رفيق المسلم اليومي</p>
            </div>
          </Link>
          <div className="flex items-center gap-2">
            <button onClick={() => setSettingsOpen(!settingsOpen)} aria-label="الإعدادات" className={`flex h-11 w-11 items-center justify-center rounded-full border ${dark ? "border-[#344a3e] bg-[#1b2a22]" : "border-[#e3e8df] bg-white"}`}><Icon name="settings" /></button>
            <button onClick={() => setDark(!dark)} aria-label="تغيير المظهر" className={`flex h-11 w-11 items-center justify-center rounded-full border text-xl ${dark ? "border-[#344a3e] bg-[#1b2a22] text-[#e6d39c]" : "border-[#e3e8df] bg-white text-[#55715e]"}`}>{dark ? <Icon name="sun" /> : <Icon name="moon" />}</button>
          </div>
        </header>

        {settingsOpen && (
          <section className={`mb-6 rounded-3xl border p-5 ${dark ? "border-[#34483a] bg-[#19271f]" : "border-[#e8e9df] bg-white"}`}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold">إعدادات سكينة</h2>
              <button onClick={() => setSettingsOpen(false)} className="text-sm text-[#b28d43]">إغلاق</button>
            </div>
            <label htmlFor="madhhab" className="mb-2 block text-sm font-semibold">المذهب الفقهي المفضّل</label>
            <select id="madhhab" value={madhhab} onChange={(event) => setMadhhab(event.target.value as Madhhab)} className="w-full rounded-xl border border-[#dfe5dc] bg-white p-3 text-[#20352b]">
              <option value="hanafi">المذهب الحنفي</option>
              <option value="maliki">المذهب المالكي</option>
              <option value="shafii">المذهب الشافعي</option>
              <option value="hanbali">المذهب الحنبلي</option>
            </select>
            <p className="mt-3 text-xs">المذهب المحدد: {madhhabNames[madhhab]}</p>
            <p className="mt-2 text-xs opacity-70">تُحفظ تفضيلاتك على هذا الجهاز دون الحاجة إلى حساب.</p>
            <Link href="/backup" className="mt-4 flex items-center justify-between rounded-xl border border-[#dfe6dc] bg-[#f5f7f1] px-4 py-3 text-sm font-semibold text-[#174c38]">النسخ الاحتياطي والاستعادة <span>←</span></Link>
          </section>
        )}

        <section className="pt-5">
          <p className={`text-sm ${dark ? "text-[#b6c5b9]" : "text-[#718177]"}`}>{date || " "}</p>
          <h2 className="mt-2 text-3xl font-bold leading-relaxed">السلام عليكم</h2>
          <p className={`mt-1 text-sm ${dark ? "text-[#aab9ae]" : "text-[#78877d]"}`}>اجعل يومك عامراً بالقرب من الله.</p>
        </section>

        <section className="relative mt-7 overflow-hidden rounded-[2rem] bg-[#174c38] p-7 text-white shadow-lg sm:p-8">
          <div className="pointer-events-none absolute -left-8 -top-12 h-48 w-48 rounded-full border border-[#ffffff18]" />
          <div className="pointer-events-none absolute -left-2 -top-5 h-36 w-36 rounded-full border border-[#ffffff18]" />
          <div className="relative">
            <div className="flex items-center gap-2 text-sm text-[#e7d9ad]"><Icon name="moon" className="h-4 w-4" /><span>صلاتك وطمأنينتك</span></div>
            <h3 className="mt-5 text-2xl font-bold">حافظ على صلاتك</h3>
            <p className="mt-2 max-w-sm text-sm leading-7 text-[#e0eee5]">ابدأ بإعداد عباداتك، وتابع أدواتك اليومية من مكان واحد.</p>
            <Link href="/worship" className="mt-5 inline-flex rounded-full bg-[#e8d49b] px-5 py-3 text-sm font-bold text-[#234b37] transition hover:bg-[#f3e4b9]">الانتقال إلى العبادات</Link>
          </div>
        </section>

        <section className="mt-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold">مساحتك اليومية</h3>
              <p className={`mt-1 text-xs ${dark ? "text-[#aab9ae]" : "text-[#87938a]"}`}>أبواب الخير بين يديك</p>
            </div>
            <span className="text-[#b28d43]"><Icon name="sparkle" className="h-5 w-5" /></span>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {sections.map((section) => (
              <Link key={section.href} href={section.href} className={`rounded-3xl border p-4 text-right transition hover:-translate-y-1 hover:shadow-md ${dark ? "border-[#2c4034] bg-[#19271f]" : "border-[#e9ece5] bg-white shadow-sm"}`}>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e7efe7] text-2xl text-[#174c38]"><Icon name={section.icon} className="h-6 w-6" /></div>
                <h4 className="mt-4 text-base font-bold">{section.title}</h4>
                <p className={`mt-2 text-sm leading-7 ${dark ? "text-[#aab9ae]" : "text-[#849087]"}`}>{section.description}</p>
                <p className="mt-3 text-xs font-semibold text-[#a88745]">استكشف القسم ←</p>
              </Link>
            ))}
          </div>
        </section>

        <section className={`mt-7 rounded-3xl border p-5 ${dark ? "border-[#34483a] bg-[#19271f]" : "border-[#e8e9df] bg-[#f0f2e9]"}`}>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className={`text-xs ${dark ? "text-[#b6c5b9]" : "text-[#78877d]"}`}>خطوة صغيرة كل يوم</p>
              <h3 className="mt-2 font-bold">وردك اليومي</h3>
              <p className={`mt-2 text-xs leading-6 ${dark ? "text-[#aab9ae]" : "text-[#7b897f]"}`}>خصّص وقتاً للقرآن والذكر والتعلّم، واجعل الاستمرار هدفك.</p>
              <Link href="/journey" className="mt-3 inline-block text-xs font-bold text-[#a88745]">تابع رحلتك ←</Link>
            </div>
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-4 border-[#d8c48e] text-[#a88745]"><Icon name="book" className="h-7 w-7" /></div>
          </div>
        </section>

        <section className="mt-8 text-center">
          <p className={`text-xs ${dark ? "text-[#71877a]" : "text-[#a0aaa0]"}`}>أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ</p>
          <p className={`mt-2 text-xs ${dark ? "text-[#65796c]" : "text-[#adb5aa]"}`}>سَكِينَة · رفيق المسلم اليومي</p>
        </section>
        <footer className="pb-5 pt-5 text-center text-xs text-[#9aa69b]">التقنية بذكاء، والحياة ببساطة.</footer>
      </div>
    </main>
  );
}
