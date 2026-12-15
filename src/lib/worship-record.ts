// سجل العبادات اليومي الموحّد. دوال نقية بلا اعتماد على المتصفح أو React،
// فتُختبر مباشرة بـ node --test. كل تعديل يُرجع سجلاً جديداً ولا يغيّر المدخلات.
//
// المصدر الوحيد لإنجاز الصلوات والأذكار والتسبيح في رحلتي.
// المفاتيح القديمة لا تُحذف ولا تُعدَّل؛ تُقرأ مرة واحدة عند الترحيل فقط.

export const WORSHIP_RECORD_VERSION = 3;

export const PRAYER_IDS = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const;
export type PrayerId = (typeof PRAYER_IDS)[number];

export const PRAYER_LABELS: Record<PrayerId, string> = {
  fajr: "الفجر",
  dhuhr: "الظهر",
  asr: "العصر",
  maghrib: "المغرب",
  isha: "العشاء",
};

export type AdhkarPeriod = "morning" | "evening";

// الهدف اليومي للتسبيح المعتمد في رحلتي. قيمة افتراضية قابلة للتغيير لاحقاً.
export const TASBEEH_DAILY_TARGET = 33;

export const GOOD_DEED_IDS = ["parents", "charity", "family", "kindness", "smile", "service"] as const;
export type GoodDeedId = (typeof GOOD_DEED_IDS)[number];

const MAX_PERSONAL_GOALS = 10;
const MAX_GOAL_TEXT_LENGTH = 60;
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

export type DayRecord = {
  prayers: Partial<Record<PrayerId, boolean>>;
  adhkar: Partial<Record<AdhkarPeriod, boolean>>;
  tasbeeh: number;
  personal: Record<string, boolean>;
  goodDeeds: Partial<Record<GoodDeedId, boolean>>;
};

export type PersonalGoal = { id: string; text: string };

export type WorshipRecord = {
  version: typeof WORSHIP_RECORD_VERSION;
  days: Record<string, DayRecord>;
  personalGoals: PersonalGoal[];
};

export const EMPTY_DAY: DayRecord = { prayers: {}, adhkar: {}, tasbeeh: 0, personal: {}, goodDeeds: {} };

export function emptyRecord(): WorshipRecord {
  return { version: WORSHIP_RECORD_VERSION, days: {}, personalGoals: [] };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDateKey(value: unknown): value is string {
  return typeof value === "string" && DATE_KEY.test(value);
}

function sanitizeDay(raw: unknown): DayRecord {
  if (!isPlainObject(raw)) return { ...EMPTY_DAY, prayers: {}, adhkar: {}, personal: {}, goodDeeds: {} };
  const prayers: Partial<Record<PrayerId, boolean>> = {};
  if (isPlainObject(raw.prayers)) {
    for (const id of PRAYER_IDS) if (raw.prayers[id] === true) prayers[id] = true;
  }
  const adhkar: Partial<Record<AdhkarPeriod, boolean>> = {};
  if (isPlainObject(raw.adhkar)) {
    if (raw.adhkar.morning === true) adhkar.morning = true;
    if (raw.adhkar.evening === true) adhkar.evening = true;
  }
  const tasbeeh = typeof raw.tasbeeh === "number" && Number.isSafeInteger(raw.tasbeeh) && raw.tasbeeh >= 0 ? raw.tasbeeh : 0;
  const personal: Record<string, boolean> = {};
  if (isPlainObject(raw.personal)) {
    for (const [id, value] of Object.entries(raw.personal)) if (value === true) personal[id] = true;
  }
  const goodDeeds: Partial<Record<GoodDeedId, boolean>> = {};
  if (isPlainObject(raw.goodDeeds)) {
    for (const id of GOOD_DEED_IDS) if (raw.goodDeeds[id] === true) goodDeeds[id] = true;
  }
  return { prayers, adhkar, tasbeeh, personal, goodDeeds };
}

function sanitizeGoals(raw: unknown): PersonalGoal[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const goals: PersonalGoal[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const id = typeof item.id === "string" && item.id.length > 0 && item.id.length <= 64 ? item.id : null;
    const text = typeof item.text === "string" ? item.text.trim().slice(0, MAX_GOAL_TEXT_LENGTH) : "";
    if (!id || !text || seen.has(id)) continue;
    seen.add(id);
    goals.push({ id, text });
    if (goals.length >= MAX_PERSONAL_GOALS) break;
  }
  return goals;
}

// يحوّل أي نص محفوظ إلى سجل صالح. أي بيانات تالفة تُتجاهل دون أن تنهار الصفحة.
export function parseRecord(raw: string | null): WorshipRecord {
  if (!raw) return emptyRecord();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed) || (parsed.version !== 2 && parsed.version !== WORSHIP_RECORD_VERSION)) return emptyRecord();
    const days: Record<string, DayRecord> = {};
    if (isPlainObject(parsed.days)) {
      for (const [date, value] of Object.entries(parsed.days)) {
        if (isDateKey(date)) days[date] = sanitizeDay(value);
      }
    }
    return { version: WORSHIP_RECORD_VERSION, days, personalGoals: sanitizeGoals(parsed.personalGoals) };
  } catch {
    return emptyRecord();
  }
}

export function serializeRecord(record: WorshipRecord): string {
  return JSON.stringify(record);
}

function dayOf(record: WorshipRecord, date: string): DayRecord {
  return record.days[date] ? record.days[date] : { ...EMPTY_DAY, prayers: {}, adhkar: {}, personal: {}, goodDeeds: {} };
}

function withDay(record: WorshipRecord, date: string, day: DayRecord): WorshipRecord {
  return { ...record, days: { ...record.days, [date]: day } };
}

export function setPrayer(record: WorshipRecord, date: string, prayer: PrayerId, done: boolean): WorshipRecord {
  const day = dayOf(record, date);
  const prayers = { ...day.prayers };
  if (done) prayers[prayer] = true;
  else delete prayers[prayer];
  return withDay(record, date, { ...day, prayers });
}

export function setAdhkar(record: WorshipRecord, date: string, period: AdhkarPeriod, done: boolean): WorshipRecord {
  const day = dayOf(record, date);
  const adhkar = { ...day.adhkar };
  if (done) adhkar[period] = true;
  else delete adhkar[period];
  return withDay(record, date, { ...day, adhkar });
}

// delta موجب للتسبيح، وسالب عند التراجع عن نقرة. لا ينزل العدد عن الصفر.
export function addTasbeeh(record: WorshipRecord, date: string, delta: number): WorshipRecord {
  if (!Number.isSafeInteger(delta)) return record;
  const day = dayOf(record, date);
  return withDay(record, date, { ...day, tasbeeh: Math.max(0, day.tasbeeh + delta) });
}

export function setGoodDeed(record: WorshipRecord, date: string, deedId: GoodDeedId, done: boolean): WorshipRecord {
  if (!GOOD_DEED_IDS.includes(deedId)) return record;
  const day = dayOf(record, date);
  const goodDeeds = { ...day.goodDeeds };
  if (done) goodDeeds[deedId] = true;
  else delete goodDeeds[deedId];
  return withDay(record, date, { ...day, goodDeeds });
}

export function setPersonalDone(record: WorshipRecord, date: string, goalId: string, done: boolean): WorshipRecord {
  const day = dayOf(record, date);
  const personal = { ...day.personal };
  if (done) personal[goalId] = true;
  else delete personal[goalId];
  return withDay(record, date, { ...day, personal });
}

export function addPersonalGoal(record: WorshipRecord, id: string, text: string): WorshipRecord {
  const clean = text.trim().slice(0, MAX_GOAL_TEXT_LENGTH);
  if (!clean || record.personalGoals.length >= MAX_PERSONAL_GOALS) return record;
  if (record.personalGoals.some((goal) => goal.id === id)) return record;
  return { ...record, personalGoals: [...record.personalGoals, { id, text: clean }] };
}

export function renamePersonalGoal(record: WorshipRecord, id: string, text: string): WorshipRecord {
  const clean = text.trim().slice(0, MAX_GOAL_TEXT_LENGTH);
  if (!clean) return record;
  return { ...record, personalGoals: record.personalGoals.map((goal) => (goal.id === id ? { ...goal, text: clean } : goal)) };
}

// يحذف الهدف من القائمة فقط. علامات الأيام السابقة تبقى كما هي حتى لا تُفقد بيانات تاريخية.
export function removePersonalGoal(record: WorshipRecord, id: string): WorshipRecord {
  return { ...record, personalGoals: record.personalGoals.filter((goal) => goal.id !== id) };
}

export type DaySummary = {
  date: string;
  prayersDone: number;
  prayersTotal: number;
  prayers: Record<PrayerId, boolean>;
  adhkarMorning: boolean;
  adhkarEvening: boolean;
  tasbeeh: number;
  tasbeehTarget: number;
  tasbeehDone: boolean;
  personal: { id: string; text: string; done: boolean }[];
  goodDeeds: Record<GoodDeedId, boolean>;
  goodDeedsDone: number;
  goodDeedsTotal: number;
  // عدد الأهداف الآلية المكتملة من أصل أربعة: الصلوات الخمس، أذكار الصباح، أذكار المساء، التسبيح.
  autoCompleted: number;
  autoTotal: number;
};

export function summarizeDay(record: WorshipRecord, date: string): DaySummary {
  const day = dayOf(record, date);
  const prayers = {} as Record<PrayerId, boolean>;
  for (const id of PRAYER_IDS) prayers[id] = day.prayers[id] === true;
  const prayersDone = PRAYER_IDS.filter((id) => prayers[id]).length;
  const adhkarMorning = day.adhkar.morning === true;
  const adhkarEvening = day.adhkar.evening === true;
  const tasbeehDone = day.tasbeeh >= TASBEEH_DAILY_TARGET;
  const goodDeeds = {} as Record<GoodDeedId, boolean>;
  for (const id of GOOD_DEED_IDS) goodDeeds[id] = day.goodDeeds[id] === true;
  const goodDeedsDone = GOOD_DEED_IDS.filter((id) => goodDeeds[id]).length;
  const allPrayers = prayersDone === PRAYER_IDS.length;
  const autoCompleted = [allPrayers, adhkarMorning, adhkarEvening, tasbeehDone].filter(Boolean).length;
  return {
    date,
    prayersDone,
    prayersTotal: PRAYER_IDS.length,
    prayers,
    adhkarMorning,
    adhkarEvening,
    tasbeeh: day.tasbeeh,
    tasbeehTarget: TASBEEH_DAILY_TARGET,
    tasbeehDone,
    personal: record.personalGoals.map((goal) => ({ id: goal.id, text: goal.text, done: day.personal[goal.id] === true })),
    goodDeeds,
    goodDeedsDone,
    goodDeedsTotal: GOOD_DEED_IDS.length,
    autoCompleted,
    autoTotal: 4,
  };
}

// ترحيل المفاتيح القديمة مرة واحدة. الصيغ المتوقعة:
// - sakina.worship.tracker.v1: { days: { "YYYY-MM-DD": { prayer, adhkar, tasbeeh, goodDeed } } }
// - sakina.adhkar.completion-history.v1: { "YYYY-MM-DD": { morning, evening } }
// - sakina.journey.history.v1: [{ date, goals: { adhkar, prayer, ... } }]
// الإنجاز القديم للصلاة كان علامة عامة، فيُعامل كأنه أُنجز للصلوات الخمس في ذلك اليوم.
// تُرحَّل قائمة أعمال الخير اليومية القديمة إلى سجل اليوم نفسه.
export type LegacySources = {
  tracker?: string | null;
  completionHistory?: string | null;
  journeyHistory?: string | null;
  goodDeeds?: string | null;
};

function parseJsonSafe(raw: string | null | undefined): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function mergeLegacyDay(record: WorshipRecord, date: string, legacy: { prayer?: unknown; adhkar?: unknown; tasbeeh?: unknown; morning?: unknown; evening?: unknown }): WorshipRecord {
  let next = record;
  if (legacy.prayer === true) {
    for (const id of PRAYER_IDS) next = setPrayer(next, date, id, true);
  }
  if (legacy.adhkar === true) {
    next = setAdhkar(next, date, "morning", true);
    next = setAdhkar(next, date, "evening", true);
  }
  if (legacy.morning === true) next = setAdhkar(next, date, "morning", true);
  if (legacy.evening === true) next = setAdhkar(next, date, "evening", true);
  if (legacy.tasbeeh === true) {
    const current = dayOf(next, date).tasbeeh;
    if (current < TASBEEH_DAILY_TARGET) next = addTasbeeh(next, date, TASBEEH_DAILY_TARGET - current);
  }
  return next;
}

export function migrateLegacy(sources: LegacySources, base: WorshipRecord = emptyRecord()): WorshipRecord {
  let record = { ...base, version: WORSHIP_RECORD_VERSION as typeof WORSHIP_RECORD_VERSION };

  const tracker = parseJsonSafe(sources.tracker);
  if (isPlainObject(tracker) && isPlainObject(tracker.days)) {
    for (const [date, value] of Object.entries(tracker.days)) {
      if (isDateKey(date) && isPlainObject(value)) record = mergeLegacyDay(record, date, value);
    }
  }

  const completion = parseJsonSafe(sources.completionHistory);
  if (isPlainObject(completion)) {
    for (const [date, value] of Object.entries(completion)) {
      if (isDateKey(date) && isPlainObject(value)) record = mergeLegacyDay(record, date, value);
    }
  }

  const history = parseJsonSafe(sources.journeyHistory);
  if (Array.isArray(history)) {
    for (const entry of history) {
      if (isPlainObject(entry) && isDateKey(entry.date) && isPlainObject(entry.goals)) {
        record = mergeLegacyDay(record, entry.date, entry.goals);
      }
    }
  }

  const oldDeeds = parseJsonSafe(sources.goodDeeds);
  if (isPlainObject(oldDeeds) && isDateKey(oldDeeds.date) && Array.isArray(oldDeeds.done)) {
    for (const id of oldDeeds.done) {
      if (typeof id === "string" && GOOD_DEED_IDS.includes(id as GoodDeedId)) {
        record = setGoodDeed(record, oldDeeds.date, id as GoodDeedId, true);
      }
    }
  }

  return record;
}
