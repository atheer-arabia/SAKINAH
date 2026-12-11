"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type Entry = {
  id: string;
  category: string;
  title: string;
  summary: string;
  content: string;
  source: string;
  note?: string;
};

const categories = ["الكل", "القرآن", "الحديث", "الفقه", "السيرة", "الأخلاق"];\nconst madhahib = ["الشافعي", "الحنفي", "المالكي", "الحنبلي"] as const;\ntype Madhhab = (typeof madhahib)[number];\nconst MADHHAB_KEY = "sakina.preferences.madhhab.v1";

const entries: Entry[] = [
  {
    id: "intentions",
    category: "الحديث",
    title: "الأعمال بالنيات",
    summary: "أصل عظيم في تصحيح القصد والنية.",
    content: "قال رسول الله ﷺ: «إنما الأعمال بالنيات، وإنما لكل امرئ ما نوى». يبيّن الحديث أن النية معتبرة في الأعمال، وأن أجر الإنسان مرتبط بقصده.",
    source: "صحيح البخاري، حديث 1؛ صحيح مسلم، حديث 1907.",
    note: "هذا جزء من الحديث، وليس الحديث كاملاً.",
  },
  {
    id: "advice",
    category: "الحديث",
    title: "الدين النصيحة",
    summary: "النصيحة والإخلاص من جوامع معاني الدين.",
    content: "قال رسول الله ﷺ: «الدين النصيحة». ولما سُئل: لمن؟ قال: «لله، ولكتابه، ولرسوله، ولأئمة المسلمين وعامتهم».",
    source: "صحيح مسلم، حديث 55.",
  },
  {
    id: "mercy",
    category: "الأخلاق",
    title: "الرحمة بالناس",
    summary: "الرحمة خُلُق أصيل في التعامل مع الخلق.",
    content: "قال رسول الله ﷺ: «من لا يَرحم لا يُرحم». وفيه الحث على الرحمة وترك القسوة.",
    source: "صحيح البخاري، حديث 6013؛ صحيح مسلم، حديث 2319.",
  },
  {
    id: "prayer",
    category: "الفقه",
    title: "مكانة الصلاة",
    summary: "الصلاة عبادة عظيمة لها شروط وأركان وأوقات.",
    content: "الصلاة المفروضة خمس صلوات في اليوم والليلة. وتفاصيل شروطها وأركانها وسننها وبعض مسائلها تختلف فيها اجتهادات المذاهب الفقهية؛ لذلك ينبغي عرض المسألة مع بيان المذهب وعدم تحويل الرأي المختلف فيه إلى حكم متفق عليه.",
    source: "القرآن الكريم: النساء 103؛ وصحيح مسلم، حديث 16 في أركان الإسلام.",
    note: "هذه مقدمة تعليمية، وليست فتوى في حالة خاصة.",
  },
  {
    id: "madhahib",
    category: "الفقه",
    title: "المذاهب الفقهية الأربعة",
    summary: "مدارس فقهية معتبرة في فهم الأدلة واستنباط الأحكام.",
    content: "المذاهب المشهورة: الحنفي، والمالكي، والشافعي، والحنبلي. قد تتفق في مسائل وتختلف في أخرى لاختلاف مناهج الاستدلال أو فهم النصوص أو ثبوت الروايات. عرض الخلاف ينبغي أن يكون بأمانة، مع ذكر مصدر كل قول.",
    source: "مدونات الفقه المعتمدة في كل مذهب.",
    note: "سيُضاف لاحقاً عرض مقارن موثق للمسائل، ولا تُنسب الأقوال إلى المذاهب دون مراجعة مصادرها.",
  },
  {
    id: "quran",
    category: "القرآن",
    title: "التدبر والعمل بالقرآن",
    summary: "قراءة القرآن وتدبر معانيه والعمل به.",
    content: "قال الله تعالى: ﴿كِتَابٌ أَنْزَلْنَاهُ إِلَيْكَ مُبَارَكٌ لِيَدَّبَّرُوا آيَاتِهِ وَلِيَتَذَكَّرَ أُولُو الْأَلْبَابِ﴾. تدبر القرآن يكون بفهم المعنى من تفسير موثوق، والتفكر في الهداية، والسعي للعمل بما صح فهمه.",
    source: "سورة ص: 29.",
    note: "انتقل إلى قسم القرآن لقراءة المصحف.",
  },
  {
    id: "seerah",
    category: "السيرة",
    title: "السيرة النبوية",
    summary: "دراسة حياة النبي ﷺ في سياقها التاريخي والتربوي.",
    content: "تُدرس السيرة بالرجوع إلى الروايات المسندة والمصادر المعروفة، مع التمييز بين الصحيح والضعيف، وعدم الجزم بالتفاصيل التي لا تثبت. ومن محاورها: العهد المكي، والهجرة، وبناء المجتمع في المدينة.",
    source: "القرآن الكريم، وكتب الحديث والسيرة المعتمدة.",
  },
];

export default function KnowledgePage() {
  const [category, setCategory] = useState("الكل");
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<string | null>("intentions");\n  const [madhhab, setMadhhab] = useState<Madhhab>("الشافعي");\n\n  useEffect(() => {\n    try {\n      const saved = localStorage.getItem(MADHHAB_KEY);\n      if (saved && madhahib.includes(saved as Madhhab)) setMadhhab(saved as Madhhab);\n    } catch { /* تجاهل تعذر قراءة التفضيل */ }\n  }, []);\n\n  function changeMadhhab(value: Madhhab) {\n    setMadhhab(value);\n    try { localStorage.setItem(MADHHAB_KEY, value); } catch { /* يبقى الاختيار لهذه الجلسة */ }\n  }

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("ar");
    return entries.filter((entry) => {
      const matchesCategory = category === "الكل" || entry.category === category;
      const haystack = `${entry.title} ${entry.summary} ${entry.content} ${entry.source}`.toLocaleLowerCase("ar");
      return matchesCategory && (!normalized || haystack.includes(normalized));
    });
  }, [category, query]);

  return (
    <main dir="rtl" className="mx-auto min-h-screen w-full max-w-3xl px-4 py-8 text-[#24372d]">
      <Link href="/" className="text-sm font-semibold text-[#718176] hover:text-[#315c43]">← العودة إلى الرئيسية</Link>
      <header className="mb-7 mt-8">
        <p className="mb-2 text-sm font-medium text-[#8b9b70]">سَكِينَة · تعلّم على أساس موثوق</p>
        <h1 className="text-3xl font-bold">العلم الشرعي</h1>
        <p className="mt-2 text-sm leading-7 text-[#718176]">مكتبة تمهيدية تجمع موضوعات من القرآن والحديث والفقه والسيرة والأخلاق، مع إظهار المصدر والتنبيه إلى مواضع الاختلاف.</p>
      </header>

      <section className="mb-4 rounded-2xl border border-[#e1e9df] bg-white p-4 shadow-sm">
        <label htmlFor="madhhab-select" className="mb-2 block text-sm font-semibold">مذهبك المفضّل</label>
        <select id="madhhab-select" value={madhhab} onChange={(event) => changeMadhhab(event.target.value as Madhhab)} className="w-full rounded-xl border border-[#dce5d9] bg-white px-4 py-3 text-sm">
          {madhahib.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <p className="mt-2 text-xs leading-6 text-[#849187]">يُحفظ اختيارك على هذا الجهاز لتسهيل تخصيص المحتوى لاحقاً. لا يعني هذا أن كل مادة معروضة هنا مبنية على مذهبك؛ ستُذكر نسبة الأحكام للمذاهب عند توفر توثيقها.</p>
      </section>

      <section className="rounded-2xl border border-[#e1e9df] bg-white p-4 shadow-sm">
        <label htmlFor="knowledge-search" className="mb-2 block text-sm font-semibold">ابحث في المكتبة</label>
        <input id="knowledge-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="مثلاً: الصلاة، النية، الرحمة..." className="w-full rounded-xl border border-[#dce5d9] bg-white px-4 py-3 text-sm outline-none focus:border-[#789779]" />
        <div className="mt-3 flex flex-wrap gap-2">
          {categories.map((item) => (
            <button key={item} type="button" onClick={() => setCategory(item)} className={`rounded-full px-3 py-2 text-xs font-semibold transition ${category === item ? "bg-[#315c43] text-white" : "bg-[#edf2e9] text-[#617568] hover:bg-[#e2ebdf]"}`}>
              {item}
            </button>
          ))}
        </div>
      </section>

      <div className="mb-3 mt-6 flex items-center justify-between">
        <h2 className="font-bold">موضوعات المكتبة</h2>
        <span className="text-xs text-[#849187]">{filtered.length} موضوع</span>
      </div>

      <section className="space-y-3">
        {filtered.map((entry) => {
          const isOpen = expanded === entry.id;
          return (
            <article key={entry.id} className="overflow-hidden rounded-2xl border border-[#e1e9df] bg-white shadow-sm">
              <button type="button" aria-expanded={isOpen} onClick={() => setExpanded(isOpen ? null : entry.id)} className="flex w-full items-start justify-between gap-4 p-4 text-right">
                <div>
                  <span className="text-[11px] font-semibold text-[#9a762f]">{entry.category}</span>
                  <h3 className="mt-1 font-bold">{entry.title}</h3>
                  <p className="mt-1 text-sm leading-6 text-[#718176]">{entry.summary}</p>
                </div>
                <span className="mt-2 text-lg text-[#8b9b70]">{isOpen ? "−" : "+"}</span>
              </button>
              {isOpen && (
                <div className="border-t border-[#edf0e9] bg-[#fbfcf9] px-4 py-4">
                  <p className="text-sm leading-8 text-[#354b3d]">{entry.content}</p>
                  <div className="mt-4 rounded-xl bg-[#f0f3ec] p-3">
                    <p className="text-xs font-bold text-[#55765b]">المصدر</p>
                    <p className="mt-1 text-xs leading-6 text-[#718176]">{entry.source}</p>
                  </div>
                  {entry.note && <p className="mt-3 text-xs leading-6 text-[#9a762f]">{entry.note}</p>}
                </div>
              )}
            </article>
          );
        })}
        {filtered.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#dce5d9] p-8 text-center text-sm text-[#849187]">لا توجد نتائج مطابقة. جرّب كلمة أخرى أو اختر تصنيفاً مختلفاً.</div>
        )}
      </section>

      <section className="mt-7 rounded-2xl border border-[#e4e9df] bg-[#f3f6f0] p-4">
        <h2 className="font-bold text-[#315c43]">منهج سكينة في نقل العلم</h2>\n        <p className="mt-2 text-xs text-[#718176]">المذهب المفضّل المحفوظ: {madhhab}. سيُستخدم كتفضيل للعرض، لا كبديل عن توثيق الحكم ومصدره.</p>
        <ul className="mt-2 list-inside list-disc space-y-2 text-xs leading-6 text-[#718176]">
          <li>ذكر المصدر قدر الإمكان، وعدم نسبة حديث أو قول بلا توثيق.</li>
          <li>تمييز المسائل المتفق عليها عن المسائل التي وقع فيها خلاف معتبر.</li>
          <li>عدم تقديم المحتوى التعليمي العام على أنه فتوى شخصية.</li>
          <li>التوسع في المقارنة بين المذاهب بعد مراجعة مصادرها المعتمدة.</li>
        </ul>
      </section>

      <div className="mt-7 flex flex-wrap gap-3">
        <Link href="/quran" className="rounded-xl bg-[#315c43] px-4 py-3 text-sm font-semibold text-white">الانتقال إلى القرآن الكريم</Link>
        <Link href="/worship" className="rounded-xl border border-[#dce5d9] px-4 py-3 text-sm font-semibold text-[#55765b]">العبادات والأذكار</Link>
      </div>
    </main>
  );
}
