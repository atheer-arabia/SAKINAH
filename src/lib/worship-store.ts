"use client";

// سجل يومي موحّد. تُقرأ أحدث نسخة قبل كل تعديل لتفادي تعارض التبويبات.
// ترحيل الإصدارات السابقة إضافي: لا تُحذف المفاتيح القديمة ولا تُعدّل.
import { useEffect, useMemo } from "react";
import { readStoredRaw, useStoredRaw, writeStoredRaw } from "./browser-state";
import { emptyRecord, migrateLegacy, parseRecord, serializeRecord, type WorshipRecord } from "./worship-record";

export const WORSHIP_RECORD_KEY = "sakina.worship.record.v3";
const PREVIOUS_RECORD_KEY = "sakina.worship.record.v2";
const MIGRATION_FLAG_KEY = "sakina.migrations.worship-record.v3";

const LEGACY_KEYS = {
  tracker: "sakina.worship.tracker.v1",
  completionHistory: "sakina.adhkar.completion-history.v1",
  journeyHistory: "sakina.journey.history.v1",
  goodDeeds: "sakina.good-deeds.daily.v1",
} as const;

// تُنشأ نسخة v3 مرة واحدة مع الحفاظ على سجل v2 ومفاتيح المستخدم القديمة كما هي.
export function ensureMigrated(): void {
  if (typeof window === "undefined") return;
  try {
    if (readStoredRaw(MIGRATION_FLAG_KEY) === "done") return;

    const currentRaw = readStoredRaw(WORSHIP_RECORD_KEY);
    const previousRaw = currentRaw === null ? readStoredRaw(PREVIOUS_RECORD_KEY) : null;
    const base = parseRecord(currentRaw ?? previousRaw);
    const migrated = migrateLegacy({
      tracker: readStoredRaw(LEGACY_KEYS.tracker),
      completionHistory: readStoredRaw(LEGACY_KEYS.completionHistory),
      journeyHistory: readStoredRaw(LEGACY_KEYS.journeyHistory),
      goodDeeds: readStoredRaw(LEGACY_KEYS.goodDeeds),
    }, base);

    // لا نضع علامة اكتمال الترحيل إذا رفض المتصفح حفظ السجل الجديد.
    if (!writeStoredRaw(WORSHIP_RECORD_KEY, serializeRecord(migrated))) return;
    writeStoredRaw(MIGRATION_FLAG_KEY, "done");
  } catch {
    // تبقى المصادر القديمة سليمة، وتُعاد محاولة الترحيل في الزيارة التالية.
  }
}

// يعدّل السجل بعد قراءة أحدث نسخة من التخزين؛ يعيد false إذا تعذرت الكتابة.
export function updateWorshipRecord(mutate: (record: WorshipRecord) => WorshipRecord): boolean {
  ensureMigrated();
  const current = parseRecord(readStoredRaw(WORSHIP_RECORD_KEY));
  return writeStoredRaw(WORSHIP_RECORD_KEY, serializeRecord(mutate(current)));
}

export function useWorshipRecord(): WorshipRecord {
  const raw = useStoredRaw(WORSHIP_RECORD_KEY);
  useEffect(() => {
    ensureMigrated();
  }, []);
  return useMemo(() => (raw === null ? emptyRecord() : parseRecord(raw)), [raw]);
}
