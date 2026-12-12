// حسابات متابعة الحفظ والمراجعة. دوال نقية بلا اعتماد على المتصفح أو React،
// تُقرأ مدخلاتها من localStorage بعد التحقق من شكلها، فلا تنهار الصفحة على بيانات تالفة.

export type MemorizationStatus = "memorized" | "review";

export type ReviewItem = {
  dueDate: string;
  interval: number;
  reviewedAt: string | null;
  needsFixation?: boolean;
  mismatchCount?: number;
};

export type TestResult = {
  date: string;
  surah: number;
  ayah: number;
  rating: "mastered" | "retry";
};

export type SurahInfo = { number: number; name: string; numberOfAyahs: number };

const AYAH_KEY = /^\d+:\d+$/;
const TIMELINE_DAYS = 30;

export function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

// مفتاح التاريخ المحلي لليوم الذي يبعد offset أيام عن now (0 = اليوم).
export function dateKeyDaysAgo(offset: number, now: Date): string {
  const date = new Date(now);
  date.setDate(date.getDate() - offset);
  return localDateKey(date);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// يُبقي السجلات السليمة فقط، ويتجاهل أي عنصر تالف بدل أن ينهار عليه الحساب.
export function sanitizeTestHistory(raw: unknown): TestResult[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is TestResult =>
    isObject(item) &&
    typeof item.date === "string" &&
    Number.isInteger(item.surah) &&
    Number.isInteger(item.ayah) &&
    (item.rating === "mastered" || item.rating === "retry")
  );
}

// سجل التسميع مرتّب من الأحدث إلى الأقدم، فأول تقييم لكل آية هو الأحدث.
export function retryKeysFrom(history: TestResult[], memorization: Record<string, string>): string[] {
  const latest = new Map<string, TestResult["rating"]>();
  for (const item of history) {
    const key = `${item.surah}:${item.ayah}`;
    if (!latest.has(key)) latest.set(key, item.rating);
  }
  return [...latest.entries()]
    .filter(([key, rating]) => rating === "retry" && memorization[key] === "memorized")
    .map(([key]) => key);
}

export type FollowUpInput = {
  memorization: Record<string, MemorizationStatus>;
  schedule: Record<string, ReviewItem>;
  reviewHistory: Record<string, number>;
  reviewDetails: Record<string, string[]>;
  history: TestResult[];
  now: Date;
};

export type FollowUpStats = {
  // آيات محفوظة لها موعد مراجعة مسجّل (بغض النظر عن موعدها).
  scheduledKeys: string[];
  // آيات محفوظة راجعها المستخدم من صفحة المراجعة (ضمن سجل يحتفظ بـ90 يوماً).
  reviewedAyahCount: number;
  // آيات محفوظة تحتاج إلى تثبيت: مُعلَّمة من الاختبار، أو آخر تقييم لها «إعادة».
  fixationKeys: string[];
  active7: number;
  active30: number;
  adherence7: number;
  adherence30: number;
  timeline: Array<{ date: string; reviews: number; tests: number }>;
  timelineMax: number;
};

function countOf(value: unknown): number {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

export function computeFollowUp(input: FollowUpInput): FollowUpStats {
  const { memorization, schedule, reviewHistory, reviewDetails, history, now } = input;

  const scheduledKeys = Object.keys(schedule).filter((key) =>
    AYAH_KEY.test(key) &&
    memorization[key] === "memorized" &&
    typeof schedule[key] === "object" &&
    schedule[key] !== null
  );

  const reviewedKeys = new Set<string>();
  for (const list of Object.values(reviewDetails)) {
    if (!Array.isArray(list)) continue;
    for (const key of list) if (typeof key === "string") reviewedKeys.add(key);
  }
  const reviewedAyahCount = [...reviewedKeys].filter((key) => memorization[key] === "memorized").length;

  const fixationKeys = [
    ...new Set([
      ...scheduledKeys.filter((key) => schedule[key].needsFixation === true),
      ...retryKeysFrom(history, memorization),
    ]),
  ];

  const activeDays = (days: number) => {
    let active = 0;
    for (let offset = 0; offset < days; offset++) {
      if (countOf(reviewHistory[dateKeyDaysAgo(offset, now)]) > 0) active++;
    }
    return active;
  };
  const active7 = activeDays(7);
  const active30 = activeDays(30);

  const timeline = Array.from({ length: TIMELINE_DAYS }, (_, index) => {
    const date = dateKeyDaysAgo(TIMELINE_DAYS - 1 - index, now);
    return {
      date,
      reviews: countOf(reviewHistory[date]),
      tests: history.filter((item) => item.date === date).length,
    };
  });
  const timelineMax = Math.max(1, ...timeline.map((day) => Math.max(day.reviews, day.tests)));

  return {
    scheduledKeys,
    reviewedAyahCount,
    fixationKeys,
    active7,
    active30,
    adherence7: Math.round((active7 / 7) * 100),
    adherence30: Math.round((active30 / 30) * 100),
    timeline,
    timelineMax,
  };
}

export type ProgressLike = {
  surah: { number: number };
  memorized: number;
  percent: number;
};

// أكثر السور تقدماً: نسبة الإنجاز ثم عدد الآيات المحفوظة، مع استبعاد ما لا يحوي شيئاً.
export function topProgressSurahs<T extends ProgressLike>(rows: T[], limit: number): T[] {
  return rows
    .filter((row) => row.memorized > 0)
    .sort((a, b) => b.percent - a.percent || b.memorized - a.memorized)
    .slice(0, limit);
}
