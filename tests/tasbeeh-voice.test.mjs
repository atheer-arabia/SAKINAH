import { test } from "node:test";
import assert from "node:assert/strict";
import { countPhrase, normalizeArabic } from "../src/lib/tasbeeh-voice.ts";

const PHRASE = "أَسْتَغْفِرُ اللَّهَ";

test("التشكيل والهمزات لا تمنع التعرف على الذكر", () => {
  assert.equal(countPhrase("استغفر الله", PHRASE), 1);
  assert.equal(countPhrase("أستغفر الله", PHRASE), 1);
  assert.equal(countPhrase("إِسْتَغْفِرُ اللهَ", PHRASE), 1);
});

test("يعدّ كل تكرار مستقل في النص الواحد", () => {
  assert.equal(countPhrase("استغفر الله استغفر الله استغفر الله", PHRASE), 3);
});

test("لا يحسب الكلمة الواردة جزءاً من كلمة أخرى", () => {
  assert.equal(countPhrase("استغفرالله", PHRASE), 0);
  assert.equal(countPhrase("استغفر اللهم", PHRASE), 0);
});

test("يتجاهل النص غير المطابق والفارغ", () => {
  assert.equal(countPhrase("سبحان الله", PHRASE), 0);
  assert.equal(countPhrase("", PHRASE), 0);
  assert.equal(countPhrase("استغفر الله", ""), 0);
});

test("التطويل وعلامات الترقيم لا تؤثر في المطابقة", () => {
  assert.equal(normalizeArabic("اسـتغفر، الله."), "استغفر الله");
  assert.equal(countPhrase("استغفر، الله!", PHRASE), 1);
});
