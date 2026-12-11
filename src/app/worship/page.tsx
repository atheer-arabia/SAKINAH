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

type PrayerTimesCache = { date?: string; timings?: Record<string, string>; timezone?: string };
type ReminderSettings = {
  enabled: boolean;
  morningAnchor: "Fajr" | "Sunrise";
  eveningAnchor: "Asr" | "Maghrib";
  morningOffset: number;
  eveningOffset: number;
};
const PRAYER_CACHE_KEY = "sakina.prayer-times.v1";
const REMINDER_SETTINGS_KEY = "sakina.adhkar.reminder-settings.v1";
const REMINDER_SENT_KEY = "sakina.adhkar.reminders-sent.v1";

const JOURNEY_GOALS_KEY = "sakina.journey.goals.v1";
const JOURNEY_HISTORY_KEY = "sakina.journey.history.v1";
const emptyJourneyGoals = { quran: false, adhkar: false, prayer: false, learning: false };

function syncJourneyAdhkarGoal(completed: boolean) {
  if (!completed) return;
  const today = localDateKey();
  try {
    const savedGoals = JSON.parse(localStorage.getItem(JOURNEY_GOALS_KEY) || "null");
    const goals = { ...emptyJourneyGoals, ...(savedGoals?.date === today ? savedGoals.goals : {}), adhkar: true };
    localStorage.setItem(JOURNEY_GOALS_KEY, JSON.stringify({ date: today, goals }));
    const savedHistory = JSON.parse(localStorage.getItem(JOURNEY_HISTORY_KEY) || "[]");
    const history = Array.isArray(savedHistory) ? savedHistory.filter((item) => item && item.date !== today) : [];
    history.push({ date: today, goals });
    history.sort((a, b) => a.date.localeCompare(b.date));
    localStorage.setItem(JOURNEY_HISTORY_KEY, JSON.stringify(history.slice(-90)));
  } catch {
    // يظل إنجاز الأذكار محفوظاً في سجل الأذكار حتى إن تعذر تحديث الرحلة.
  }
}
const DEFAULT_REMINDERS: ReminderSettings = {
  enabled: false,
  morningAnchor: "Fajr",
  eveningAnchor: "Asr",
  morningOffset: 20,
  eveningOffset: 0,
};
const prayerLabels: Record<string, string> = {
  Fajr: "الفجر", Sunrise: "الشروق", Asr: "العصر", Maghrib: "المغرب",
};

function dateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function reminderDate(time: string | undefined, offsetMinutes: number, baseDate: Date | null) {
  const match = time?.match(/^(\d{1,2}):(\d{2})/);
  if (!match || !baseDate) return null;
  const date = new Date(baseDate);
  date.setHours(Number(match[1]), Number(match[2]), 0, 0);
  date.setMinutes(date.getMinutes() + offsetMinutes);
  return date;
}

function formatClock(date: Date | null) {
  return date ? new Intl.DateTimeFormat("ar", { hour: "2-digit", minute: "2-digit" }).format(date) : "—";
}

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

function localDateKey() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
function localDateKeyFromDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const evening: Dhikr[] = morning.map((item) =>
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
  const [loadedDailyKey, setLoadedDailyKey] = useState("");
  const [reminderSettings, setReminderSettings] = useState<ReminderSettings>(DEFAULT_REMINDERS);
  const [remindersReady, setRemindersReady] = useState(false);
  const [prayerCache, setPrayerCache] = useState<PrayerTimesCache | null>(null);
  const [reminderStatus, setReminderStatus] = useState("");
  const items = period === "morning" ? morning : evening;
  const key = `sakina.adhkar.${period}.v1`;
  const [currentDate, setCurrentDate] = useState<Date | null>(null);
  const today = currentDate ? localDateKeyFromDate(currentDate) : "";

  useEffect(() => {
    setCurrentDate(new Date());
  }, []);
  const dailyKey = `${key}.daily`;

  useEffect(() => {
    try {
      const savedSettings = localStorage.getItem(REMINDER_SETTINGS_KEY);
      if (savedSettings) {
        const parsed = JSON.parse(savedSettings) as Partial<ReminderSettings>;
        setReminderSettings({
          ...DEFAULT_REMINDERS,
          ...parsed,
          morningAnchor: parsed.morningAnchor === "Sunrise" ? "Sunrise" : "Fajr",
          eveningAnchor: parsed.eveningAnchor === "Maghrib" ? "Maghrib" : "Asr",
          morningOffset: [0, 15, 20, 30, 60].includes(Number(parsed.morningOffset)) ? Number(parsed.morningOffset) : 20,
          eveningOffset: [0, 15, 20, 30, 60].includes(Number(parsed.eveningOffset)) ? Number(parsed.eveningOffset) : 0,
        });
      }
      const cachedPrayer = localStorage.getItem(PRAYER_CACHE_KEY);
      if (cachedPrayer) {
        const parsed = JSON.parse(cachedPrayer) as PrayerTimesCache;
        if (parsed.date === dateKey() && parsed.timings) setPrayerCache(parsed);
      }
    } catch {
      setReminderStatus("تعذر تحميل إعدادات التذكير المحفوظة.");
    } finally {
      setRemindersReady(true);
    }
  }, []);

  useEffect(() => {
    if (!remindersReady) return;
    try {
      localStorage.setItem(REMINDER_SETTINGS_KEY, JSON.stringify(reminderSettings));
    } catch {
      setReminderStatus("تعذر حفظ إعدادات التذكير على هذا الجهاز.");
    }
  }, [reminderSettings, remindersReady]);

  useEffect(() => {
    if (!remindersReady || !reminderSettings.enabled || !prayerCache?.timings) return;
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;

    const checkReminders = () => {
      const now = new Date();
      const todayKey = dateKey(now);
      let sent: Record<string, boolean> = {};
      try {
        sent = JSON.parse(localStorage.getItem(REMINDER_SENT_KEY) || "{}");
      } catch {
        sent = {};
      }
      const plans = [
        {
          id: "morning",
          label: "أذكار الصباح",
          time: reminderDate(prayerCache.timings?.[reminderSettings.morningAnchor], reminderSettings.morningOffset, new Date()),
        },
        {
          id: "evening",
          label: "أذكار المساء",
          time: reminderDate(prayerCache.timings?.[reminderSettings.eveningAnchor], reminderSettings.eveningOffset, new Date()),
        },
      ];
      for (const plan of plans) {
        const sentKey = `${todayKey}:${plan.id}`;
        if (!plan.time || sent[sentKey]) continue;
        const elapsed = now.getTime() - plan.time.getTime();
        if (elapsed >= 0 && elapsed <= 20 * 60 * 1000) {
          try {
            new Notification(`حان وقت ${plan.label}`, {
              body: "افتح سكينة لإتمام وردك اليومي.",
              tag: `sakina-${sentKey}`,
            });
            sent[sentKey] = true;
            localStorage.setItem(REMINDER_SENT_KEY, JSON.stringify(sent));
          } catch {
            setReminderStatus("تعذر عرض الإشعار. تحقق من أذونات المتصفح.");
          }
        }
      }
    };

    checkReminders();
    const timer = window.setInterval(checkReminders, 30_000);
    return () => window.clearInterval(timer);
  }, [prayerCache, reminderSettings, remindersReady]);

  useEffect(() => {
    setReady(false);
    try {
      const saved = localStorage.getItem(dailyKey);
      const parsed = saved ? JSON.parse(saved) : null;
      setProgress(parsed?.date === today && parsed.counts && typeof parsed.counts === "object" ? parsed.counts : {});
    } catch {
      setProgress({});
    }
    setLoadedDailyKey(dailyKey);
    setReady(true);
  }, [dailyKey, today]);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(dailyKey, JSON.stringify({ date: today, counts: progress }));
      localStorage.setItem(key, JSON.stringify(progress));
      const historyKey = "sakina.adhkar.completion-history.v1";
      const savedHistory = JSON.parse(localStorage.getItem(historyKey) || "{}");
      const history = savedHistory && typeof savedHistory === "object" && !Array.isArray(savedHistory) ? savedHistory : {};
      const targetsMet = items.every((item) => (progress[item.id] ?? 0) >= item.count);
      const dayRecord = history[today] && typeof history[today] === "object" ? history[today] : {};
      if (targetsMet) {
        history[today] = { ...dayRecord, [period]: true };
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - 89);
        const cutoffKey = localDateKeyFromDate(cutoff);
        for (const date of Object.keys(history)) if (date < cutoffKey) delete history[date];
        localStorage.setItem(historyKey, JSON.stringify(history));
      }
    } catch {
      // Progress remains available in the current session if storage is unavailable.
    }
  }, [dailyKey, key, progress, ready, today]);

  const completed = useMemo(
    () => items.filter((item) => (progress[item.id] ?? 0) >= item.count).length,
    [items, progress]
  );
  const total = items.length;

  useEffect(() => {
    if (!ready || loadedDailyKey !== dailyKey || completed !== total) return;
    syncJourneyAdhkarGoal(true);
  }, [completed, dailyKey, loadedDailyKey, ready, total]);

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

      <section className="mb-5 rounded-2xl border border-[#dce7d9] bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-bold text-[#315c43]">ربط الورد بمواقيت الصلاة</h2>
            <p className="mt-1 text-xs leading-6 text-[#718176]">حدّد توقيتاً مقترحاً لأذكار الصباح والمساء. تُحسب المواعيد من مواقيت الصلاة المحفوظة على جهازك.</p>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${prayerCache ? "bg-[#eaf2e8] text-[#315c43]" : "bg-[#f5f0e5] text-[#8a6a31]"}`}>
            {prayerCache ? "مواقيت اليوم متاحة" : "يلزم تحديث المواقيت"}
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-[#f7f9f5] p-3">
            <label htmlFor="morning-anchor" className="block text-sm font-semibold text-[#315c43]">أذكار الصباح بعد</label>
            <select id="morning-anchor" value={reminderSettings.morningAnchor} onChange={(event) => setReminderSettings((current) => ({ ...current, morningAnchor: event.target.value as "Fajr" | "Sunrise" }))} className="mt-2 w-full rounded-lg border border-[#dce5d9] bg-white p-2.5 text-sm">
              <option value="Fajr">الفجر</option>
              <option value="Sunrise">الشروق</option>
            </select>
            <label htmlFor="morning-offset" className="mt-3 block text-xs text-[#718176]">التأخير بعد الموعد</label>
            <select id="morning-offset" value={reminderSettings.morningOffset} onChange={(event) => setReminderSettings((current) => ({ ...current, morningOffset: Number(event.target.value) }))} className="mt-1 w-full rounded-lg border border-[#dce5d9] bg-white p-2.5 text-sm">
              <option value={0}>مباشرة</option><option value={15}>15 دقيقة</option><option value={20}>20 دقيقة</option><option value={30}>30 دقيقة</option><option value={60}>ساعة</option>
            </select>
            <p className="mt-2 text-xs text-[#849187]">الموعد التقريبي: {formatClock(reminderDate(prayerCache?.timings?.[reminderSettings.morningAnchor], reminderSettings.morningOffset, currentDate))}</p>
          </div>

          <div className="rounded-xl bg-[#f7f9f5] p-3">
            <label htmlFor="evening-anchor" className="block text-sm font-semibold text-[#315c43]">أذكار المساء بعد</label>
            <select id="evening-anchor" value={reminderSettings.eveningAnchor} onChange={(event) => setReminderSettings((current) => ({ ...current, eveningAnchor: event.target.value as "Asr" | "Maghrib" }))} className="mt-2 w-full rounded-lg border border-[#dce5d9] bg-white p-2.5 text-sm">
              <option value="Asr">العصر</option>
              <option value="Maghrib">المغرب</option>
            </select>
            <label htmlFor="evening-offset" className="mt-3 block text-xs text-[#718176]">التأخير بعد الموعد</label>
            <select id="evening-offset" value={reminderSettings.eveningOffset} onChange={(event) => setReminderSettings((current) => ({ ...current, eveningOffset: Number(event.target.value) }))} className="mt-1 w-full rounded-lg border border-[#dce5d9] bg-white p-2.5 text-sm">
              <option value={0}>مباشرة</option><option value={15}>15 دقيقة</option><option value={20}>20 دقيقة</option><option value={30}>30 دقيقة</option><option value={60}>ساعة</option>
            </select>
            <p className="mt-2 text-xs text-[#849187]">الموعد التقريبي: {formatClock(reminderDate(prayerCache?.timings?.[reminderSettings.eveningAnchor], reminderSettings.eveningOffset, currentDate))}</p>
          </div>
        </div>

        <button type="button" onClick={async () => {
          if (typeof Notification === "undefined") {
            setReminderStatus("هذا المتصفح لا يدعم إشعارات النظام.");
            return;
          }
          const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
          if (permission === "granted") {
            setReminderSettings((current) => ({ ...current, enabled: true }));
            setReminderStatus("تم تفعيل التذكير أثناء فتح صفحة الأذكار. احرص على إبقاء الصفحة مفتوحة قرب الموعد.");
          } else {
            setReminderSettings((current) => ({ ...current, enabled: false }));
            setReminderStatus("لم يُمنح إذن الإشعارات. يمكنك تغيير الإذن من إعدادات المتصفح.");
          }
        }} className="mt-4 w-full rounded-xl bg-[#315c43] px-4 py-3 text-sm font-semibold text-white">
          {reminderSettings.enabled ? "إعادة تفعيل إذن التذكير" : "تفعيل تذكيرات الأذكار"}
        </button>
        {reminderSettings.enabled && <button type="button" onClick={() => { setReminderSettings((current) => ({ ...current, enabled: false })); setReminderStatus("تم إيقاف تذكيرات الأذكار."); }} className="mt-2 w-full rounded-xl border border-[#dce5d9] px-4 py-2 text-sm font-semibold text-[#617568]">إيقاف التذكيرات</button>}
        {reminderStatus && <p role="status" className="mt-3 text-xs leading-6 text-[#718176]">{reminderStatus}</p>}
        <p className="mt-2 text-[11px] leading-5 text-[#9aa59a]">التنبيهات تعمل فقط أثناء بقاء صفحة الأذكار مفتوحة، وقد تتأثر بقيود المتصفح وتوفير الطاقة. لا تعمل كمنبّه خلفي مضمون. لا يُستخدم موقعك هنا؛ تُقرأ المواقيت المخزنة محلياً بعد إعدادها من صفحة الصلاة.</p>
        {!prayerCache && <Link href="/prayer" className="mt-3 inline-flex text-xs font-bold text-[#9a762f]">إعداد مواقيت الصلاة أولاً ←</Link>}
      </section>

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
