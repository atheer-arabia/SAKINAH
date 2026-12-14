import { test } from "node:test";
import assert from "node:assert/strict";
import {
  TASBEEH_DAILY_TARGET,
  addPersonalGoal,
  addTasbeeh,
  emptyRecord,
  migrateLegacy,
  parseRecord,
  removePersonalGoal,
  renamePersonalGoal,
  serializeRecord,
  setAdhkar,
  setPersonalDone,
  setPrayer,
  summarizeDay,
} from "../src/lib/worship-record.ts";

const DAY = "2026-12-15";

test("الصلوات والأذكار تُسجَّل مرة واحدة وتنعكس في الملخص", () => {
  let record = emptyRecord();
  record = setPrayer(record, DAY, "fajr", true);
  record = setPrayer(record, DAY, "dhuhr", true);
  record = setAdhkar(record, DAY, "morning", true);
  const summary = summarizeDay(record, DAY);
  assert.equal(summary.prayersDone, 2);
  assert.equal(summary.prayers.fajr, true);
  assert.equal(summary.prayers.asr, false);
  assert.equal(summary.adhkarMorning, true);
  assert.equal(summary.adhkarEvening, false);
  assert.equal(summary.autoCompleted, 1);
});

test("إلغاء صلاة أو ذكر يزيله دون التأثير على الأيام الأخرى", () => {
  let record = setPrayer(emptyRecord(), DAY, "isha", true);
  record = setPrayer(record, "2026-12-14", "isha", true);
  record = setPrayer(record, DAY, "isha", false);
  assert.equal(summarizeDay(record, DAY).prayers.isha, false);
  assert.equal(summarizeDay(record, "2026-12-14").prayers.isha, true);
});

test("التسبيح يصل إلى الهدف اليومي ولا ينزل عن الصفر عند التراجع", () => {
  let record = emptyRecord();
  record = addTasbeeh(record, DAY, TASBEEH_DAILY_TARGET - 1);
  assert.equal(summarizeDay(record, DAY).tasbeehDone, false);
  record = addTasbeeh(record, DAY, 1);
  assert.equal(summarizeDay(record, DAY).tasbeehDone, true);
  record = addTasbeeh(record, DAY, -1000);
  assert.equal(summarizeDay(record, DAY).tasbeeh, 0);
});

test("التراجع عن نقرة يخصم من اليوم الذي سُجلت فيه", () => {
  let record = addTasbeeh(emptyRecord(), "2026-12-14", 5);
  record = addTasbeeh(record, DAY, 3);
  record = addTasbeeh(record, DAY, -1);
  assert.equal(summarizeDay(record, DAY).tasbeeh, 2);
  assert.equal(summarizeDay(record, "2026-12-14").tasbeeh, 5);
});

test("الأهداف الشخصية الاختيارية تُضاف وتُعدَّل وتُحذف دون مسح علامات الأيام", () => {
  let record = addPersonalGoal(emptyRecord(), "g1", "  قراءة دعاء الاستيقاظ  ");
  assert.equal(record.personalGoals[0].text, "قراءة دعاء الاستيقاظ");
  record = setPersonalDone(record, DAY, "g1", true);
  assert.equal(summarizeDay(record, DAY).personal[0].done, true);
  record = renamePersonalGoal(record, "g1", "دعاء الخروج");
  assert.equal(record.personalGoals[0].text, "دعاء الخروج");
  record = removePersonalGoal(record, "g1");
  assert.equal(record.personalGoals.length, 0);
  assert.equal(record.days[DAY].personal.g1, true);
});

test("الهدف الفارغ أو المكرر لا يُضاف", () => {
  let record = addPersonalGoal(emptyRecord(), "g1", "   ");
  assert.equal(record.personalGoals.length, 0);
  record = addPersonalGoal(record, "g1", "نص");
  record = addPersonalGoal(record, "g1", "نص آخر");
  assert.equal(record.personalGoals.length, 1);
});

test("التحليل يتجاهل البيانات التالفة ولا ينهار", () => {
  assert.deepEqual(parseRecord(null), emptyRecord());
  assert.deepEqual(parseRecord("{ليس JSON"), emptyRecord());
  assert.deepEqual(parseRecord(JSON.stringify({ version: 1, days: {} })), emptyRecord());
  const cleaned = parseRecord(JSON.stringify({
    version: 2,
    days: {
      [DAY]: { prayers: { fajr: true, bogus: true }, tasbeeh: -4, adhkar: { morning: "yes" } },
      "not-a-date": { prayers: { fajr: true } },
    },
    personalGoals: [{ id: "a", text: "x" }, { id: "a", text: "duplicate" }, { text: "no id" }],
  }));
  assert.deepEqual(Object.keys(cleaned.days), [DAY]);
  assert.deepEqual(cleaned.days[DAY].prayers, { fajr: true });
  assert.equal(cleaned.days[DAY].tasbeeh, 0);
  assert.deepEqual(cleaned.days[DAY].adhkar, {});
  assert.deepEqual(cleaned.personalGoals, [{ id: "a", text: "x" }]);
});

test("الكتابة ثم القراءة تحفظ السجل كما هو", () => {
  let record = setPrayer(emptyRecord(), DAY, "maghrib", true);
  record = addTasbeeh(record, DAY, 7);
  assert.deepEqual(parseRecord(serializeRecord(record)), record);
});

test("الترحيل من المفاتيح القديمة يجمع كل المصادر دون تكرار", () => {
  const record = migrateLegacy({
    tracker: JSON.stringify({ days: { [DAY]: { prayer: true, adhkar: true, tasbeeh: true, goodDeed: true } } }),
    completionHistory: JSON.stringify({ "2026-12-14": { morning: true } }),
    journeyHistory: JSON.stringify([{ date: "2026-12-13", goals: { adhkar: true, prayer: false } }]),
  });
  const today = summarizeDay(record, DAY);
  assert.equal(today.prayersDone, 5);
  assert.equal(today.adhkarMorning && today.adhkarEvening, true);
  assert.equal(today.tasbeehDone, true);
  assert.equal(today.autoCompleted, 4);
  const yesterday = summarizeDay(record, "2026-12-14");
  assert.equal(yesterday.adhkarMorning, true);
  assert.equal(yesterday.adhkarEvening, false);
  const earlier = summarizeDay(record, "2026-12-13");
  assert.equal(earlier.adhkarMorning, true);
  assert.equal(earlier.prayersDone, 0);
});

test("الترحيل لا يلمس شيئاً عند غياب المصادر أو تلفها", () => {
  assert.deepEqual(migrateLegacy({}), emptyRecord());
  assert.deepEqual(migrateLegacy({ tracker: "{bad", completionHistory: "[]", journeyHistory: "{}" }), emptyRecord());
});

test("الترحيل لا يُعدّل نصوص المصادر القديمة", () => {
  const tracker = JSON.stringify({ days: { [DAY]: { prayer: true } } });
  const before = tracker;
  migrateLegacy({ tracker });
  assert.equal(tracker, before);
});
