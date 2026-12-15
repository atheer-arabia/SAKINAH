// يتحقق من الأساس الحالي دون حظر أقسام SAKINAH V2 التي ستُضاف على مراحل.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../", import.meta.url).pathname;

test("application metadata reflects the approved SAKINAH V2 direction", () => {
  const layout = readFileSync(join(root, "src/app/layout.tsx"), "utf8");
  assert.match(layout, /منظومة إسلامية يومية متكاملة/);
  assert.doesNotMatch(layout, /للأذكار والأدعية وتنظيم الصلاة فقط/);
});

test("deeds section is reachable from the More hub", () => {
  assert.equal(existsSync(join(root, "src/app/deeds/page.tsx")), true);
  const more = readFileSync(join(root, "src/app/more/page.tsx"), "utf8");
  assert.match(more, /href: "\/deeds"/);
});

test("deeds keeps the saved storage key and format", () => {
  const source = readFileSync(join(root, "src/app/deeds/page.tsx"), "utf8");
  assert.match(source, /const KEY = "sakina\.good-deeds\.daily\.v1";/);
});

test("good deeds and Journey read from the same unified worship record", () => {
  const deeds = readFileSync(join(root, "src/app/deeds/page.tsx"), "utf8");
  const journey = readFileSync(join(root, "src/app/journey/page.tsx"), "utf8");
  const store = readFileSync(join(root, "src/lib/worship-store.ts"), "utf8");
  assert.match(deeds, /setGoodDeed/);
  assert.match(deeds, /useWorshipRecord/);
  assert.match(journey, /summary\\.goodDeedsDone/);
  assert.match(store, /sakina\\.worship\\.record\\.v3/);
});

test("deeds parser does not read the clock during prerender", () => {
  const source = readFileSync(join(root, "src/app/deeds/page.tsx"), "utf8");
  const parser = source.match(/function parse\(raw: string \| null\): Saved \{[\s\S]*?\n\}/);
  assert.ok(parser, "deeds parser exists");
  assert.doesNotMatch(parser[0], /todayKey|new Date/);
  assert.match(source, /useClientValue\(todayKey, ""\)/);
});
