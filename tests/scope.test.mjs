// يحمي قرارات SAKINAH V2 ويختبر ربط الواجهات بالسجل اليومي الموحد.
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

test("good deeds and Journey read from the same unified worship record", () => {
  const deeds = readFileSync(join(root, "src/app/deeds/page.tsx"), "utf8");
  const journey = readFileSync(join(root, "src/app/journey/page.tsx"), "utf8");
  const store = readFileSync(join(root, "src/lib/worship-store.ts"), "utf8");
  assert.match(deeds, /setGoodDeed/);
  assert.match(deeds, /useWorshipRecord/);
  assert.match(journey, /summary\.goodDeedsDone/);
  assert.match(store, /sakina\.worship\.record\.v3/);
  assert.match(store, /sakina\.good-deeds\.daily\.v1/);
});

test("previous local deeds are migrated without deleting the legacy key", () => {
  const store = readFileSync(join(root, "src/lib/worship-store.ts"), "utf8");
  assert.match(store, /PREVIOUS_RECORD_KEY = "sakina\.worship\.record\.v2"/);
  assert.match(store, /goodDeeds: readStoredRaw\(LEGACY_KEYS\.goodDeeds\)/);
  assert.match(store, /sakina\.good-deeds\.daily\.v1/);
});

test("home is a data-backed daily dashboard and never invents prayer times", () => {
  const home = readFileSync(join(root, "src/app/page.tsx"), "utf8");
  assert.match(home, /useWorshipRecord/);
  assert.match(home, /summarizeDay\(record, today\)/);
  assert.match(home, /sakina\.prayer-times\.v1/);
  assert.match(home, /value\.date !== today/);
  assert.match(home, /مواقيت الصلاة غير متاحة/);
  assert.match(home, /summary\.goodDeedsDone/);
});
