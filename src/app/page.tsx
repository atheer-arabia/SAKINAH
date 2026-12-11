"use client";

import { useEffect, useState } from "react";

const navigation = [
  { name: "الرئيسية", icon: "⌂" },
  { name: "القرآن", icon: "۞" },
  { name: "العبادات", icon: "☾" },
  { name: "العلم", icon: "✧" },
  { name: "رحلتي", icon: "♡" },
];

const features = [
  {
    title: "القرآن الكريم",
    description: "اقرأ، استمع، وتدبّر",
    icon: "۞",
    color: "bg-[#e8f1e9] text-[#246348]",
    label: "المصحف والتفسير",
  },
  {
    title: "الأذكار",
    description: "حصن يومك بذكر الله",
    icon: "◉",
    color: "bg-[#f5edda] text-[#9a762f]",
    label: "أذكار الصباح والمساء",
  },
  {
    title: "الفقه الإسلامي",
    description: "تعلّم وافهم دينك",
    icon: "✧",
    color: "bg-[#e9edf3] text-[#405d7b]",
    label: "المذاهب الأربعة",
  },
  {
    title: "السبحة",
    description: "اجعل لسانك رطباً بذكر الله",
    icon: "◎",
    color: "bg-[#f2e9e5] text-[#96654d]",
    label: "عداد التسبيح",
  },
];

export default function Home() {
  const [active, setActive] = useState("الرئيسية");
  const [dark, setDark] = useState(false);
  const [date, setDate] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [madhhab, setMadhhab] = useState("shafii");
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("sakina.preferences.v1");
      if (saved) {
        const preferences = JSON.parse(saved);
        if (["hanafi", "maliki", "shafii", "hanbali"].includes(preferences.madhhab)) {
          setMadhhab(preferences.madhhab);
        }
        if (typeof preferences.dark === "boolean") setDark(preferences.dark);
      }
    } catch (error) {
      console.error("تعذر تحميل الإعدادات:", error);
    }
    setPreferencesLoaded(true);

    setDate(
      new Intl.DateTimeFormat("ar", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date())
    );
  }, []);

  useEffect(() => {
    if (!preferencesLoaded) return;
    try {
      localStorage.setItem("sakina.preferences.v1", JSON.stringify({ madhhab, dark }));
    } catch (error) {
      console.error("تعذر حفظ الإعدادات:", error);
    }
  }, [madhhab, dark, preferencesLoaded]);

  const madhhabNames = {
    hanafi: "الحنفي",
    maliki: "المالكي",
    shafii: "الشافعي",
    hanbali: "الحنبلي",
  };

  return (
    <main
      dir="rtl"
      className={`min-h-screen transition-colors duration-300 ${
        dark ? "bg-[#101b17] text-[#f5f0e5]" : "bg-[#f7f8f3] text-[#20352b]"
      }`}
      style={{ fontFamily: "Arial, sans-serif" }}
    >
      <div className="mx-auto min-h-screen max-w-5xl px-4 pb-28 sm:px-7">
        <header className="flex items-center justify-between py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#176747] text-2xl text-[#e9d49a] shadow-sm">
              س
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-wide">سَكِينَة</h1>
              <p className={`text-xs ${dark ? "text-[#aab9ae]" : "text-[#77877c]"}`}>
                رفيق المسلم اليومي
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
          <button
            onClick={() => setSettingsOpen(!settingsOpen)}
            aria-label="الإعدادات"
            className="flex h-11 w-11 items-center justify-center rounded-full border"
          >
            ⚙
          </button>
          <button
            onClick={() => setDark(!dark)}
            aria-label="تغيير المظهر"
            className={`flex h-11 w-11 items-center justify-center rounded-full border text-xl ${
              dark
                ? "border-[#344a3e] bg-[#1b2a22] text-[#e6d39c]"
                : "border-[#e3e8df] bg-white text-[#55715e]"
            }`}
          >
            {dark ? "☀" : "☾"}
          </button>
          </div>
        </header>

        {settingsOpen && (
          <section className={`mb-6 rounded-3xl border p-5 ${
            dark ? "border-[#34483a] bg-[#19271f]" : "border-[#e8e9df] bg-white"
          }`}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-bold">إعدادات سكينة</h3>
              <button onClick={() => setSettingsOpen(false)}>إغلاق</button>
            </div>
            <label className="mb-2 block text-sm font-semibold">
              المذهب الفقهي المفضّل
            </label>
            <select
              value={madhhab}
              onChange={(event) => setMadhhab(event.target.value)}
              className="w-full rounded-xl border p-3"
            >
              <option value="hanafi">المذهب الحنفي</option>
              <option value="maliki">المذهب المالكي</option>
              <option value="shafii">المذهب الشافعي</option>
              <option value="hanbali">المذهب الحنبلي</option>
            </select>
            <p className="mt-4 text-xs">
              المذهب المحدد: {madhhabNames[madhhab as keyof typeof madhhabNames]}
            </p>
            <p className="mt-3 text-xs">تُحفظ تفضيلاتك على هذا الجهاز دون حساب.</p>
          </section>
        )}

        <section className="pt-5">
          <p className={`text-sm ${dark ? "text-[#b6c5b9]" : "text-[#718177]"}`}>
            {date || " "}
          </p>
          <h2 className="mt-2 text-3xl font-bold leading-relaxed">
            السلام عليكم
          </h2>
          <p className={`mt-1 text-sm ${dark ? "text-[#aab9ae]" : "text-[#78877d]"}`}>
            اجعل يومك عامراً بالقرب من الله.
          </p>
        </section>

        <section className="relative mt-7 overflow-hidden rounded-[28px] bg-[#175c40] p-6 text-white shadow-lg sm:p-8">
          <div className="pointer-events-none absolute -left-8 -top-12 h-48 w-48 rounded-full border border-[#ffffff18]" />
          <div className="pointer-events-none absolute -left-2 -top-5 h-36 w-36 rounded-full border border-[#ffffff18]" />

          <div className="relative">
            <div className="flex items-center gap-2 text-sm text-[#e7d9ad]">
              <span>☾</span>
              <span>صلاتك وطمأنينتك</span>
            </div>
            <h3 className="mt-5 text-2xl font-bold">حافظ على صلاتك</h3>
            <p className="mt-2 max-w-sm text-sm leading-7 text-[#e0eee5]">
              تابع مواقيت الصلاة وتذكيراتها بعد إعداد موقعك.
            </p>
            <button
              onClick={() => setActive("العبادات")}
              className="mt-5 rounded-full bg-[#e8d49b] px-5 py-3 text-sm font-bold text-[#234b37] transition hover:bg-[#f3e4b9]"
            >
              إعداد العبادات
            </button>
          </div>
          <div className="absolute bottom-5 left-6 text-6xl text-[#ffffff18]">
            ۞
          </div>
        </section>

        <section className="mt-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold">مساحتك اليومية</h3>
              <p className={`mt-1 text-xs ${dark ? "text-[#aab9ae]" : "text-[#87938a]"}`}>
                أبواب الخير بين يديك
              </p>
            </div>
            <span className="text-xl text-[#b28d43]">✧</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {features.map((feature) => (
              <button
                key={feature.title}
                onClick={() =>
                  setActive(
                    feature.title === "القرآن الكريم"
                      ? "القرآن"
                      : feature.title === "الفقه الإسلامي"
                        ? "العلم"
                        : "العبادات"
                  )
                }
                className={`rounded-3xl border p-4 text-right transition hover:-translate-y-1 ${
                  dark
                    ? "border-[#2c4034] bg-[#19271f]"
                    : "border-[#e9ece5] bg-white shadow-sm"
                }`}
              >
                <div className={`flex h-12 w-12 items-center justify-center rounded-2xl text-2xl ${feature.color}`}>
                  {feature.icon}
                </div>
                <h4 className="mt-4 text-sm font-bold">{feature.title}</h4>
                <p className={`mt-1 text-xs leading-6 ${dark ? "text-[#aab9ae]" : "text-[#849087]"}`}>
                  {feature.description}
                </p>
                <p className="mt-3 text-[11px] font-semibold text-[#a88745]">
                  {feature.label}
                </p>
              </button>
            ))}
          </div>
        </section>

        <section className={`mt-7 rounded-3xl border p-5 ${
          dark ? "border-[#34483a] bg-[#19271f]" : "border-[#e8e9df] bg-[#f0f2e9]"
        }`}>
          <div className="flex items-center justify-between">
            <div>
              <p className={`text-xs ${dark ? "text-[#b6c5b9]" : "text-[#78877d]"}`}>
                خطوة صغيرة كل يوم
              </p>
              <h3 className="mt-2 font-bold">وردك اليومي</h3>
              <p className={`mt-2 text-xs leading-6 ${dark ? "text-[#aab9ae]" : "text-[#7b897f]"}`}>
                خصّص وقتاً للقرآن والذكر والتعلّم.
              </p>
            </div>
            <div className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-[#d8c48e] text-2xl text-[#a88745]">
              ۞
            </div>
          </div>
        </section>

        <section className="mt-8 text-center">
          <p className={`text-xs ${dark ? "text-[#71877a]" : "text-[#a0aaa0]"}`}>
            ﴿ أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ ﴾
          </p>
          <p className={`mt-2 text-[10px] ${dark ? "text-[#65796c]" : "text-[#adb5aa]"}`}>
            سَكِينَة · رفيق المسلم اليومي
          </p>
        </section>
      </div>

      <nav
        className={`fixed inset-x-0 bottom-0 z-10 border-t backdrop-blur-xl ${
          dark
            ? "border-[#2c4034] bg-[#101b17]/95"
            : "border-[#e7eae3] bg-white/95"
        }`}
      >
        <div className="mx-auto flex max-w-2xl items-center justify-around px-2 py-3">
          {navigation.map((item) => (
            <button
              key={item.name}
              onClick={() => setActive(item.name)}
              className={`flex min-w-0 flex-col items-center gap-1 rounded-xl px-3 py-1 transition ${
                active === item.name
                  ? "font-bold text-[#23815a]"
                  : dark
                    ? "text-[#8da095]"
                    : "text-[#89958c]"
              }`}
            >
              <span className="text-xl">{item.icon}</span>
              <span className="text-[10px]">{item.name}</span>
            </button>
          ))}
        </div>
      </nav>
    </main>
  );
}
