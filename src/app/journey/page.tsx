"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type ReadingPosition = { surah: number; ayah: number };
type GoalState = { quran: boolean; adhkar: boolean; learning: boolean; prayer: boolean };

const LAST_READ_KEY = "sakina.quran.lastread.v1";
const BOOKMARK_KEY = "sakina.quran.bookmark.v1";
const GOALS_KEY = "sakina.journey.goals.v1";

const surahNames = [
  "الفاتحة","البقرة","آل عمران","النساء","المائدة","الأنعام","الأعراف","الأنفال","التوبة","يونس",
  "هود","يوسف","الرعد","إبراهيم","الحجر","النحل","الإسراء","الكهف","مريم","طه",
  "الأنبياء","الحج","المؤمنون","النور","الفرقان","الشعراء","النمل","القصص","العنكبوت","الروم",
  "لقمان","السجدة","الأحزاب","سبأ","فاطر","يس","الصافات","ص","الزمر","غافر",
  "فصلت","الشورى","الزخرف","الدخان","الجاثية","الأحقاف","محمد","الفتح","الحجرات","ق",
  "الذاريات","الطور","النجم","القمر","الرحمن","الواقعة","الحديد","المجادلة","الحشر","الممتحنة",
  "الصف","الجمعة","المنافقون","التغابن","الطلاق","التحريم","الملك","القلم","الحاقة","المعارج",
  "نوح","الجن","المزمل","المدثر","القيامة","الإنسان","المرسلات","النبأ","النازعات","عبس",
  "التكوير","الانفطار","المطففين","الانشقاق","البروج","الطارق","الأعلى","الغاشية","الفجر","البلد",
  "الشمس","الليل","الضحى","الشرح","التين","العلق","القدر","البينة","الزلزلة","العاديات",
  "القارعة","التكاثر","العصر","الهمزة","الفيل","قريش","الماعون","الكوثر","الكافرون","النصر",
  "المسد","الإخلاص","الفلق","الناس"
];

const goalItems: { key: keyof GoalState; title: string; description: string; href: string }[] = [
  { key: "quran", title: "ورد من القرآن", description: "اقرأ ولو صفحات قليلة بتدبر.", href: "/quran" },
  { key: "adhkar", title: "أذكار الصباح أو المساء", description: "أتمّ وردك اليومي من الأذكار.", href: "/worship" },
  { key: "prayer", title: "المحافظة على الصلاة", description: "تابع مواقيت الصلاة ونظّم يومك.", href: "/prayer" },
  { key: "learning", title: "تعلّم مسألة شرعية", description: "اقرأ موضوعاً موثقاً وتحقق من مصدره.", href: "/knowledge" },
];

const emptyGoals: GoalState = { quran: false, adhkar: false, prayer: false, learning: false };

function readPosition(key: string): ReadingPosition | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const value = JSON.parse(raw);
    if (Number.isInteger(value.surah) && value.surah >= 1 && value.surah <= 114 && Number.isInteger(value.ayah) && value.ayah >= 1) {
      return { surah: value.surah, ayah: value.ayah };
    }
  } catch { /* بيانات غير صالحة */ }
  return null;
}

export default function JourneyPage() {
  const [lastRead, setLastRead] = useState<ReadingPosition | null>(null);
  const [bookmark, setBookmark] = useState<ReadingPosition | null>(null);
  const [adhkarDone, setAdhkarDone] = useState(0);
  const [goals, setGoals] = useState<GoalState>(emptyGoals);
  const [dateLabel, setDateLabel] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setLastRead(readPosition(LAST_READ_KEY));
    setBookmark(readPosition(BOOKMARK_KEY));
    try {
      const today = new Date();
      const dateKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
      const morningSaved = JSON.parse(localStorage.getItem("sakina.adhkar.morning.v1.daily") || "null");
      const eveningSaved = JSON.parse(localStorage.getItem("sakina.adhkar.evening.v1.daily") || "null");
      const morning = morningSaved?.date === dateKey ? morningSaved.counts || {} : {};
      const evening = eveningSaved?.date === dateKey ? eveningSaved.counts || {} : {};
      const completedCount = (values: Record<string, number>) => {
        const targets: Record<string, number> = { kursi: 1, ikhlas: 3, falaq: 3, nas: 3, sayyid: 1, raditu: 3, subhan: 100 };
        return Object.entries(targets).filter(([id, target]) => (values[id] || 0) >= target).length;
      };
      setAdhkarDone(Math.max(completedCount(morning), completedCount(evening)));
    } catch {
      setAdhkarDone(0);
    }
    try {
      const saved = JSON.parse(localStorage.getItem(GOALS_KEY) || "null");
      if (saved && saved.date === new Date().toLocaleDateString("en-CA")) {
        setGoals({ ...emptyGoals, ...saved.goals });
      }
    } catch { /* تجاهل الإعدادات غير الصالحة */ }
    setDateLabel(new Intl.DateTimeFormat("ar", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date()));
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(GOALS_KEY, JSON.stringify({ date: new Date().toLocaleDateString("en-CA"), goals }));
    } catch { /* تبقى الأهداف في الذاكرة الحالية */ }
  }, [goals, loaded]);

  const completedGoals = useMemo(() => goalItems.filter((item) => goals[item.key]).length, [goals]);
  const percentage = Math.round((completedGoals / goalItems.length) * 100);

  function toggleGoal(key: keyof GoalState) {
    setGoals((current) => ({ ...current, [key]: !current[key] }));
  }

  const positionText = (position: ReadingPosition | null) =>
    position ? `${surahNames[position.surah - 1]} · الآية ${position.ayah}` : "لم يُسجّل موضع بعد";

  return (
    <main dir="rtl" className="mx-auto min-h-screen w-full max-w-3xl px-4 py-8 text-[#24372d]">
      <Link href="/" className="text-sm font-semibold text-[#718176] hover:text-[#315c43]">← العودة إلى الرئيسية</Link>
      <header className="mb-7 mt-8">
        <p className="mb-2 text-sm font-medium text-[#8b9b70]">سَكِينَة · خطوات صغيرة وأثر مستمر</p>
        <h1 className="text-3xl font-bold">رحلتي</h1>
        <p className="mt-2 text-sm text-[#718176]">{dateLabel}</p>
        <p className="mt-3 text-sm leading-7 text-[#718176]">مساحتك لمتابعة وردك وأهدافك. التقدم محفوظ محلياً على هذا الجهاز.</p>
      </header>

      <section className="rounded-3xl bg-[#175c40] p-5 text-white shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm text-[#e8d7a8]">إنجاز أهداف اليوم</p>
            <p className="mt-2 text-3xl font-bold tabular-nums">{percentage}%</p>
            <p className="mt-1 text-xs text-[#e1eee5]">{completedGoals} من {goalItems.length} أهداف مكتملة</p>
          </div>
          <div className="flex h-20 w-20 items-center justify-center rounded-full border-[6px] border-[#d9c58f] text-2xl font-bold tabular-nums text-[#f0dfae]">{completedGoals}/{goalItems.length}</div>
        </div>
        <div className="mt-5 h-2 overflow-hidden rounded-full bg-[#ffffff30]">
          <div className="h-full rounded-full bg-[#e8d49b] transition-all" style={{ width: `${percentage}%` }} />
        </div>
      </section>

      <section className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link href="/quran" className="rounded-2xl border border-[#e1e9df] bg-white p-4 transition hover:border-[#b9cbb7]">
          <p className="text-xs text-[#849187]">آخر موضع قراءة</p>
          <p className="mt-2 font-bold text-[#315c43]">{positionText(lastRead)}</p>
          <p className="mt-2 text-xs text-[#9a762f]">افتح المصحف ←</p>
        </Link>
        <Link href="/quran" className="rounded-2xl border border-[#e1e9df] bg-white p-4 transition hover:border-[#b9cbb7]">
          <p className="text-xs text-[#849187]">علامتك المرجعية</p>
          <p className="mt-2 font-bold text-[#315c43]">{positionText(bookmark)}</p>
          <p className="mt-2 text-xs text-[#9a762f]">العودة إلى العلامة ←</p>
        </Link>
        <Link href="/worship" className="rounded-2xl border border-[#e1e9df] bg-white p-4 transition hover:border-[#b9cbb7]">
          <p className="text-xs text-[#849187]">الأذكار المكتملة في آخر ورد</p>
          <p className="mt-2 font-bold text-[#315c43]">{adhkarDone} من 7</p>
          <p className="mt-2 text-xs text-[#9a762f]">افتح الأذكار ←</p>
        </Link>
        <Link href="/knowledge" className="rounded-2xl border border-[#e1e9df] bg-white p-4 transition hover:border-[#b9cbb7]">
          <p className="text-xs text-[#849187]">مساحة التعلّم</p>
          <p className="mt-2 font-bold text-[#315c43]">موضوعات شرعية موثقة</p>
          <p className="mt-2 text-xs text-[#9a762f]">تابع التعلّم ←</p>
        </Link>
      </section>

      <section className="mt-7">
        <div className="mb-3">
          <h2 className="text-lg font-bold">أهداف اليوم</h2>
          <p className="mt-1 text-xs text-[#849187]">اختر ما أنجزته، ويمكنك تعديل العلامات في أي وقت.</p>
        </div>
        <div className="space-y-3">
          {goalItems.map((item) => (
            <div key={item.key} className={`flex items-center gap-3 rounded-2xl border p-4 transition ${goals[item.key] ? "border-[#cbdcc9] bg-[#f3f7f0]" : "border-[#e1e9df] bg-white"}`}>
              <button type="button" role="checkbox" aria-checked={goals[item.key]} onClick={() => toggleGoal(item.key)} className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-sm font-bold ${goals[item.key] ? "border-[#315c43] bg-[#315c43] text-white" : "border-[#cbd7c9] bg-white text-transparent"}`}>✓</button>
              <Link href={item.href} className="min-w-0 flex-1">
                <p className={`text-sm font-bold ${goals[item.key] ? "text-[#55765b]" : "text-[#354b3d]"}`}>{item.title}</p>
                <p className="mt-1 text-xs text-[#849187]">{item.description}</p>
              </Link>
              <span className="text-xs text-[#9a762f]">←</span>
            </div>
          ))}
        </div>
      </section>

      <p className="mt-7 rounded-2xl bg-[#f0f3ec] p-4 text-xs leading-6 text-[#718176]">هذه المتابعة شخصية ومحلية على جهازك. علامات الأهداف اختيارية ولا تعني حكماً على قبول العبادة؛ القبول إلى الله وحده.</p>
    </main>
  );
}
