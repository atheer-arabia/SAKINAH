"use client";

import Link from "next/link";
import { ThemeToggle } from "@/components/theme";
import { useState } from "react";
import { useClientValue } from "../../lib/browser-state";
import { updateWorshipRecord, useWorshipRecord } from "../../lib/worship-store";
import {
  addPersonalGoal,
  removePersonalGoal,
  renamePersonalGoal,
  setPersonalDone,
  summarizeDay,
  TASBEEH_DAILY_TARGET,
} from "../../lib/worship-record";

function localDateKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function labelDate(): string {
  return new Intl.DateTimeFormat("ar", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
}

function newGoalId(): string {
  return `g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function daysBack(count: number): string[] {
  const keys: string[] = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const date = new Date();
    date.setDate(date.getDate() - offset);
    keys.push(localDateKey(date));
  }
  return keys;
}

function weekdayLabel(key: string): string {
  const [year, month, day] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("ar", { weekday: "short" }).format(new Date(year, month - 1, day));
}

// الإنجاز الآلي يُسجَّل في صفحته الأصلية فقط. هنا نعرض حالته فقط، دون أي زر تسجيل.
const autoItems = (summary: ReturnType<typeof summarizeDay>) => [
  {
    key: "prayers",
    title: "الصلوات الخمس",
    status: `${summary.prayersDone} من ${summary.prayersTotal}`,
    done: summary.prayersDone === summary.prayersTotal,
    hint: "تُسجَّل من صفحة مواقيت الصلاة.",
    href: "/prayer",
  },
  {
    key: "morning",
    title: "أذكار الصباح",
    status: summary.adhkarMorning ? "مكتملة" : "لم تكتمل",
    done: summary.adhkarMorning,
    hint: "تُسجَّل تلقائياً عند إتمام الورد في صفحة الأذكار.",
    href: "/worship",
  },
  {
    key: "evening",
    title: "أذكار المساء",
    status: summary.adhkarEvening ? "مكتملة" : "لم تكتمل",
    done: summary.adhkarEvening,
    hint: "تُسجَّل تلقائياً عند إتمام الورد في صفحة الأذكار.",
    href: "/worship",
  },
  {
    key: "tasbeeh",
    title: "التسبيح اليومي",
    status: `${summary.tasbeeh} من ${TASBEEH_DAILY_TARGET}`,
    done: summary.tasbeehDone,
    hint: "يُحسب تلقائياً من عداد المسبحة.",
    href: "/tasbeeh",
  },
];

export default function JourneyPage() {
  const record = useWorshipRecord();
  const today = useClientValue(() => localDateKey(), "");
  const dateLabel = useClientValue(labelDate, "");
  const [newText, setNewText] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  const summary = summarizeDay(record, today);
  const items = autoItems(summary);
  const autoDone = items.filter((item) => item.done).length;
  const percentage = Math.round((autoDone / items.length) * 100);
  // الأسبوع يُعرض بعد تحديد التاريخ على العميل فقط، حتى لا يختلف عرض الخادم عن المتصفح.
  const week = today ? daysBack(7).map((key) => ({ key, label: weekdayLabel(key), count: summarizeDay(record, key).autoCompleted })) : [];

  function togglePersonal(id: string, done: boolean) {
    if (!today) return;
    updateWorshipRecord((current) => setPersonalDone(current, today, id, done));
  }

  function addGoal() {
    const text = newText.trim();
    if (!text) return;
    updateWorshipRecord((current) => addPersonalGoal(current, newGoalId(), text));
    setNewText("");
  }

  function saveEdit(id: string) {
    const text = editText.trim();
    if (text) updateWorshipRecord((current) => renamePersonalGoal(current, id, text));
    setEditingId(null);
    setEditText("");
  }

  return (
    <main dir="rtl" className="mx-auto min-h-screen w-full max-w-3xl px-4 py-8 text-[#1d3027]">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" className="text-sm font-semibold text-[#5d6b61]">← العودة إلى الرئيسية</Link>
        <ThemeToggle />
      </div>
      <header className="mb-7 mt-8">
        <p className="mb-2 text-sm font-medium text-[#606b4d]">سَكِينَة · الاستمرار أهم من الكثرة</p>
        <h1 className="text-3xl font-bold">رحلتي مع العبادات</h1>
        <p className="mt-2 text-sm text-[#5d6b61]">{dateLabel}</p>
        <p className="mt-3 text-sm leading-7 text-[#5d6b61]">
          ما تقوم به في الصلاة والأذكار والتسبيح وأعمال الخير يظهر هنا تلقائياً، دون تسجيل مكرر. الأهداف الشخصية في الأسفل من اختيارك وحدك.
        </p>
      </header>

      <section className="water-glow rounded-3xl p-5 text-white">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm text-[#e9d49a]">إنجاز اليوم من العبادات الأساسية</p>
            <p className="mt-2 text-3xl font-bold tabular-nums">{percentage}%</p>
            <p className="mt-1 text-xs text-[#e7efe7]">{autoDone} من {items.length} مكتملة</p>
          </div>
          <div className="flex h-20 w-20 items-center justify-center rounded-full border-[6px] border-[#d9c58f] text-2xl font-bold text-[#f0dfae]">
            {autoDone}/{items.length}
          </div>
        </div>
        <div className="mt-5 h-2 overflow-hidden rounded-full bg-[#ffffff30]">
          <div className="h-full rounded-full bg-[#e9d49a] transition-all" style={{ width: `${percentage}%` }} />
        </div>
      </section>

      <section className="mt-6">
        <h2 className="mb-3 font-bold">عباداتك اليوم</h2>
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.key} className={`water-card flex items-center gap-3 rounded-2xl p-4 ${item.done ? "border-[#cbdcc9] bg-[#f3f7f0]" : ""}`}>
              <span
                aria-hidden="true"
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-sm font-bold ${item.done ? "border-[#174c38] bg-[#174c38] text-white" : "border-[#cbd7c9] bg-white text-transparent"}`}
              >
                ✓
              </span>
              <Link href={item.href} className="min-w-0 flex-1">
                <p className="text-sm font-bold text-[#354b3d]">{item.title}</p>
                <p className="mt-1 text-xs text-[#5d6b61]">{item.hint}</p>
              </Link>
              <span className="text-xs font-semibold text-[#816327]">{item.status}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="water-card mt-7 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-[#174c38]">أعمال الخير اليوم</h2>
            <p className="mt-1 text-xs text-[#5d6b61]">تُسجَّل من قائمة أبواب الخير، وتظهر هنا مباشرة.</p>
          </div>
          <div className="text-left">
            <p className="text-lg font-bold tabular-nums text-[#174c38]">{summary.goodDeedsDone}/{summary.goodDeedsTotal}</p>
            <Link href="/deeds" className="text-xs font-semibold text-[#816327]">فتح أعمال الخير ←</Link>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {Object.entries(summary.goodDeeds).filter(([, done]) => done).map(([id]) => (
            <span key={id} className="rounded-full bg-[#eaf1e9] px-3 py-1.5 text-xs text-[#315c43]">
              {({ parents: "برّ الوالدين", charity: "صدقة وإحسان", family: "صلة الرحم", kindness: "الإحسان إلى الناس", smile: "الكلمة الطيبة", service: "خدمة ومبادرة" } as Record<string, string>)[id]}
            </span>
          ))}
          {summary.goodDeedsDone === 0 && <p className="text-xs text-[#657268]">لم تسجّل عملاً بعد اليوم. يمكنك البدء بخطوة بسيطة.</p>}
        </div>
      </section>

      <section className="water-card mt-7 rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-bold text-[#174c38]">إيقاع الأسبوع</h2>
            <p className="mt-1 text-xs text-[#5d6b61]">عدد العبادات الأساسية المكتملة في كل يوم، من أصل أربع</p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-7 gap-2">
          {week.map((day) => (
            <div key={day.key} className="text-center">
              <div className={`flex h-11 items-center justify-center rounded-xl text-xs font-bold ${day.count ? "bg-[#174c38] text-white" : "border border-dashed border-[#dfe6dc] text-[#636963]"}`}>
                {day.count || "—"}
              </div>
              <p className="mt-2 text-[10px] text-[#5d6b61]">{day.label}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="water-card mt-7 rounded-2xl p-5">
        <h2 className="font-bold text-[#174c38]">أهدافي الشخصية</h2>
        <p className="mt-1 text-xs leading-6 text-[#5d6b61]">أضف ما تريد متابعته بنفسك، مثل قراءة دعاء معيّن. هذه الأهداف لا تُحسب ضمن إنجاز العبادات الأساسية.</p>

        <div className="mt-4 space-y-3">
          {summary.personal.length === 0 && <p className="text-xs text-[#5f6a62]">لم تضف أهدافاً شخصية بعد.</p>}
          {summary.personal.map((goal) => (
            <div key={goal.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-[#e5eadf] bg-white/70 p-3">
              <input
                type="checkbox"
                checked={goal.done}
                onChange={(event) => togglePersonal(goal.id, event.target.checked)}
                aria-label={`تمّ: ${goal.text}`}
                className="h-5 w-5 accent-[#175c40]"
              />
              {editingId === goal.id ? (
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                  <input
                    value={editText}
                    onChange={(event) => setEditText(event.target.value)}
                    maxLength={60}
                    aria-label="نص الهدف"
                    className="min-w-0 flex-1 rounded-lg border border-[#dfe5dc] bg-white px-3 py-2 text-sm"
                  />
                  <button type="button" onClick={() => saveEdit(goal.id)} className="rounded-full bg-[#174c38] px-3 py-1.5 text-xs font-semibold text-white">حفظ</button>
                  <button type="button" onClick={() => setEditingId(null)} className="rounded-full border border-[#dfe5dc] px-3 py-1.5 text-xs text-[#5d6b61]">إلغاء</button>
                </div>
              ) : (
                <>
                  <span className={`min-w-0 flex-1 text-sm ${goal.done ? "text-[#5f6a62] line-through" : "text-[#354b3d]"}`}>{goal.text}</span>
                  <button type="button" onClick={() => { setEditingId(goal.id); setEditText(goal.text); }} className="text-xs font-semibold text-[#816327]">تعديل</button>
                  <button type="button" onClick={() => updateWorshipRecord((current) => removePersonalGoal(current, goal.id))} className="text-xs font-semibold text-[#8a5d47]">حذف</button>
                </>
              )}
            </div>
          ))}
        </div>

        {record.personalGoals.length < 10 && (
          <div className="mt-4 flex flex-wrap gap-2">
            <input
              value={newText}
              onChange={(event) => setNewText(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter") addGoal(); }}
              maxLength={60}
              placeholder="هدف جديد"
              aria-label="هدف جديد"
              className="min-w-0 flex-1 rounded-xl border border-[#dfe5dc] bg-white px-3 py-2.5 text-sm"
            />
            <button type="button" onClick={addGoal} disabled={!newText.trim()} className="rounded-xl bg-[#174c38] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40">إضافة</button>
          </div>
        )}
      </section>

      <p className="mt-6 rounded-2xl bg-[#f0f3ec] p-4 text-xs leading-6 text-[#5d6b61]">
        لا تُقاس العبادة بالأرقام وحدها، ولا تعني العلامات اكتمال العمل أو قبوله. اجعلها وسيلة تذكير وتنظيم فحسب.
      </p>
    </main>
  );
}
