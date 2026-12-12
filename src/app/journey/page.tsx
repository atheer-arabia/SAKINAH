"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { readStoredRaw, useClientValue, useStoredRaw, useStoredState, writeStoredRaw } from "../../lib/browser-state";

type ReadingPosition = { surah: number; ayah: number };
type GoalState = { quran: boolean; adhkar: boolean; learning: boolean; prayer: boolean };
type DayRecord = { date: string; goals: GoalState };
type ReadingHistory = Record<string, number>;
type ReadingDetailHistory = Record<string, string[]>;
type AdhkarHistory = Record<string, { morning?: boolean; evening?: boolean }>;
type ReviewHistory = Record<string, number>;
type ReviewDetailHistory = Record<string, string[]>;
type RecoveryState = Record<string, boolean>;

function isDueReview(item: unknown, todayKey: string): boolean {
  if (!item || typeof item !== "object" || !("dueDate" in item)) return false;
  return typeof item.dueDate === "string" && item.dueDate <= todayKey;
}

const LAST_READ_KEY = "sakina.quran.lastread.v1";
const BOOKMARK_KEY = "sakina.quran.bookmark.v1";
const GOALS_KEY = "sakina.journey.goals.v1";
const HISTORY_KEY = "sakina.journey.history.v1";
const RECOVERY_KEY = "sakina.journey.recovery.v1";
const READING_LOG_KEY = "sakina.quran.reading-log.v1";
const MEMORIZATION_KEY = "sakina.quran.memorization.v1";
const REVIEW_SCHEDULE_KEY = "sakina.quran.review-schedule.v1";
const ADHKAR_HISTORY_KEY = "sakina.adhkar.completion-history.v1";
const REVIEW_DETAILS_KEY = "sakina.quran.review-details.v1";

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

const ADHKAR_MORNING_KEY = "sakina.adhkar.morning.v1.daily";
const ADHKAR_EVENING_KEY = "sakina.adhkar.evening.v1.daily";
const REVIEW_HISTORY_KEY = "sakina.quran.review-history.v1";
const ADHKAR_TARGETS: Record<string, number> = { kursi: 1, ikhlas: 3, falaq: 3, nas: 3, sayyid: 1, raditu: 3, subhan: 100 };

type GoalsRecord = { date: string; goals: Partial<GoalState> };
type RecoveryRecord = { date: string; items: RecoveryState };

function localDayKey(): string {
  return new Date().toLocaleDateString("en-CA");
}

function longTodayLabel(): string {
  return new Intl.DateTimeFormat("ar", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
}

function serializeJson<T>(value: T): string {
  return JSON.stringify(value);
}

// كائن JSON صالح، أو كائن فارغ عند غياب البيانات أو تلفها أو كونها مصفوفة.
function plainObject<T extends object = Record<string, unknown>>(raw: string | null): T {
  if (!raw) return {} as T;
  try {
    const value: unknown = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value) ? (value as T) : ({} as T);
  } catch {
    return {} as T;
  }
}

function isReadKey(key: unknown): key is string {
  return typeof key === "string" && /^\d{1,3}:\d{1,3}$/.test(key);
}

function parsePosition(raw: string | null): ReadingPosition | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    if (Number.isInteger(value.surah) && value.surah >= 1 && value.surah <= 114 && Number.isInteger(value.ayah) && value.ayah >= 1) {
      return { surah: value.surah, ayah: value.ayah };
    }
  } catch { /* بيانات غير صالحة */ }
  return null;
}

function parseHistory(raw: string | null): DayRecord[] {
  if (!raw) return [];
  try {
    const saved = JSON.parse(raw);
    return Array.isArray(saved) ? saved.filter((item) => item && typeof item.date === "string" && item.goals) : [];
  } catch {
    return [];
  }
}

function parseGoalsRecord(raw: string | null): GoalsRecord | null {
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw);
    return saved && typeof saved.date === "string" ? { date: saved.date, goals: saved.goals ?? {} } : null;
  } catch {
    return null;
  }
}

function parseRecoveryRecord(raw: string | null): RecoveryRecord | null {
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw);
    return saved && typeof saved.date === "string" && saved.items && typeof saved.items === "object"
      ? { date: saved.date, items: saved.items }
      : null;
  } catch {
    return null;
  }
}

function goalsForDay(record: GoalsRecord | null, dayKey: string): GoalState {
  return record && record.date === dayKey ? { ...emptyGoals, ...record.goals } : emptyGoals;
}

function recoveryForDay(record: RecoveryRecord | null, dayKey: string): RecoveryState {
  return record && record.date === dayKey ? record.items : {};
}

function upsertDay(history: DayRecord[], dayKey: string, goals: GoalState): DayRecord[] {
  return [...history.filter((item) => item.date !== dayKey), { date: dayKey, goals }]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-90);
}

// يُستخدم لسجل القراءة وسجل المراجعة معاً: تواريخ YYYY-MM-DD ومواضع surah:ayah بلا تكرار.
function deriveDayKeyDetails(raw: string | null): Record<string, string[]> {
  return Object.fromEntries(
    Object.entries(plainObject(raw))
      .filter(([date, keys]) => /^\d{4}-\d{2}-\d{2}$/.test(date) && Array.isArray(keys))
      .map(([date, keys]): [string, string[]] => [date, [...new Set((keys as unknown[]).filter(isReadKey))]])
  );
}

function deriveReviewHistory(raw: string | null): ReviewHistory {
  return Object.fromEntries(
    Object.entries(plainObject(raw))
      .filter(([date, count]) => /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Number(count)))
      .map(([date, count]): [string, number] => [date, Number(count)])
  );
}

function deriveQuranStats(readingRaw: string | null, memorizationRaw: string | null, scheduleRaw: string | null, dayKey: string) {
  const readingLog = plainObject(readingRaw);
  const todayReads: unknown[] = Array.isArray(readingLog[dayKey]) ? (readingLog[dayKey] as unknown[]) : [];
  const memorized = Object.values(plainObject(memorizationRaw)).filter((status) => status === "memorized").length;
  const dueReviews = Object.values(plainObject(scheduleRaw)).filter((item) => isDueReview(item, dayKey)).length;
  return { readToday: new Set(todayReads).size, memorized, dueReviews };
}

function adhkarCountsFor(raw: string | null, dayKey: string): Record<string, number> {
  if (!raw) return {};
  try {
    const saved = JSON.parse(raw);
    return saved?.date === dayKey && saved.counts ? saved.counts : {};
  } catch {
    return {};
  }
}

function completedAdhkar(values: Record<string, number>): number {
  return Object.entries(ADHKAR_TARGETS).filter(([id, target]) => (values[id] || 0) >= target).length;
}

function adhkarDoneFor(morningRaw: string | null, eveningRaw: string | null, dayKey: string): number {
  return Math.max(
    completedAdhkar(adhkarCountsFor(morningRaw, dayKey)),
    completedAdhkar(adhkarCountsFor(eveningRaw, dayKey)),
  );
}

export default function JourneyPage() {
  const todayKey = useClientValue(localDayKey, "");
  const dateLabel = useClientValue(longTodayLabel, "");
  const currentDate = useMemo(() => (todayKey ? new Date(`${todayKey}T12:00:00`) : null), [todayKey]);

  const lastReadRaw = useStoredRaw(LAST_READ_KEY);
  const bookmarkRaw = useStoredRaw(BOOKMARK_KEY);
  const readingLogRaw = useStoredRaw(READING_LOG_KEY);
  const memorizationRaw = useStoredRaw(MEMORIZATION_KEY);
  const reviewScheduleRaw = useStoredRaw(REVIEW_SCHEDULE_KEY);
  const adhkarHistoryRaw = useStoredRaw(ADHKAR_HISTORY_KEY);
  const reviewHistoryRaw = useStoredRaw(REVIEW_HISTORY_KEY);
  const reviewDetailsRaw = useStoredRaw(REVIEW_DETAILS_KEY);
  const morningAdhkarRaw = useStoredRaw(ADHKAR_MORNING_KEY);
  const eveningAdhkarRaw = useStoredRaw(ADHKAR_EVENING_KEY);
  const [goalsRecord, setGoalsRecord] = useStoredState(GOALS_KEY, parseGoalsRecord, serializeJson);
  const [history, setHistory] = useStoredState(HISTORY_KEY, parseHistory, serializeJson);
  const [recoveryRecord, setRecoveryRecord] = useStoredState(RECOVERY_KEY, parseRecoveryRecord, serializeJson);
  const [selectedActivityDate, setSelectedActivityDate] = useState("");

  const lastRead = useMemo(() => parsePosition(lastReadRaw), [lastReadRaw]);
  const bookmark = useMemo(() => parsePosition(bookmarkRaw), [bookmarkRaw]);
  const readingDetailHistory = useMemo(() => deriveDayKeyDetails(readingLogRaw), [readingLogRaw]);
  const readingHistory = useMemo<ReadingHistory>(
    () => Object.fromEntries(Object.entries(readingDetailHistory).map(([date, keys]) => [date, keys.length])),
    [readingDetailHistory],
  );
  const adhkarHistory = useMemo(() => plainObject<AdhkarHistory>(adhkarHistoryRaw), [adhkarHistoryRaw]);
  const reviewHistory = useMemo(() => deriveReviewHistory(reviewHistoryRaw), [reviewHistoryRaw]);
  const reviewDetailHistory = useMemo<ReviewDetailHistory>(() => deriveDayKeyDetails(reviewDetailsRaw), [reviewDetailsRaw]);
  const quranStats = useMemo(
    () => deriveQuranStats(readingLogRaw, memorizationRaw, reviewScheduleRaw, todayKey),
    [readingLogRaw, memorizationRaw, reviewScheduleRaw, todayKey],
  );
  const adhkarDone = useMemo(
    () => adhkarDoneFor(morningAdhkarRaw, eveningAdhkarRaw, todayKey),
    [morningAdhkarRaw, eveningAdhkarRaw, todayKey],
  );
  const goals = useMemo(() => goalsForDay(goalsRecord, todayKey), [goalsRecord, todayKey]);
  const recovery = useMemo(() => recoveryForDay(recoveryRecord, todayKey), [recoveryRecord, todayKey]);

  // فتح الصفحة يسجّل يوم اليوم في السجل (كما كان قبل هذا الإصلاح)، دون تعديل حالة React داخل المؤثر.
  useEffect(() => {
    if (!todayKey) return;
    const savedGoals = goalsForDay(parseGoalsRecord(readStoredRaw(GOALS_KEY)), todayKey);
    writeStoredRaw(GOALS_KEY, serializeJson({ date: todayKey, goals: savedGoals }));
    writeStoredRaw(HISTORY_KEY, serializeJson(upsertDay(parseHistory(readStoredRaw(HISTORY_KEY)), todayKey, savedGoals)));
  }, [todayKey]);


  const lastSevenDays = useMemo(() => {
    if (!currentDate) return [];
    const records = new Map(history.map((item) => [item.date, item]));
    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date(currentDate);
      day.setDate(day.getDate() - (6 - index));
      const key = day.toLocaleDateString("en-CA");
      const record = records.get(key);
      const count = record ? goalItems.filter((goal) => record.goals[goal.key]).length : 0;
      return { key, label: new Intl.DateTimeFormat("ar", { weekday: "short" }).format(day), count, recorded: Boolean(record) };
    });
  }, [history, currentDate]);
  const monthlyActivity = useMemo(() => {
    if (!currentDate) return [];
    const records = new Map(history.map((item) => [item.date, item]));
    return Array.from({ length: 30 }, (_, index) => {
      const day = new Date(currentDate);
      day.setDate(day.getDate() - (29 - index));
      const key = day.toLocaleDateString("en-CA");
      const record = records.get(key);
      const readCount = readingHistory[key] || 0;
      const completedGoalItems = record ? goalItems.filter((goal) => record.goals[goal.key]) : [];
      const goalCount = completedGoalItems.length;
      const adhkarMorning = Boolean(adhkarHistory[key]?.morning);
      const adhkarEvening = Boolean(adhkarHistory[key]?.evening);
      const adhkar = adhkarMorning || adhkarEvening;
      const adhkarPeriods = Number(adhkarMorning) + Number(adhkarEvening);
      const readKeys = readingDetailHistory[key] || [];
      const reviews = reviewHistory[key] || 0;
      const reviewKeys = reviewDetailHistory[key] || [];
      const recorded = Boolean(record) || readCount > 0 || adhkar || reviews > 0;
      return {
        key, day: day.getDate(), month: day.getMonth(), readCount, readKeys,
        goalCount, goalTitles: completedGoalItems.map((goal) => goal.title),
        adhkar, adhkarMorning, adhkarEvening, adhkarPeriods, reviews, reviewKeys, recorded,
      };
    });
  }, [history, readingHistory, readingDetailHistory, adhkarHistory, reviewHistory, reviewDetailHistory, currentDate]);
  const selectedActivity = monthlyActivity.find((day) => day.key === selectedActivityDate) || null;
  const selectedActivityLabel = selectedActivity
    ? new Intl.DateTimeFormat("ar", { weekday: "long", day: "numeric", month: "long" }).format(new Date(`${selectedActivity.key}T12:00:00`))
    : "";
  const activeDays = lastSevenDays.filter((day) => day.recorded && day.count > 0).length;
  const trackedDays = lastSevenDays.filter((day) => day.recorded).length;
  const weeklyCompleted = lastSevenDays.reduce((sum, day) => sum + day.count, 0);
  const previousDay = currentDate ? new Date(currentDate) : null;
  previousDay?.setDate(previousDay.getDate() - 1);
  const previousKey = previousDay?.toLocaleDateString("en-CA") || "";
  const previousRecord = history.find((item) => item.date === previousKey);
  const missedYesterday = previousRecord
    ? goalItems.filter((item) => !previousRecord.goals[item.key])
    : [];

  const completedGoals = useMemo(() => goalItems.filter((item) => goals[item.key]).length, [goals]);
  const percentage = Math.round((completedGoals / goalItems.length) * 100);

  function toggleGoal(key: keyof GoalState) {
    if (!todayKey) return;
    const nextGoals = { ...goals, [key]: !goals[key] };
    setGoalsRecord({ date: todayKey, goals: nextGoals });
    setHistory((current) => upsertDay(current, todayKey, nextGoals));
  }

  function setRecoveryItem(key: string, checked: boolean) {
    if (!todayKey) return;
    setRecoveryRecord({ date: todayKey, items: { ...recovery, [key]: checked } });
  }

  const positionText = (position: ReadingPosition | null) =>
    position ? `${surahNames[position.surah - 1]} · الآية ${position.ayah}` : "لم يُسجّل موضع بعد";

  return (
    <main dir="rtl" className="mx-auto min-h-screen w-full max-w-3xl px-4 py-8 text-[#1d3027]">
      <Link href="/" className="text-sm font-semibold text-[#68786d] hover:text-[#174c38]">← العودة إلى الرئيسية</Link>
      <header className="mb-7 mt-8">
        <p className="mb-2 text-sm font-medium text-[#8b9b70]">سَكِينَة · خطوات صغيرة وأثر مستمر</p>
        <h1 className="text-3xl font-bold">رحلتي</h1>
        <p className="mt-2 text-sm text-[#68786d]">{dateLabel}</p>
        <p className="mt-3 text-sm leading-7 text-[#68786d]">مساحتك لمتابعة وردك وأهدافك. التقدم محفوظ محلياً على هذا الجهاز.</p>
      </header>

      <section className="rounded-3xl bg-[#174c38] p-5 text-white shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm text-[#e9d49a]">إنجاز أهداف اليوم</p>
            <p className="mt-2 text-3xl font-bold tabular-nums">{percentage}%</p>
            <p className="mt-1 text-xs text-[#e7efe7]">{completedGoals} من {goalItems.length} أهداف مكتملة</p>
          </div>
          <div className="flex h-20 w-20 items-center justify-center rounded-full border-[6px] border-[#d9c58f] text-2xl font-bold tabular-nums text-[#f0dfae]">{completedGoals}/{goalItems.length}</div>
        </div>
        <div className="mt-5 h-2 overflow-hidden rounded-full bg-[#ffffff30]">
          <div className="h-full rounded-full bg-[#e9d49a] transition-all" style={{ width: `${percentage}%` }} />
        </div>
      </section>

      <section className="mt-5 rounded-2xl border border-[#e1e7dd] bg-white p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-bold text-[#174c38]">إيقاع الأسبوع</h2>
            <p className="mt-1 text-xs text-[#68786d]">متابعة مرنة لآخر سبعة أيام، دون اعتبار اليوم غير المسجّل إخفاقاً.</p>
          </div>
          <div className="text-left">
            <p className="text-2xl font-bold tabular-nums text-[#174c38]">{activeDays}/7</p>
            <p className="text-[11px] text-[#68786d]">أيام نشطة</p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-7 gap-2">
          {lastSevenDays.map((day) => (
            <div key={day.key} className="text-center">
              <div className={`mx-auto flex h-11 w-full items-center justify-center rounded-xl text-xs font-bold tabular-nums ${day.recorded && day.count > 0 ? "bg-[#174c38] text-white" : day.recorded ? "bg-[#f3f5ef] text-[#68786d]" : "border border-dashed border-[#e1e7dd] text-[#b2bcb1]"}`}>
                {day.recorded ? day.count : "—"}
              </div>
              <p className="mt-2 text-[10px] text-[#68786d]">{day.label}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs leading-6 text-[#68786d]">أنجزت {weeklyCompleted} من {trackedDays * goalItems.length} علامات أهداف في الأيام المسجّلة. {trackedDays === 0 ? "ابدأ بتسجيل أهدافك لتظهر بيانات الأسبوع." : "الأيام التي لم تُفتح فيها صفحة رحلتي تظهر كغير مسجّلة، لا كأيام فشل."}</p>
      </section>

      <section className="mt-5 rounded-2xl border border-[#e1e7dd] bg-white p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-bold text-[#174c38]">سجل الثلاثين يوماً</h2>
            <p className="mt-1 text-xs text-[#68786d]">ملخص الأيام التي سُجّل فيها نشاط، دون افتراض شيء عن الأيام الأخرى.</p>
          </div>
          <p className="text-xs text-[#68786d]"><span className="font-bold text-[#174c38]">{monthlyActivity.filter((day) => day.recorded).length}</span> يوم مسجّل</p>
        </div>
        <div className="mt-5 grid grid-cols-10 gap-x-2 gap-y-3">
          {monthlyActivity.map((day) => (
            <button
              key={day.key}
              type="button"
              onClick={() => setSelectedActivityDate(day.key)}
              aria-label={`تفاصيل نشاط ${day.key}`}
              aria-pressed={selectedActivityDate === day.key}
              title={`${day.key}: ${day.goalCount} أهداف، ${day.readCount} آيات، ${day.adhkarPeriods} فترات أذكار، ${day.reviews} مراجعات`}
              className={`rounded-lg p-0.5 text-center outline-none transition focus-visible:ring-2 focus-visible:ring-[#174c38] ${selectedActivityDate === day.key ? "bg-[#e9eee5] ring-1 ring-[#174c38]" : "hover:bg-[#f4f6f1]"}`}
            >
              <div className={`mx-auto flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-lg ${day.recorded ? "bg-[#f7f8f4]" : "border border-dashed border-[#e1e7dd]"}`}>
                <div className="flex items-center justify-center gap-1">
                  <span aria-label="أهداف" className={`h-1.5 w-1.5 rounded-full ${day.goalCount > 0 ? "bg-[#174c38]" : "bg-[#e1e7dd]"}`} />
                  <span aria-label="قراءة" className={`h-1.5 w-1.5 rounded-full ${day.readCount > 0 ? "bg-[#b18a3d]" : "bg-[#e1e7dd]"}`} />
                </div>
                <div className="flex items-center justify-center gap-1">
                  <span aria-label="أذكار" className={`h-1.5 w-1.5 rounded-full ${day.adhkarPeriods > 0 ? "bg-[#6486a5]" : "bg-[#e1e7dd]"}`} />
                  <span aria-label="مراجعة" className={`h-1.5 w-1.5 rounded-full ${day.reviews > 0 ? "bg-[#9b75a8]" : "bg-[#e1e7dd]"}`} />
                </div>
              </div>
              <p className="mt-1 text-[9px] text-[#9aa69b]">{day.day}</p>
            </button>
          ))}
        </div>
        {selectedActivity && (
          <div className="mt-4 rounded-xl border border-[#e1e7dd] bg-[#fafbf8] p-4" aria-live="polite">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-[#174c38]">{selectedActivityLabel}</h3>
              <button type="button" onClick={() => setSelectedActivityDate("")} className="text-xs text-[#68786d] underline">إغلاق</button>
            </div>
            {selectedActivity.recorded ? (
              <>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div><p className="text-lg font-bold tabular-nums text-[#174c38]">{selectedActivity.goalCount}</p><p className="text-[11px] text-[#68786d]">أهداف مكتملة</p></div>
                  <div><p className="text-lg font-bold tabular-nums text-[#b18a3d]">{selectedActivity.readCount}</p><p className="text-[11px] text-[#68786d]">آيات قراءة مسجلة</p></div>
                  <div><p className="text-lg font-bold tabular-nums text-[#6486a5]">{selectedActivity.adhkarPeriods}</p><p className="text-[11px] text-[#68786d]">فترات أذكار مكتملة</p></div>
                  <div><p className="text-lg font-bold tabular-nums text-[#9b75a8]">{selectedActivity.reviews}</p><p className="text-[11px] text-[#68786d]">مراجعات مسجلة</p></div>
                </div>
                {selectedActivity.goalTitles.length > 0 && (
                  <div className="mt-4 border-t border-[#e8ede5] pt-3">
                    <h4 className="text-xs font-bold text-[#174c38]">الأهداف التي أُنجزت</h4>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {selectedActivity.goalTitles.map((goal) => <li key={goal} className="rounded-full bg-[#edf4eb] px-3 py-1 text-[11px] text-[#45664b]">{goal}</li>)}
                    </ul>
                  </div>
                )}
                {selectedActivity.readKeys.length > 0 && (
                  <div className="mt-4 border-t border-[#e8ede5] pt-3">
                    <h4 className="text-xs font-bold text-[#80632d]">مواضع القراءة المسجلة</h4>
                    <div className="mt-2 space-y-1">
                      {Object.entries(selectedActivity.readKeys.reduce<Record<number, number[]>>((groups, value) => {
                        const [surah, ayah] = value.split(":").map(Number);
                        if (surah >= 1 && surah <= 114 && ayah >= 1 && ayah <= 286) {
                          groups[surah] = [...(groups[surah] || []), ayah];
                        }
                        return groups;
                      }, {})).sort(([a], [b]) => Number(a) - Number(b)).map(([surah, ayahs]) => (
                        <p key={surah} className="text-xs text-[#68786d]">{surahNames[Number(surah) - 1]}: الآيات {ayahs.sort((a, b) => a - b).join("، ")}</p>
                      ))}
                    </div>
                  </div>
                )}
                {(selectedActivity.adhkarMorning || selectedActivity.adhkarEvening) && (
                  <div className="mt-4 border-t border-[#e8ede5] pt-3">
                    <h4 className="text-xs font-bold text-[#6486a5]">الأذكار المكتملة</h4>
                    <p className="mt-2 text-xs text-[#68786d]">{[selectedActivity.adhkarMorning ? "ورد الصباح" : "", selectedActivity.adhkarEvening ? "ورد المساء" : ""].filter(Boolean).join(" و ")}</p>
                  </div>
                )}
                {selectedActivity.reviews > 0 && (
                  <div className="mt-4 border-t border-[#e8ede5] pt-3">
                    <h4 className="text-xs font-bold text-[#9b75a8]">مراجعات الحفظ المسجلة</h4>
                    <p className="mt-2 text-xs text-[#68786d]">إجمالي المراجعات: {selectedActivity.reviews}</p>
                    {selectedActivity.reviewKeys.length > 0 ? (
                      <div className="mt-2 space-y-1">
                        {Object.entries(selectedActivity.reviewKeys.reduce<Record<number, number[]>>((groups, value) => {
                          const [surah, ayah] = value.split(":").map(Number);
                          if (surah >= 1 && surah <= 114 && ayah >= 1 && ayah <= 286) {
                            groups[surah] = [...(groups[surah] || []), ayah];
                          }
                          return groups;
                        }, {})).sort(([a], [b]) => Number(a) - Number(b)).map(([surah, ayahs]) => (
                          <p key={surah} className="text-xs text-[#68786d]">{surahNames[Number(surah) - 1]}: الآيات {ayahs.sort((a, b) => a - b).join("، ")}</p>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2 text-[11px] leading-5 text-[#68786d]">لا تتوفر تفاصيل الآيات للمراجعات القديمة. سيُسجّل التطبيق تفاصيل المراجعات الجديدة من الآن.</p>
                    )}
                  </div>
                )}
              </>
            ) : (
              <p className="mt-2 text-xs leading-6 text-[#68786d]">لا توجد أنشطة مسجلة لهذا اليوم في السجلات المتاحة. هذا لا يعني أن اليوم كان بلا عبادة أو إنجاز.</p>
            )}
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-[10px] text-[#68786d]">
          <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#174c38]" />الأهداف</span>
          <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#b18a3d]" />قراءة القرآن</span>
          <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#6486a5]" />الأذكار</span>
          <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#9b75a8]" />مراجعة الحفظ</span>
          <span>النقطة الملوّنة تعني وجود نشاط من هذا النوع</span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#edf0e9] pt-4">
          <div>
            <p className="text-xl font-bold tabular-nums text-[#174c38]">{monthlyActivity.reduce((sum, day) => sum + day.readCount, 0)}</p>
            <p className="text-[11px] text-[#68786d]">آيات موثّقة القراءة خلال 30 يوماً</p>
          </div>
          <div>
            <p className="text-xl font-bold tabular-nums text-[#174c38]">{monthlyActivity.reduce((sum, day) => sum + day.goalCount, 0)}</p>
            <p className="text-[11px] text-[#68786d]">أهداف مكتملة في السجل خلال 30 يوماً</p>
          </div>
          <div>
            <p className="text-xl font-bold tabular-nums text-[#174c38]">{monthlyActivity.reduce((sum, day) => sum + day.adhkarPeriods, 0)}</p>
            <p className="text-[11px] text-[#68786d]">فترات أذكار مكتملة (صباح/مساء)</p>
          </div>
          <div>
            <p className="text-xl font-bold tabular-nums text-[#174c38]">{monthlyActivity.reduce((sum, day) => sum + day.reviews, 0)}</p>
            <p className="text-[11px] text-[#68786d]">مراجعات حفظ مسجلة خلال 30 يوماً</p>
          </div>
        </div>
      </section>

      <section className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link href="/quran" className="rounded-2xl border border-[#e1e7dd] bg-white p-4 transition hover:border-[#b9cbb7]">
          <p className="text-xs text-[#68786d]">آخر موضع قراءة</p>
          <p className="mt-2 font-bold text-[#174c38]">{positionText(lastRead)}</p>
          <p className="mt-2 text-xs text-[#9a762f]">افتح المصحف ←</p>
        </Link>
        <Link href="/quran" className="rounded-2xl border border-[#e1e7dd] bg-white p-4 transition hover:border-[#b9cbb7]">
          <p className="text-xs text-[#68786d]">علامتك المرجعية</p>
          <p className="mt-2 font-bold text-[#174c38]">{positionText(bookmark)}</p>
          <p className="mt-2 text-xs text-[#9a762f]">العودة إلى العلامة ←</p>
        </Link>
        <Link href="/worship" className="rounded-2xl border border-[#e1e7dd] bg-white p-4 transition hover:border-[#b9cbb7]">
          <p className="text-xs text-[#68786d]">الأذكار المكتملة في آخر ورد</p>
          <p className="mt-2 font-bold text-[#174c38]">{adhkarDone} من 7</p>
          <p className="mt-2 text-xs text-[#9a762f]">افتح الأذكار ←</p>
        </Link>
        <Link href="/knowledge" className="rounded-2xl border border-[#e1e7dd] bg-white p-4 transition hover:border-[#b9cbb7]">
          <p className="text-xs text-[#68786d]">مساحة التعلّم</p>
          <p className="mt-2 font-bold text-[#174c38]">موضوعات شرعية موثقة</p>
          <p className="mt-2 text-xs text-[#9a762f]">تابع التعلّم ←</p>
        </Link>
      </section>

      <section className="mt-6 rounded-2xl border border-[#e1e7dd] bg-white p-5">
        <div className="mb-4">
          <h2 className="font-bold text-[#174c38]">مؤشرات القرآن</h2>
          <p className="mt-1 text-xs leading-6 text-[#68786d]">نفصل القراءة التي سجّلتها عن الحفظ والمراجعة، حتى لا تختلط أنواع التقدم.</p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-[#f2f6ef] p-3 text-center">
            <p className="text-2xl font-bold tabular-nums text-[#174c38]">{quranStats.readToday}</p>
            <p className="mt-1 text-[11px] text-[#68786d]">آيات قرأتها اليوم</p>
          </div>
          <div className="rounded-xl bg-[#f7f5ed] p-3 text-center">
            <p className="text-2xl font-bold tabular-nums text-[#80632d]">{quranStats.memorized}</p>
            <p className="mt-1 text-[11px] text-[#68786d]">آيات محفوظة</p>
          </div>
          <div className="rounded-xl bg-[#f3f4f7] p-3 text-center">
            <p className="text-2xl font-bold tabular-nums text-[#59677b]">{quranStats.dueReviews}</p>
            <p className="mt-1 text-[11px] text-[#68786d]">مراجعات مستحقة</p>
          </div>
        </div>
        <p className="mt-3 text-[11px] leading-5 text-[#68786d]">القراءة تُحتسب عند الضغط على «سجّلت قراءة الآية» داخل المصحف. الحفظ والمراجعة يعكسان العلامات المسجلة على هذا الجهاز.</p>
        <Link href="/quran/review" className="mt-3 inline-flex text-xs font-bold text-[#9a762f]">الانتقال إلى مراجعة القرآن ←</Link>
      </section>

      <section className="mt-7">
        <div className="mb-3">
          <h2 className="text-lg font-bold">أهداف اليوم</h2>
          <p className="mt-1 text-xs text-[#68786d]">اختر ما أنجزته، ويمكنك تعديل العلامات في أي وقت.</p>
        </div>
        <div className="space-y-3">
          {goalItems.map((item) => (
            <div key={item.key} className={`flex items-center gap-3 rounded-2xl border p-4 transition ${goals[item.key] ? "border-[#cbdcc9] bg-[#f3f7f0]" : "border-[#e1e7dd] bg-white"}`}>
              <button type="button" role="checkbox" aria-checked={goals[item.key]} onClick={() => toggleGoal(item.key)} className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-sm font-bold ${goals[item.key] ? "border-[#174c38] bg-[#174c38] text-white" : "border-[#cbd7c9] bg-white text-transparent"}`}>✓</button>
              <Link href={item.href} className="min-w-0 flex-1">
                <p className={`text-sm font-bold ${goals[item.key] ? "text-[#55765b]" : "text-[#354b3d]"}`}>{item.title}</p>
                <p className="mt-1 text-xs text-[#68786d]">{item.description}</p>
              </Link>
              <span className="text-xs text-[#9a762f]">←</span>
            </div>
          ))}
        </div>
      </section>

      {missedYesterday.length > 0 && (
        <section className="mt-7 rounded-2xl border border-[#e9e2d1] bg-[#fbf8f0] p-5">
          <h2 className="font-bold text-[#725d32]">تعويض اختياري من الأمس</h2>
          <p className="mt-1 text-xs leading-6 text-[#8b7b58]">هذه أهداف لم تُعلّم كمكتملة أمس. أضف ما ترغب به إلى قائمة تعويضك اليوم؛ لا تنتقل تلقائياً ولا يوجد عقاب على تركها.</p>
          <div className="mt-3 space-y-2">
            {missedYesterday.map((item) => {
              const key = `${previousKey}:${item.key}`;
              return (
                <label key={key} className="flex cursor-pointer items-center gap-3 rounded-xl bg-white/80 p-3 text-sm text-[#5f583f]">
                  <input type="checkbox" checked={Boolean(recovery[key])} onChange={(event) => setRecoveryItem(key, event.target.checked)} className="h-4 w-4 accent-[#80632d]" />
                  <span className="flex-1">{item.title}</span>
                  <span className="text-[10px] text-[#9b8b65]">{recovery[key] ? "أُضيف للتعويض" : "إضافة"}</span>
                </label>
              );
            })}
          </div>
          <p className="mt-3 text-[11px] text-[#8b7b58]">هذه قائمة شخصية للتنظيم فقط، ولا تغيّر سجل إنجاز الأمس أو تقييم العبادة.</p>
        </section>
      )}

      <p className="mt-7 rounded-2xl bg-[#f0f3ec] p-4 text-xs leading-6 text-[#68786d]">هذه المتابعة شخصية ومحلية على جهازك. علامات الأهداف اختيارية ولا تعني حكماً على قبول العبادة؛ القبول إلى الله وحده.</p>
    </main>
  );
}
