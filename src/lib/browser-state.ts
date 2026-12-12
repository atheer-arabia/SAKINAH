import { useCallback, useMemo, useState, useSyncExternalStore } from "react";

// حدث داخلي يُطلق بعد كل كتابة في هذا التبويب، لأن حدث "storage" لا يصل إلى التبويب نفسه.
export const LOCAL_CHANGE_EVENT = "sakina:local-storage-change";

const noopSubscribe = () => () => {};

function subscribeToStorage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(LOCAL_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(LOCAL_CHANGE_EVENT, onChange);
  };
}

/** يقرأ النص الخام لمفتاح localStorage، ويعيد null عند تعذر القراءة أو غياب window. */
export function readStoredRaw(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * النص الخام لمفتاح localStorage. أثناء SSR وأثناء hydration يُعاد null،
 * ثم يُقرأ التخزين الفعلي بعد الـhydration دون setState داخل useEffect.
 * النص primitive، فلا تتكرر إعادة العرض بلا سبب.
 */
export function useStoredRaw(key: string): string | null {
  return useSyncExternalStore(subscribeToStorage, () => readStoredRaw(key), () => null);
}

/** يكتب قيمة ثم يُبلغ كل المشتركين في التبويب. يعيد false إذا رفض التخزين الكتابة. */
export function writeStoredRaw(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(LOCAL_CHANGE_EVENT));
  return true;
}

/**
 * حالة مخزّنة في localStorage بالشكل `[value, setValue]`.
 * - القيمة تُحلَّل من النص الخام؛ `parse` و`serialize` يجب أن يكونا دالتين ثابتتين (على مستوى الوحدة).
 * - إذا نجحت الكتابة، تصبح القيمة المخزّنة هي المصدر. وإذا رفض التخزين الكتابة،
 *   تبقى القيمة الجديدة ظاهرة لهذه الجلسة، كما كانت الصفحات تفعل قبل هذا الإصلاح،
 *   وتنتهي هذه القيمة تلقائياً عند تغيّر التخزين من مصدر آخر.
 */
export function useStoredState<T>(
  key: string,
  parse: (raw: string | null) => T,
  serialize: (value: T) => string,
): [T, (next: T | ((current: T) => T)) => void] {
  const raw = useStoredRaw(key);
  const stored = useMemo(() => parse(raw), [raw, parse]);
  const [unsaved, setUnsaved] = useState<{ raw: string | null; value: T } | null>(null);
  const value = unsaved && unsaved.raw === raw ? unsaved.value : stored;

  const setValue = useCallback((next: T | ((current: T) => T)) => {
    const resolved = typeof next === "function" ? (next as (current: T) => T)(value) : next;
    const saved = writeStoredRaw(key, serialize(resolved));
    setUnsaved(saved ? null : { raw, value: resolved });
  }, [key, serialize, raw, value]);

  return [value, setValue];
}

/**
 * قيمة تعتمد على العميل فقط (تاريخ اليوم مثلاً). أثناء SSR وhydration تُعاد `server`.
 * يجب أن تُعيد `read` قيمة primitive، وإلا ستتكرر إعادة العرض بلا نهاية.
 */
export function useClientValue<T extends string | number | boolean | null>(read: () => T, server: T): T {
  return useSyncExternalStore(noopSubscribe, read, () => server);
}
