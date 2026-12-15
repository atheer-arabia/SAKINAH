"use client";

import Link from "next/link";
import { ThemeToggle } from "@/components/theme";
import { useRef, useState } from "react";
import type { ChangeEvent } from "react";

type BackupEntry = { key: string; value: string };
type BackupFile = {
  format: "sakina-local-backup";
  version: 1;
  app: "SAKINAH";
  createdAt: string;
  entries: BackupEntry[];
};

const PREFIX = "sakina.";
const MAX_FILE_BYTES = 10 * 1024 * 1024;

function collectEntries(): BackupEntry[] {
  const entries: BackupEntry[] = [];
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index);
    if (!key || !key.startsWith(PREFIX)) continue;
    const value = localStorage.getItem(key);
    if (value !== null) entries.push({ key, value });
  }
  return entries.sort((a, b) => a.key.localeCompare(b.key));
}

function validateBackup(value: unknown): BackupFile {
  if (!value || typeof value !== "object") throw new Error("الملف ليس كائن بيانات صالحاً.");
  const candidate = value as Partial<BackupFile>;
  if (candidate.format !== "sakina-local-backup" || candidate.version !== 1 || candidate.app !== "SAKINAH") {
    throw new Error("صيغة الملف أو إصداره غير مدعومين.");
  }
  if (!Array.isArray(candidate.entries) || candidate.entries.length > 5000) {
    throw new Error("قائمة البيانات غير صالحة أو أكبر من الحد المسموح.");
  }
  const seen = new Set<string>();
  const entries = candidate.entries.map((entry) => {
    if (!entry || typeof entry.key !== "string" || !entry.key.startsWith(PREFIX) ||
      typeof entry.value !== "string" || entry.key.length > 300 || entry.value.length > 5_000_000) {
      throw new Error("يحتوي الملف على سجل غير صالح.");
    }
    if (seen.has(entry.key)) throw new Error("يحتوي الملف على مفاتيح مكررة.");
    seen.add(entry.key);
    return { key: entry.key, value: entry.value };
  });
  return {
    format: "sakina-local-backup",
    version: 1,
    app: "SAKINAH",
    createdAt: typeof candidate.createdAt === "string" ? candidate.createdAt : "",
    entries,
  };
}

export default function BackupPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<BackupFile | null>(null);
  const [busy, setBusy] = useState(false);

  function exportBackup() {
    setError("");
    setStatus("");
    try {
      const backup: BackupFile = {
        format: "sakina-local-backup",
        version: 1,
        app: "SAKINAH",
        createdAt: new Date().toISOString(),
        entries: collectEntries(),
      };
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      const stamp = new Date().toISOString().slice(0, 10);
      anchor.href = url;
      anchor.download = `sakinah-backup-${stamp}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setStatus(`تم تجهيز نسخة احتياطية تضم ${backup.entries.length} سجلاً. احتفظ بالملف في مكان آمن خارج الجهاز.`);
    } catch {
      setError("تعذر إنشاء النسخة الاحتياطية. قد تكون مساحة التخزين غير متاحة.");
    }
  }

  async function inspectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setPreview(null);
    setError("");
    setStatus("");
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setError("حجم الملف يتجاوز 10 ميغابايت.");
      event.target.value = "";
      return;
    }
    try {
      const parsed = JSON.parse(await file.text());
      const validated = validateBackup(parsed);
      setPreview(validated);
      setStatus(`الملف صالح مبدئياً ويحتوي على ${validated.entries.length} سجلاً. لم يتم تغيير بيانات جهازك بعد.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "تعذر قراءة ملف النسخة الاحتياطية.");
    }
  }

  function restoreBackup() {
    if (!preview || busy) return;
    const confirmed = window.confirm(
      "سيتم استبدال بيانات سكينة المحلية الحالية بالبيانات الموجودة في الملف. يُنصح بتنزيل نسخة احتياطية من الجهاز أولاً. هل تريد المتابعة؟"
    );
    if (!confirmed) return;

    setBusy(true);
    setError("");
    setStatus("");
    const previous = collectEntries();
    try {
      const existingKeys = previous.map((entry) => entry.key);
      for (const key of existingKeys) localStorage.removeItem(key);
      for (const entry of preview.entries) localStorage.setItem(entry.key, entry.value);
      setStatus(`اكتملت الاستعادة بنجاح: ${preview.entries.length} سجلاً. أعد تحميل الصفحات المفتوحة لتحديث بياناتها.`);
      setPreview(null);
      if (inputRef.current) inputRef.current.value = "";
    } catch {
      try {
        for (const entry of collectEntries()) localStorage.removeItem(entry.key);
        for (const entry of previous) localStorage.setItem(entry.key, entry.value);
        setError("تعذرت الاستعادة، وأُعيدت البيانات المحلية السابقة قدر الإمكان. قد تكون مساحة التخزين ممتلئة.");
      } catch {
        setError("فشلت الاستعادة ولم تكتمل عملية التراجع. لا تغلق الصفحة؛ حاول تنزيل ما بقي من بياناتك إن أمكن.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main dir="rtl" className="min-h-screen bg-[#f7f8f3] px-4 py-7 text-[#24372d]">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="text-sm font-semibold text-[#718176]">← العودة إلى الرئيسية</Link>
          <ThemeToggle />
        </div>
        <header className="mb-7 mt-8">
          <p className="mb-2 text-sm font-medium text-[#8b9b70]">سَكِينَة · حماية بياناتك</p>
          <h1 className="text-3xl font-bold">النسخ الاحتياطي والاستعادة</h1>
          <p className="mt-3 text-sm leading-7 text-[#718176]">احفظ تقدمك وبياناتك المحلية في ملف على جهازك، واستعدها عند تغيير الجهاز أو المتصفح.</p>
        </header>

        <section className="rounded-3xl border border-[#e1e9df] bg-white p-5 shadow-sm sm:p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eaf1e9] text-2xl text-[#315c43]">↓</div>
          <h2 className="mt-4 text-lg font-bold text-[#315c43]">إنشاء نسخة احتياطية</h2>
          <p className="mt-2 text-sm leading-7 text-[#718176]">يجمع جميع مفاتيح التخزين المحلي التي تبدأ بـ sakina.، بما فيها بيانات الأذكار والمسبحة والرحلة والتفضيلات، والبيانات القديمة المحفوظة على جهازك.</p>
          <button type="button" onClick={exportBackup} className="mt-5 w-full rounded-full bg-[#175c40] px-5 py-3 text-sm font-semibold text-white">تنزيل النسخة الاحتياطية JSON</button>
        </section>

        <section className="mt-4 rounded-3xl border border-[#e1e9df] bg-white p-5 shadow-sm sm:p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f5edda] text-2xl text-[#8b6b2e]">↑</div>
          <h2 className="mt-4 text-lg font-bold text-[#315c43]">استعادة نسخة سابقة</h2>
          <p className="mt-2 text-sm leading-7 text-[#718176]">اختر ملف JSON صادر من سكينة. سيُفحص قبل الاستعادة، ولن تتغير بياناتك بمجرد اختياره.</p>
          <input ref={inputRef} type="file" accept=".json,application/json" onChange={inspectFile} className="mt-4 block w-full rounded-xl border border-[#dfe6dc] bg-[#fbfcf9] p-3 text-sm text-[#52685a] file:ml-3 file:rounded-full file:border-0 file:bg-[#eaf1e9] file:px-4 file:py-2 file:text-sm file:font-semibold file:text-[#315c43]" />
          {preview && <div className="mt-4 rounded-2xl border border-[#e5e9df] bg-[#f7f9f4] p-4">
            <p className="font-bold text-[#315c43]">ملف جاهز للاستعادة</p>
            <p className="mt-2 text-sm text-[#718176]">عدد السجلات: {preview.entries.length}</p>
            <p className="mt-1 text-xs text-[#849187]">تاريخ إنشاء النسخة: {preview.createdAt ? new Date(preview.createdAt).toLocaleString("ar") : "غير محدد"}</p>
            <button type="button" disabled={busy} onClick={restoreBackup} className="mt-4 w-full rounded-full bg-[#8b6b2e] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy ? "جارٍ الاستعادة..." : "استعادة هذه النسخة واستبدال البيانات الحالية"}</button>
          </div>}
        </section>

        {status && <p role="status" className="mt-4 rounded-2xl border border-[#d7e6d4] bg-[#eef5eb] p-4 text-sm leading-7 text-[#315c43]">{status}</p>}
        {error && <p role="alert" className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-7 text-amber-800">{error}</p>}

        <aside className="mt-5 rounded-2xl bg-[#f0f3ec] p-4 text-xs leading-7 text-[#718176]">
          <p className="font-bold text-[#52685a]">ملاحظات مهمة</p>
          <ul className="mt-2 list-disc space-y-1 pr-5">
            <li>الاستعادة تستبدل بيانات سكينة المحلية الحالية، ولا تمس بيانات المواقع أو التطبيقات الأخرى.</li>
            <li>نزّل نسخة من الجهاز الحالي قبل استعادة نسخة قديمة؛ فالاستعادة ليست عملية دمج.</li>
            <li>هذه النسخة تشمل Local Storage فقط. الملفات الصوتية أو البيانات المخزنة في IndexedDB أو ذاكرة المتصفح المؤقتة ليست ضمنها.</li>
            <li>ملف النسخة غير مشفّر؛ احفظه في مكان خاص ولا تشاركه مع الآخرين.</li>
            <li>لا تحذف بيانات المتصفح قبل التأكد من وجود نسخة احتياطية محفوظة خارج الجهاز.</li>
          </ul>
        </aside>
      </div>
    </main>
  );
}
