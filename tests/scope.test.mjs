// يتحقق من أن نطاق سكينة مقتصر على الأذكار والأدعية وتنظيم الصلاة:
// لا مسارات ولا روابط ولا نصوص للقرآن أو أعمال الخير في واجهة التطبيق.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = new URL("../", import.meta.url).pathname;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const appFiles = walk(join(root, "src/app")).filter((f) => /\.(tsx|ts|css)$/.test(f));

test("removed route folders do not exist", () => {
  assert.equal(existsSync(join(root, "src/app/quran")), false, "src/app/quran must be removed");
  assert.equal(existsSync(join(root, "src/app/deeds")), false, "src/app/deeds must be removed");
  assert.equal(existsSync(join(root, "src/app/knowledge")), false, "src/app/knowledge must be removed");
});

test("no link in the app points to a removed section", () => {
  for (const file of appFiles) {
    const source = readFileSync(file, "utf8");
    const hits = source.match(/["'`]\/(quran|deeds|knowledge)(["'`/?#])/g) || [];
    assert.deepEqual(hits, [], `${relative(root, file)} links to a removed section`);
  }
});

test("no Quran or good-deeds wording in app UI", () => {
  for (const file of appFiles) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /القرآن/, `${relative(root, file)} mentions القرآن`);
    assert.doesNotMatch(source, /أعمال الخير/, `${relative(root, file)} mentions أعمال الخير`);
  }
});

test("goal defaults for journey are not seeded with good deeds", () => {
  const source = readFileSync(join(root, "src/app/journey/page.tsx"), "utf8");
  assert.doesNotMatch(source, /goodDeed|good-deeds/);
});

test("dark theme is keyed on data-theme, not on Tailwind class substrings", () => {
  const css = readFileSync(join(root, "src/app/globals.css"), "utf8");
  assert.doesNotMatch(css, /bg-\[#101b17\]/, "globals.css still matches dark class substring");
  assert.match(css, /:root \{\s*color-scheme: light;/, "root must stay light for the original palette");
  const home = readFileSync(join(root, "src/app/page.tsx"), "utf8");
  assert.match(home, /data-theme=\{dark \? "dark" : "light"\}/, "home main must expose data-theme");
});
