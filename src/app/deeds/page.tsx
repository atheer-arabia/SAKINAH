"use client";

import Link from "next/link";
import { useClientValue } from "@/lib/browser-state";
import { ThemeToggle } from "@/components/theme";
import { updateWorshipRecord, useWorshipRecord } from "@/lib/worship-store";
import { setGoodDeed, summarizeDay } from "@/lib/worship-record";

const items = [
  { id: "parents", title: "برّ الوالدين", detail: "كلمة طيبة أو مساعدة أو سؤال واهتمام." },
  { id: "charity", title: "صدقة وإحسان", detail: "صدقة ولو قليلة، أو مساعدة محتاج." },
  { id: "family", title: "صلة الرحم", detail: "اتصال أو زيارة أو سؤال عن قريب." },
  { id: "kindness", title: "الإحسان إلى الناس", detail: "مساعدة شخص أو قضاء حاجة." },
  { id: "smile", title: "الكلمة الطيبة", detail: "ابتسامة أو كلمة ترفع معنويات أحد." },
  { id: "service", title: "خدمة ومبادرة", detail: "إزالة أذى أو عمل نافع في البيت أو المجتمع." },
] as const;

function todayKey() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function DeedsPage() {
  const record = useWorshipRecord();
  const today = useClientValue(todayKey, "");
  const summary = summarizeDay(record, today);
  const done = summary.goodDeedsDone;

  function toggle(id: (typeof items)[number]["id"], checked: boolean) {
    if (!today) return;
    updateWorshipRecord((current) => setGoodDeed(current, today, id, checked));
  }

  function clearToday() {
    if (!today) return;
    updateWorshipRecord((current) => items.reduce(
      (next, item) => setGoodDeed(next, today, item.id, false),
      current,
    ));
  }

  return (
    <main dir="rtl" className="mx-auto min-h-screen w-full max-w-2xl px-4 py-8 text-[#1d3027]">
      <div className="mb-3 flex items-center justify-between gap-3">
        <Link href="/more" className="text-sm font-semibold text-[#68786d]">← المزيد</Link>
        <ThemeToggle />
      </div>
      <header className="mb-7 mt-6">
        <p className="text-sm font-medium text-[#7c6433]">سَكِينَة · أبواب الخير</p>
        <h1 className="mt-2 text-3xl font-bold">أعمال الخير اليومية</h1>
        <p className="mt-2 text-sm leading-7 text-[#5d6b61]">
          اختر عملاً تنوي القيام به اليوم، وسجّل ما أنجزته. القائمة للتذكير وليست حصراً لأعمال البر.
        </p>
      </header>
      <section className="water-card rounded-3xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-bold text-[#174c38]">قائمة اليوم</h2>
          <span className="text-xs text-[#80632e]">{done} / {items.length} أُنجزت</span>
        </div>
        <div className="space-y-3">
          {items.map((item) => (
            <label key={item.id} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#e5eadf] bg-white/70 p-4">
              <input
                type="checkbox"
                checked={summary.goodDeeds[item.id]}
                onChange={(event) => toggle(item.id, event.target.checked)}
                aria-label={item.title}
                className="mt-1 h-5 w-5 accent-[#175c40]"
              />
              <span>
                <span className="block text-sm font-bold text-[#354b3d]">{item.title}</span>
                <span className="mt-1 block text-xs leading-6 text-[#5d6b61]">{item.detail}</span>
              </span>
            </label>
          ))}
        </div>
        <button
          type="button"
          onClick={clearToday}
          disabled={!today || done === 0}
          className="mt-5 rounded-full border border-[#8a9a8e] px-4 py-2 text-xs font-semibold text-[#4d6456] disabled:opacity-40"
        >
          مسح علامات اليوم
        </button>
      </section>
      <p className="mt-5 text-xs leading-6 text-[#5d6b61]">
        تُحفظ الأعمال مع سجل رحلتك على هذا الجهاز. سجّل ما تريد تذكّره فقط، ولا تجعلها مقياساً لقيمة يومك.
      </p>
    </main>
  );
}
