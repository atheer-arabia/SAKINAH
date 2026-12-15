"use client";

import Link from "next/link";
import { useClientValue, useStoredState } from "@/lib/browser-state";
import { ThemeToggle } from "@/components/theme";

// نفس المفتاح والصيغة المحفوظة سابقاً، فلا تضيع علامات المستخدم القديمة.
const KEY = "sakina.good-deeds.daily.v1";

const items = [
  { id: "parents", title: "برّ الوالدين", detail: "كلمة طيبة أو مساعدة أو سؤال واهتمام." },
  { id: "charity", title: "صدقة وإحسان", detail: "صدقة ولو قليلة، أو مساعدة محتاج." },
  { id: "family", title: "صلة الرحم", detail: "اتصال أو زيارة أو سؤال عن قريب." },
  { id: "kindness", title: "الإحسان إلى الناس", detail: "مساعدة شخص أو قضاء حاجة." },
  { id: "smile", title: "الكلمة الطيبة", detail: "ابتسامة أو كلمة ترفع معنويات أحد." },
  { id: "service", title: "خدمة ومبادرة", detail: "إزالة أذى أو عمل نافع في البيت أو المجتمع." },
];

function todayKey() {
  return new Date().toLocaleDateString("en-CA");
}

type Saved = { date: string; done: string[] };

function parse(raw: string | null): Saved {
  try {
    const value = raw ? JSON.parse(raw) : null;
    return typeof value?.date === "string" && /^\\d{4}-\\d{2}-\\d{2}$/.test(value.date) && Array.isArray(value.done)
      ? { date: value.date, done: value.done.filter((x: unknown) => typeof x === "string") }
      : { date: "", done: [] };
  } catch {
    return { date: "", done: [] };
  }
}

function serialize(value: Saved) {
  return JSON.stringify(value);
}

export default function DeedsPage() {
  const [stored, setStored] = useStoredState(KEY, parse, serialize);
  const today = useClientValue(todayKey, "");
  const saved = stored.date === today ? stored : { date: today, done: [] };
  const done = new Set(saved.done);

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
          <span className="text-xs text-[#80632e]">{done.size} / {items.length} أُنجزت</span>
        </div>
        <div className="space-y-3">
          {items.map((item) => (
            <label key={item.id} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#e5eadf] bg-white/70 p-4">
              <input
                type="checkbox"
                checked={done.has(item.id)}
                onChange={(event) =>
                  setStored((current) => {
                    const currentDone = current.date === today ? current.done : [];
                    return {
                      date: today,
                      done: event.target.checked
                        ? [...new Set([...currentDone, item.id])]
                        : currentDone.filter((id) => id !== item.id),
                    };
                  })
                }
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
          onClick={() => setStored({ date: today, done: [] })}
          className="mt-5 rounded-full border border-[#8a9a8e] px-4 py-2 text-xs font-semibold text-[#4d6456]"
        >
          مسح علامات اليوم
        </button>
      </section>
      <p className="mt-5 text-xs leading-6 text-[#5d6b61]">
        تتجدد القائمة بحسب تاريخ الجهاز. سجّل ما تريد تذكّره فقط، ولا تجعلها مقياساً لقيمة يومك.
      </p>
    </main>
  );
}
