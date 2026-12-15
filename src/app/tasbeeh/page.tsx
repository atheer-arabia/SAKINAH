"use client";

import Link from "next/link";
import { ThemeToggle } from "@/components/theme";
import { useEffect, useRef, useState } from "react";
import { readStoredRaw, useClientValue, useStoredState, writeStoredRaw } from "../../lib/browser-state";
import { updateWorshipRecord, useWorshipRecord } from "../../lib/worship-store";
import { addTasbeeh, summarizeDay, TASBEEH_DAILY_TARGET } from "../../lib/worship-record";
import { countPhrase } from "../../lib/tasbeeh-voice";

type HistoryEntry = { d: string; n: number };
type CounterState = { count: number; phrase: string; history: HistoryEntry[] };

const KEY = "sakina.tasbeeh.counter.v1";
const MAX_HISTORY = 50;
const MAX_VOICE_BATCH = 10;
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const ISTIGHFAR = "أَسْتَغْفِرُ اللَّهَ";
const phrases = ["سُبْحَانَ اللَّهِ", "الْحَمْدُ لِلَّهِ", "اللَّهُ أَكْبَرُ", ISTIGHFAR, "لَا إِلَهَ إِلَّا اللَّهُ"];

function localDateKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as { d?: unknown; n?: unknown };
  return typeof entry.d === "string" && DATE_KEY.test(entry.d) && Number.isSafeInteger(entry.n) && (entry.n as number) > 0;
}

function parse(raw: string | null): CounterState {
  try {
    const value = raw ? JSON.parse(raw) : null;
    const history = Array.isArray(value?.history) ? value.history.filter(isHistoryEntry).slice(-MAX_HISTORY) : [];
    return {
      count: Number.isSafeInteger(value?.count) && value.count >= 0 ? value.count : 0,
      phrase: phrases.includes(value?.phrase) ? value.phrase : phrases[0],
      history,
    };
  } catch {
    return { count: 0, phrase: phrases[0], history: [] };
  }
}

function serialize(value: CounterState): string {
  return JSON.stringify(value);
}

// كل تعديل يقرأ أحدث نسخة من التخزين أولاً، فلا تضيع النقرات المتتالية من التعرف الصوتي
// بسبب قيمة قديمة محفوظة في إغلاق دالة قديمة.
function mutateCounter(mutate: (current: CounterState) => CounterState): void {
  const current = parse(readStoredRaw(KEY));
  writeStoredRaw(KEY, serialize(mutate(current)));
}

// يضيف عدد التسبيحات إلى العدّاد الكلي وإلى سجل اليوم الموحّد، ويحفظ ما يلزم للتراجع.
function recordTaps(amount: number): void {
  if (!Number.isSafeInteger(amount) || amount <= 0) return;
  const date = localDateKey();
  mutateCounter((current) => ({
    ...current,
    count: current.count + amount,
    history: [...current.history, { d: date, n: amount }].slice(-MAX_HISTORY),
  }));
  updateWorshipRecord((record) => addTasbeeh(record, date, amount));
}

function undoLastTap(): void {
  const current = parse(readStoredRaw(KEY));
  const last = current.history[current.history.length - 1];
  if (!last) return;
  mutateCounter((state) => ({
    ...state,
    count: Math.max(0, state.count - last.n),
    history: state.history.slice(0, -1),
  }));
  updateWorshipRecord((record) => addTasbeeh(record, last.d, -last.n));
}

function getRecognitionConstructor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function voiceSupported(): boolean {
  return getRecognitionConstructor() !== null && typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}

// أنواع الحد الأدنى من واجهة التعرف الصوتي، لأنها غير مضمّنة في TypeScript لكل المتصفحات.
type SpeechResultLike = { isFinal: boolean; 0: { transcript: string } };
type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { resultIndex: number; results: ArrayLike<SpeechResultLike> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export default function TasbeehPage() {
  const [state] = useStoredState(KEY, parse, serialize);
  const record = useWorshipRecord();
  const today = useClientValue(() => localDateKey(), "");
  const supported = useClientValue(() => voiceSupported(), false);
  const [target, setTarget] = useState(33);
  const [listening, setListening] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState("");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const activeRef = useRef(false);

  const remainder = state.count % target;
  const remaining = state.count > 0 && remainder === 0 ? 0 : target - remainder;
  const isIstighfar = state.phrase === ISTIGHFAR;
  const todayTasbeeh = today ? summarizeDay(record, today).tasbeeh : 0;

  // إيقاف المسار عبر المراجع فقط (آمن أثناء التنظيف عند المغادرة).
  function teardownRecognition() {
    activeRef.current = false;
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    recognition?.stop();
  }

  function stopListening() {
    teardownRecognition();
    setListening(false);
  }

  // يطلب الإذن صراحةً بعد نقرة المستخدم، ثم يوقف مسار الصوت فوراً. لا يُنشأ أي تسجيل.
  async function startListening() {
    setVoiceMessage("");
    const Recognition = getRecognitionConstructor();
    if (!Recognition || !navigator.mediaDevices?.getUserMedia) {
      setVoiceMessage("التعرف الصوتي غير مدعوم في هذا المتصفح. يمكنك العدّ بالنقر.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
    } catch {
      setVoiceMessage("لم يُمنح إذن الميكروفون. يمكنك العدّ بالنقر، أو فعّل الإذن من إعدادات المتصفح ثم حاول مرة أخرى.");
      return;
    }

    const recognition = new Recognition();
    recognition.lang = "ar";
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      let found = 0;
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        if (result.isFinal) found += countPhrase(result[0].transcript, ISTIGHFAR);
      }
      // حد أقصى لكل دفعة حتى لا يُحسب ضجيج كثير كأنه ذكر.
      recordTaps(Math.min(found, MAX_VOICE_BATCH));
    };
    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setVoiceMessage("تم رفض الوصول إلى التعرف الصوتي. يمكنك العدّ بالنقر.");
        stopListening();
      }
    };
    recognition.onend = () => {
      // يعيد المتصفح التشغيل ما دام الاستماع مفعّلاً، لأن بعض المتصفحات توقفه بعد فترة صمت.
      if (activeRef.current) {
        try {
          recognition.start();
        } catch {
          stopListening();
        }
      }
    };
    recognitionRef.current = recognition;
    activeRef.current = true;
    setListening(true);
    recognition.start();
  }

  // يوقف الاستماع عند مغادرة الصفحة. تغيير الذكر يوقفه من معالج الاختيار نفسه.
  useEffect(() => {
    return () => {
      activeRef.current = false;
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      recognition?.stop();
    };
  }, []);

  return (
    <main dir="rtl" className="mx-auto min-h-screen w-full max-w-xl px-4 py-8 text-[#1d3027]">
      <div className="flex items-center justify-between gap-3">
        <Link href="/worship" className="text-sm font-semibold text-[#5d6b61]">← العودة إلى الأذكار</Link>
        <ThemeToggle />
      </div>
      <header className="mb-8 mt-8">
        <p className="text-sm font-medium text-[#606b4d]">سَكِينَة · ذكرٌ يطمئن القلب</p>
        <h1 className="mt-2 text-3xl font-bold">المسبحة الإلكترونية</h1>
        <p className="mt-2 text-sm leading-7 text-[#5d6b61]">اختر الذكر واضغط على العدّاد مع كل تسبيحة. يُحفظ العدد على جهازك، ويظهر التسبيح اليومي في رحلتي تلقائياً.</p>
      </header>

      <section className="water-card rounded-3xl p-5 text-center">
        <label htmlFor="dhikr-phrase" className="block text-sm font-semibold">الذكر</label>
        <select
          id="dhikr-phrase"
          value={state.phrase}
          onChange={(event) => {
            const phrase = event.target.value;
            // عند تغيير الذكر إلى غير الاستغفار يتوقف الاستماع فوراً.
            if (phrase !== ISTIGHFAR) stopListening();
            mutateCounter((current) => ({ ...current, phrase }));
          }}
          className="mt-2 w-full rounded-xl border border-[#dfe5dc] bg-white p-3 text-center text-[#174c38]"
        >
          {phrases.map((phrase) => <option key={phrase} value={phrase}>{phrase}</option>)}
        </select>

        <p className="mt-8 text-sm text-[#5d6b61]">مجموع التسبيحات المسجّل</p>
        <p className="mt-2 text-6xl font-bold tabular-nums text-[#174c38]">{state.count}</p>
        <p className="mt-2 text-xs text-[#5d6b61]">
          تسبيحات اليوم: <span className="font-semibold tabular-nums">{todayTasbeeh}</span> من {TASBEEH_DAILY_TARGET}
        </p>

        <button
          type="button"
          onClick={() => recordTaps(1)}
          className="water-primary mt-7 flex min-h-36 w-full items-center justify-center rounded-full text-2xl font-bold text-white shadow-lg active:scale-[0.98]"
        >
          سبّح
        </button>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <label htmlFor="target" className="text-xs text-[#5d6b61]">هدف الدورة</label>
          <select id="target" value={target} onChange={(event) => setTarget(Number(event.target.value))} className="rounded-lg border border-[#dfe5dc] bg-white px-3 py-2 text-sm">
            <option value={33}>33</option>
            <option value={100}>100</option>
            <option value={200}>200</option>
          </select>
          <span className="text-xs text-[#5d6b61]">المتبقي: {remaining}</span>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={undoLastTap}
            disabled={state.history.length === 0}
            className="rounded-full border border-[#dfe5dc] px-5 py-2 text-sm font-semibold text-[#5d6b61] disabled:opacity-40"
          >
            تراجع عن آخر نقرة
          </button>
          <button
            type="button"
            onClick={() => mutateCounter((current) => ({ ...current, count: 0, history: [] }))}
            className="rounded-full border border-[#dfe5dc] px-5 py-2 text-sm font-semibold text-[#5d6b61]"
          >
            تصفير العدّاد
          </button>
        </div>
      </section>

      {isIstighfar && (
        <section className="water-card mt-5 rounded-3xl p-5 text-center">
          <h2 className="font-bold text-[#174c38]">العدّ الصوتي للاستغفار</h2>
          <span className="mt-2 inline-block rounded-full bg-[#f5edda] px-3 py-1 text-[11px] font-semibold text-[#80632e]">تجريبي · لم يُختبر بعد على هاتف فعلي</span>
          <p className="mt-2 text-xs leading-6 text-[#5d6b61]">
            عند التفعيل، يطلب المتصفح إذن الميكروفون، ثم يعدّ عبارة «أستغفر الله» كلما نطقتها. لا تُسجَّل ولا تُحفظ أي تسجيلات صوتية، ولا يُحفظ النص المتعرَّف عليه، ويُحفظ العدد فقط.
          </p>
          <p className="mt-2 text-xs leading-6 text-[#78644b]">
            تعتمد خدمة التعرف الصوتي على متصفحك، وقد ترسل بعض المتصفحات الصوت إلى خدمة التعرف التابعة له. القرار بيدك، ويمكنك الإيقاف في أي وقت.
          </p>
          {!supported && (
            <p role="status" className="mt-3 text-xs text-[#80632e]">التعرف الصوتي غير مدعوم في هذا المتصفح. يمكنك العدّ بالنقر.</p>
          )}
          {supported && (
            <button
              type="button"
              onClick={() => (listening ? stopListening() : startListening())}
              className={`mt-4 w-full rounded-xl px-4 py-3 text-sm font-semibold ${listening ? "border border-[#e1e7dd] text-[#596c60]" : "bg-[#174c38] text-white"}`}
            >
              {listening ? "إيقاف العدّ الصوتي" : "تفعيل العدّ الصوتي"}
            </button>
          )}
          {listening && <p role="status" className="mt-3 text-xs text-[#174c38]">الاستماع مفعّل. قل «أستغفر الله» لتُحسب.</p>}
          {voiceMessage && <p role="status" className="mt-3 text-xs leading-6 text-[#80632e]">{voiceMessage}</p>}
        </section>
      )}

      <p className="mt-5 text-center text-xs leading-6 text-[#616861]">العدّاد وسيلة مساعدة فقط، ويمكنك الذكر دون استخدامه.</p>
    </main>
  );
}
