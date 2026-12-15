// منطق عدّ الذكر بالصوت. دوال نقية بلا اعتماد على المتصفح، لاختبارها مباشرة.
// التعرف الصوتي نفسه يحدث في واجهة المتصفح (src/app/tasbeeh/page.tsx)، ولا تُحفظ أي تسجيلات.

// يوحّد النص العربي للمقارنة: يزيل التشكيل والتطويل والترقيم، ويوحّد صور الألف والهمزات.
export function normalizeArabic(text: string): string {
  return text
    .normalize("NFC")
    .replace(/[ً-ٰٟۖ-ۭ]/g, "")
    .replace(/ـ/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// يعدّ مرات ورود عبارة الذكر كاملةً داخل النص المُتعرَّف عليه.
// لا يحسب الكلمة إذا وردت جزءاً من كلمة أخرى.
export function countPhrase(transcript: string, phrase: string): number {
  const target = normalizeArabic(phrase);
  const source = normalizeArabic(transcript);
  if (!target || !source) return 0;
  const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`(?:^|\\s)${escaped}(?=\\s|$)`, "g");
  return (source.match(pattern) ?? []).length;
}
