"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

type Dhikr = {
  id: string;
  text: string;
  count: number;
  source: string;
  note?: string;
};

const morning: Dhikr[] = [
  {
    id: "kursi",
    text: "اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ.",
    count: 1,
    source: "سورة البقرة: 255",
    note: "يمكن فتح المصحف لقراءة الآية كاملة.",
  },
  {
    id: "ikhlas",
    text: "قُلْ هُوَ اللَّهُ أَحَدٌ ۝ اللَّهُ الصَّمَدُ ۝ لَمْ يَلِدْ وَلَمْ يُولَدْ ۝ وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ",
    count: 3,
    source: "سورة الإخلاص",
  },
  {
    id: "falaq",
    text: "قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ ۝ مِن شَرِّ مَا خَلَقَ ۝ وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ ۝ وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ ۝ وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ",
    count: 3,
    source: "سورة الفلق",
  },
  {
    id: "nas",
    text: "قُلْ أَعُوذُ بِرَبِّ النَّاسِ ۝ مَلِكِ النَّاسِ ۝ إِلَٰهِ النَّاسِ ۝ مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ ۝ الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ ۝ مِنَ الْجِنَّةِ وَالنَّاسِ",
    count: 3,
    source: "سورة الناس",
  },
  {
    id: "sayyid",
    text: "اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي، فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ.",
    count: 1,
    source: "صحيح البخاري — سيد الاستغفار",
  },
  {
    id: "raditu",
    text: "رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا.",
    count: 3,
    source: "سنن أبي داود والترمذي",
  },
  {
    id: "subhan",
    text: "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ.",
    count: 100,
    source: "صحيح مسلم",
  },
];

function localDateKey() {\n  const date = new Date();\n  const year = date.getFullYear();\n  const month = String(date.getMonth() + 1).padStart(2, "0");\n  const day = String(date.getDate()).padStart(2, "0");\n  return `${year}-${month}-${day}`;\n}\n\nconst evening: Dhikr[] = morning.map((item) =>
  item.id === "sayyid"
    ? {
        ...item,
        text: "اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي، فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ.",
      }
    : item
);

export default function WorshipPage() {
  const [period, setPeriod] = useState<"morning" | "evening">("morning");
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [ready, setReady] = useState(false);
  const items = period === "morning" ? morning : evening;
  const key = `sakina.adhkar.${period}.v1`;\n  const [today] = useState(localDateKey);\n  const dailyKey = `${key}.daily`;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      setProgress(saved ? JSON.parse(saved) : {});
    } catch {
      setProgress({});
    }
    setReady(true);
  }, [dailyKey, today]);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(dailyKey, JSON.stringify({ date: today, counts: progress }));\n      localStorage.setItem(key, JSON.stringify(progress));
    } catch {
      // Progress remains available in the current session if storage is unavailable.
    }
  }, [dailyKey, key, progress, ready, today]);

  const completed = useMemo(
    () => items.filter((item) => (progress[item.id] ?? 0) >= item.count).length,
    [items, progress]
  );
  const total = items.length;

  function increment(item: Dhikr) {
    setProgress((current) => ({
      ...current,
      [item.id]: Math.min(item.count, (current[item.id] ?? 0) + 1),
    }));
  }

  function reset() {
    setProgress({});
  }

  return (
    <main dir="rtl" className="mx-auto w-full max-w-3xl px-4 py-8 text-[#24372d]">
      <header className="mb-7">
        <p className="mb-2 text-sm font-medium text-[#8b9b70]">سَكِينَة · رفيق المسلم اليومي</p>
        <h1 className="text-3xl font-bold tracking-tight">الأذكار اليومية</h1>
        <p className="mt-2 text-sm leading-7 text-[#718176]">
          أذكار الصباح والمساء مع عدّاد يومي يُعاد تلقائياً مع بداية يوم جديد، ويحفظ تقدمك على هذا الجهاز.
        </p>
      </header>

      <Link href="/prayer" className="mb-5 flex items-center justify-between rounded-2xl border border-[#dce7d9] bg-[#eef4eb] p-4 transition hover:bg-[#e5efe2]">
        <div>
          <p className="font-bold text-[#315c43]">مواقيت الصلاة واتجاه القبلة</p>
          <p className="mt-1 text-xs text-[#718176]">حدّد موقعك لعرض المواقيت والاتجاه المحسوب</p>
        </div>
        <span className="text-xl text-[#9a762f]">←</span>
      </Link>

      <div className="mb-5 grid grid-cols-2 gap-2 rounded-2xl bg-[#edf2e9] p-1">
        <button
          type="button"
          onClick={() => setPeriod("morning")}
          className={`rounded-xl px-4 py-3 text-sm font-semibold transition ${period === "morning" ? "bg-white text-[#315c43] shadow-sm" : "text-[#718176]"}`}
        >
          أذكار الصباح
        </button>
        <button
          type="button"
          onClick={() => setPeriod("evening")}
          className={`rounded-xl px-4 py-3 text-sm font-semibold transition ${period === "evening" ? "bg-white text-[#315c43] shadow-sm" : "text-[#718176]"}`}
        >
          أذكار المساء
        </button>
      </div>

      <section className="mb-6 rounded-2xl border border-[#e1e9df] bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">إنجاز الورد</p>
            <p className="mt-1 text-xs text-[#849187]">{completed} من {total} أذكار مكتملة · {today}</p>
          </div>
          <span className="text-lg font-bold tabular-nums text-[#52765a]">{Math.round((completed / total) * 100)}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-[#edf2e9]">
          <div className="h-full rounded-full bg-[#6d936d] transition-all" style={{ width: `${(completed / total) * 100}%` }} />
        </div>
      </section>

      <div className="space-y-3">
        {items.map((item, index) => {
          const count = progress[item.id] ?? 0;
          const done = count >= item.count;
          return (
            <article key={item.id} className={`rounded-2xl border p-4 transition ${done ? "border-[#cbdcc9] bg-[#f5f8f2]" : "border-[#e5eae3] bg-white"}`}>
              <div className="mb-3 flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[#8b9b70]">الذكر {index + 1}</span>
                <span className="text-xs text-[#849187]">المصدر: {item.source}</span>
              </div>
              <p className="text-lg leading-[2.1] text-[#263d30]">{item.text}</p>
              {item.note && <p className="mt-2 text-xs text-[#9a8060]">{item.note}</p>}
              <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#e9eee7] pt-3">
                <span className="text-sm text-[#718176]">التكرار: {item.count}</span>
                <button
                  type="button"
                  onClick={() => increment(item)}
                  disabled={done}
                  className={`min-w-28 rounded-xl px-4 py-2.5 text-sm font-bold transition ${done ? "bg-[#e3ece0] text-[#55765b]" : "bg-[#315c43] text-white hover:bg-[#244a34]"}`}
                >
                  {done ? "اكتمل" : `تسبيح · ${count} / ${item.count}`}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs leading-6 text-[#849187]">يُحفظ التقدم محلياً على جهازك، ولا يحتاج إلى إنشاء حساب.</p>
        <button type="button" onClick={reset} className="rounded-xl border border-[#dce5d9] px-4 py-2 text-sm font-semibold text-[#617568] hover:bg-[#f4f7f2]">
          إعادة ضبط ورد اليوم
        </button>
      </div>
    </main>
  );
}
