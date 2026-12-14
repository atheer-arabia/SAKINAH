"use client";

// الوصول إلى سجل العبادات الموحّد من الصفحات. كل تعديل يقرأ أحدث نص من التخزين أولاً،
// فلا تتعارض صفحتان مفتوحتان في تبويبين مختلفين بسبب نسخة قديمة في الذاكرة.
// المفاتيح القديمة تُقرأ للترحيل مرة واحدة فقط، ولا تُحذف ولا تُعدَّل.

import { useEffect, useMemo } from "react";
import { readStoredRaw, useStoredRaw, writeStoredRaw } from "./browser-state";
import { emptyRecord, migrateLegacy, parseRecord, serializeRecord, type WorshipRecord } from "./worship-record";

export const WORSHIP_RECORD_KEY = "sakina.worship.record.v2";
const MIGRATION_FLAG_KEY = "sakina.migrations.worship-record.v2";

const LEGACY_KEYS = {
  tracker: "sakina.worship.tracker.v1",
  completionHistory: "sakina.adhkar.completion-history.v1",
  journeyHistory: "sakina.journey.history.v1",
} as const;

// يرحّل البيانات القديمة إلى السجل الموحّد مرة واحدة. آمن للاستدعاء المتكرر.
export function ensureMigrated(): void {
  if (typeof window === "undefined") return;
  try {
    if (readStoredRaw(MIGRATION_FLAG_KEY) === "done") return;
    if (readStoredRaw(WORSHIP_RECORD_KEY) === null) {
      const migrated = migrateLegacy({
        tracker: readStoredRaw(LEGACY_KEYS.tracker),
        completionHistory: readStoredRaw(LEGACY_KEYS.completionHistory),
        journeyHistory: readStoredRaw(LEGACY_KEYS.journeyHistory),
      });
      // إذا رفض المتصفح الكتابة فلن تُعلَّم الهجرة كمكتملة، فتُعاد المحاولة في الزيارة التالية.
      if (!writeStoredRaw(WORSHIP_RECORD_KEY, serializeRecord(migrated))) return;
    }
    writeStoredRaw(MIGRATION_FLAG_KEY, "done");
  } catch {
    // تبقى البيانات القديمة كما هي، ويعمل التطبيق بسجل فارغ.
  }
}

// يعدّل السجل الموحّد بعد قراءة أحدث نسخة. يعيد false إذا رفض التخزين الكتابة.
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
