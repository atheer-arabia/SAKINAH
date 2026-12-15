// نظام الوضع الداكن: التفضيل المحفوظ، سكربت ما قبل الرسم، وتغطية ألوان الواجهة في CSS.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  DEFAULT_PREFERENCES,
  PREFERENCES_KEY,
  THEME_BOOT_SCRIPT,
  isDarkPreference,
  parsePreferences,
  serializePreferences,
} from "../src/lib/preferences.ts";

const root = new URL("../", import.meta.url).pathname;
const read = (rel) => readFileSync(join(root, rel), "utf8");

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

test("preference key stays the one existing users already have", () => {
  assert.equal(PREFERENCES_KEY, "sakina.preferences.v1");
});

test("missing or broken storage falls back to the light theme", () => {
  assert.deepEqual(parsePreferences(null), DEFAULT_PREFERENCES);
  assert.equal(isDarkPreference(null), false);
  assert.equal(isDarkPreference("{not json"), false);
  assert.equal(isDarkPreference("null"), false);
  assert.equal(isDarkPreference('{"dark":"yes"}'), false, "dark must be a boolean");
});

test("saved dark choice is read back and keeps the madhhab", () => {
  const raw = serializePreferences({ dark: true, madhhab: "hanafi" });
  assert.equal(isDarkPreference(raw), true);
  assert.deepEqual(parsePreferences(raw), { dark: true, madhhab: "hanafi" });
  assert.equal(parsePreferences('{"dark":true}').madhhab, "shafii", "missing madhhab gets its default");
});

// يُنفَّذ السكربت الفعلي الذي يُحقن في <head> مع localStorage وdocument وهميين.
function runBoot(raw, { throwOnRead = false } = {}) {
  const attrs = {};
  const fakeStorage = {
    getItem(key) {
      if (throwOnRead) throw new Error("blocked");
      return key === PREFERENCES_KEY ? raw : null;
    },
  };
  const fakeDocument = { documentElement: { setAttribute: (k, v) => { attrs[k] = v; } } };
  new Function("localStorage", "document", THEME_BOOT_SCRIPT)(fakeStorage, fakeDocument);
  return attrs["data-theme"];
}

test("boot script sets data-theme before paint from the saved choice", () => {
  assert.equal(runBoot(serializePreferences({ dark: true, madhhab: "shafii" })), "dark");
  assert.equal(runBoot(serializePreferences({ dark: false, madhhab: "shafii" })), "light");
  assert.equal(runBoot(null), "light");
  assert.equal(runBoot("{broken"), "light");
});

test("boot script never throws when storage is blocked", () => {
  assert.equal(runBoot(null, { throwOnRead: true }), "light");
});

// كل لون مستخدم في الواجهة يجب أن يكون له تحويل داكن، أو أن يكون مدرجاً هنا صراحةً كلون علامة يعمل على الخلفيتين.
const KEEP = new Set([
  "bg-[#174c38]", "bg-[#175c40]", "hover:bg-[#244a34]", "bg-[#6d936d]", "bg-[#8b6b2e]", "bg-[#e9d49a]",
  "bg-[#101b17]", "bg-[#ffffff30]", "border-[#ffffff18]", "text-white", "text-[#e9d49a]", "text-[#f0dfae]",
  "text-[#f5f0e5]", "text-[#e7efe7]", "text-[#e0eee5]", "text-[#b6c5b9]", "text-[#aab9ae]", "text-[#e7d9ad]",
  "text-[#aab5aa]", "text-amber-800", "text-[#9fdcbf]",
]);

test("every color utility used in the app has a dark-theme mapping", () => {
  const files = [...walk(join(root, "src/app")), ...walk(join(root, "src/components"))].filter((f) => /\.tsx$/.test(f));
  const tokenRe = /(?<![\w\-\[])((?:[a-z]+:)*)(bg|text|border)-(\[#[0-9a-fA-F]{3,8}\]|white|amber-\d+)(\/\d+)?(?![\w\-\]])/g;
  const used = new Set();
  for (const f of files) for (const m of readFileSync(f, "utf8").matchAll(tokenRe)) used.add(m[0]);
  const css = read("src/app/dark-theme.css");
  const missing = [...used].filter((t) => !KEEP.has(t) && !t.startsWith("file:") && !css.includes(`[class~="${t}"]`));
  assert.deepEqual(missing, [], "add a dark mapping in src/app/dark-theme.css for these tokens");
});

test("light palette is not forced across the whole app", () => {
  const css = read("src/app/globals.css");
  assert.doesNotMatch(css, /color-scheme/, "globals.css must not set color-scheme");
  const dark = read("src/app/dark-theme.css");
  assert.match(dark, /html\[data-theme="light"\] \{ color-scheme: light; \}/);
  assert.match(dark, /html\[data-theme="dark"\] \{ color-scheme: dark;/);
});

test("theme is applied app-wide from the root layout, not from the home page", () => {
  const layout = read("src/app/layout.tsx");
  assert.match(layout, /THEME_BOOT_SCRIPT/);
  assert.match(layout, /<ThemeSync \/>/);
  assert.match(layout, /import "\.\/dark-theme\.css";/);
  const home = read("src/app/page.tsx");
  assert.doesNotMatch(home, /data-theme/, "home must not own the theme attribute");
  for (const page of ["prayer", "worship", "tasbeeh", "journey", "backup"]) {
    assert.match(read(`src/app/${page}/page.tsx`), /<ThemeToggle \/>/, `${page} needs the theme toggle`);
  }
  assert.match(home, /<ThemeToggle \/>/);
});
