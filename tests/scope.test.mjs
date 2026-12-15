// يتحقق من نطاق سكينة الحالي: لا مسارات ولا روابط للقرآن أو المعرفة الشرعية العامة،
// وقسم أعمال الخير مُعاد ضمن «المزيد» بالمفتاح المحفوظ نفسه.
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
  assert.equal(existsSync(join(root, "src/app/quran")), false, "src/app/quran must stay removed");
  assert.equal(existsSync(join(root, "src/app/knowledge")), false, "src/app/knowledge must stay removed");
});

test("deeds section is restored and reachable from the More hub", () => {
  assert.equal(existsSync(join(root, "src/app/deeds/page.tsx")), true, "src/app/deeds/page.tsx");
  const more = readFileSync(join(root, "src/app/more/page.tsx"), "utf8");
  assert.match(more, /href: "\/deeds"/, "More hub links to /deeds");
});

test("no link in the app points to a removed section", () => {
  for (const file of appFiles) {
    const source = readFileSync(file, "utf8");
    const hits = source.match(/["'`]\/(quran|knowledge)(["'`/?#])/g) || [];
    assert.deepEqual(hits, [], `${relative(root, file)} links to a removed section`);
  }
});

test("no Quran wording in app UI", () => {
  for (const file of appFiles) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /القرآن/, `${relative(root, file)} mentions القرآن`);
  }
});

test("deeds keeps the saved storage key and format", () => {
  const source = readFileSync(join(root, "src/app/deeds/page.tsx"), "utf8");
  assert.match(source, /const KEY = "sakina\.good-deeds\.daily\.v1";/);
});

test("journey does not seed goals from good deeds", () => {
  const source = readFileSync(join(root, "src/app/journey/page.tsx"), "utf8");
  assert.doesNotMatch(source, /goodDeed/);
});

test("deeds parser does not read the clock during prerender", () => {
  const source = readFileSync(join(root, "src/app/deeds/page.tsx"), "utf8");
  const parser = source.match(/function parse\(raw: string \| null\): Saved \{[\s\S]*?\n\}/);
  assert.ok(parser, "deeds parser exists");
  assert.doesNotMatch(parser[0], /todayKey|new Date/, "parser must be deterministic during prerender");
  assert.match(source, /useClientValue\(todayKey, ""\)/, "the current date must be read through the client-only snapshot");
});
