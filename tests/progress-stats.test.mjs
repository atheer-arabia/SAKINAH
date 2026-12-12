import { test } from "node:test";
import assert from "node:assert/strict";
import {
  computeFollowUp,
  dateKeyDaysAgo,
  localDateKey,
  retryKeysFrom,
  sanitizeTestHistory,
  topProgressSurahs,
} from "../src/lib/progress-stats.ts";

// تاريخ ثابت محلياً لجعل الاختبارات حتمية في أي منطقة زمنية.
const NOW = new Date(2026, 11, 12, 0, 5);
const ago = (days) => dateKeyDaysAgo(days, NOW);

function baseInput(overrides = {}) {
  return {
    memorization: {},
    schedule: {},
    reviewHistory: {},
    reviewDetails: {},
    history: [],
    now: NOW,
    ...overrides,
  };
}

test("empty storage yields zeros and a 30-day zero timeline", () => {
  const stats = computeFollowUp(baseInput());
  assert.deepEqual(stats.scheduledKeys, []);
  assert.equal(stats.reviewedAyahCount, 0);
  assert.deepEqual(stats.fixationKeys, []);
  assert.equal(stats.active7, 0);
  assert.equal(stats.active30, 0);
  assert.equal(stats.adherence7, 0);
  assert.equal(stats.adherence30, 0);
  assert.equal(stats.timeline.length, 30);
  assert.equal(stats.timelineMax, 1);
  assert.equal(stats.timeline[29].date, localDateKey(NOW));
});

test("scheduled counts only memorized ayahs with a real schedule object", () => {
  const stats = computeFollowUp(baseInput({
    memorization: { "1:1": "memorized", "1:2": "memorized", "2:1": "review", "1:3": "memorized" },
    schedule: {
      "1:1": { dueDate: ago(1), interval: 1, reviewedAt: null },
      "1:2": null,                                  // تالف: لا يُحسب
      "2:1": { dueDate: ago(1), interval: 1, reviewedAt: null }, // ليست محفوظة بعد
      "bad-key": { dueDate: ago(1), interval: 1, reviewedAt: null },
    },
  }));
  assert.deepEqual(stats.scheduledKeys, ["1:1"]);
});

test("reviewed count is distinct, limited to memorized, and tolerates malformed lists", () => {
  const stats = computeFollowUp(baseInput({
    memorization: { "1:1": "memorized", "1:2": "memorized" },
    reviewDetails: {
      [ago(0)]: ["1:1", "1:1", "1:2", 42, null],
      [ago(1)]: ["1:1", "9:9"],   // 9:9 غير محفوظة
      [ago(2)]: "not-an-array",
    },
  }));
  assert.equal(stats.reviewedAyahCount, 2);
});

test("fixation combines test-flagged ayahs with latest-retry ayahs, without duplicates", () => {
  const memorization = { "1:1": "memorized", "1:3": "memorized", "112:2": "memorized" };
  const stats = computeFollowUp(baseInput({
    memorization,
    schedule: { "1:1": { dueDate: ago(0), interval: 1, reviewedAt: null, needsFixation: true } },
    // السجل من الأحدث إلى الأقدم: آخر تقييم لـ112:2 هو «متقن».
    history: [
      { date: ago(0), surah: 1, ayah: 1, rating: "retry" },
      { date: ago(0), surah: 112, ayah: 2, rating: "mastered" },
      { date: ago(2), surah: 112, ayah: 2, rating: "retry" },
      { date: ago(3), surah: 1, ayah: 3, rating: "retry" },
    ],
  }));
  assert.deepEqual([...stats.fixationKeys].sort(), ["1:1", "1:3"]);
});

test("retry keys ignore ayahs that are not memorized", () => {
  const keys = retryKeysFrom(
    [{ date: ago(0), surah: 5, ayah: 5, rating: "retry" }],
    { "5:5": "review" },
  );
  assert.deepEqual(keys, []);
});

test("adherence counts only days with a positive recorded review, ignoring old and invalid counts", () => {
  const stats = computeFollowUp(baseInput({
    reviewHistory: {
      [ago(0)]: 2,
      [ago(1)]: 1,
      [ago(3)]: 4,
      [ago(5)]: "x",     // غير رقمي
      [ago(6)]: -3,      // غير منطقي
      [ago(40)]: 9,      // خارج النافذة
    },
  }));
  assert.equal(stats.active7, 3);
  assert.equal(stats.adherence7, Math.round((3 / 7) * 100));
  assert.equal(stats.active30, 3);
  assert.equal(stats.adherence30, 10);
});

test("timeline reflects today's reviews and tests, and drops tests older than 30 days", () => {
  const stats = computeFollowUp(baseInput({
    reviewHistory: { [ago(0)]: 2, [ago(4)]: 5 },
    history: [
      { date: ago(0), surah: 1, ayah: 1, rating: "mastered" },
      { date: ago(0), surah: 1, ayah: 2, rating: "retry" },
      { date: ago(45), surah: 1, ayah: 3, rating: "mastered" },
    ],
  }));
  const today = stats.timeline[29];
  assert.equal(today.reviews, 2);
  assert.equal(today.tests, 2);
  assert.equal(stats.timeline[25].reviews, 5);
  assert.equal(stats.timelineMax, 5);
  assert.equal(stats.timeline.reduce((sum, day) => sum + day.tests, 0), 2);
});

test("sanitizeTestHistory drops null and malformed entries instead of crashing", () => {
  const clean = sanitizeTestHistory([
    null,
    "text",
    42,
    { date: ago(0), surah: 1, ayah: 1, rating: "mastered" },
    { date: ago(0), surah: "1", ayah: 1, rating: "mastered" },   // سورة نصية
    { date: ago(0), surah: 1, ayah: 2, rating: "maybe" },        // تقييم مجهول
    { surah: 1, ayah: 3, rating: "retry" },                       // بلا تاريخ
  ]);
  assert.equal(clean.length, 1);
  assert.equal(clean[0].ayah, 1);
  assert.deepEqual(sanitizeTestHistory("not an array"), []);
  assert.deepEqual(sanitizeTestHistory(undefined), []);
});

test("sanitized history feeds the stats without throwing", () => {
  const history = sanitizeTestHistory([null, { date: ago(0), surah: 1, ayah: 1, rating: "retry" }]);
  const stats = computeFollowUp(baseInput({
    memorization: { "1:1": "memorized" },
    history,
  }));
  assert.deepEqual(stats.fixationKeys, ["1:1"]);
});

test("topProgressSurahs ranks by percent then count, skips empty surahs, respects limit", () => {
  const row = (number, memorized, total) => ({
    surah: { number },
    memorized,
    percent: Math.round((memorized / total) * 100),
  });
  const top = topProgressSurahs(
    [row(1, 0, 7), row(2, 3, 7), row(112, 4, 4), row(3, 2, 2), row(4, 1, 10)],
    3,
  );
  assert.deepEqual(top.map((r) => r.surah.number), [112, 3, 2]);
  assert.deepEqual(topProgressSurahs([row(1, 0, 7)], 3), []);
});

test("ayah keys with non-numeric shape are never counted as scheduled", () => {
  const stats = computeFollowUp(baseInput({
    memorization: { "x:y": "memorized" },
    schedule: { "x:y": { dueDate: ago(0), interval: 1, reviewedAt: null } },
  }));
  assert.deepEqual(stats.scheduledKeys, []);
});
