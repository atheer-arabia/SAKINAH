"use client";

import { useEffect } from "react";
import { LOCAL_CHANGE_EVENT, readStoredRaw, useStoredState } from "@/lib/browser-state";
import { PREFERENCES_KEY, isDarkPreference, parsePreferences, serializePreferences } from "@/lib/preferences";

// يطبّق السمة على <html> لكل التطبيق، ويتابع التغيير من هذا التبويب ومن التبويبات الأخرى.
// لا يكتب حالة React، بل يضبط السمة مباشرة بعد الرسم.
export function ThemeSync() {
  useEffect(() => {
    const apply = () => {
      document.documentElement.setAttribute("data-theme", isDarkPreference(readStoredRaw(PREFERENCES_KEY)) ? "dark" : "light");
    };
    apply();
    window.addEventListener(LOCAL_CHANGE_EVENT, apply);
    window.addEventListener("storage", apply);
    return () => {
      window.removeEventListener(LOCAL_CHANGE_EVENT, apply);
      window.removeEventListener("storage", apply);
    };
  }, []);
  return null;
}

function SunIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4m11.4-11.4 1.4-1.4" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round">
      <path d="M20.2 15.4A8.5 8.5 0 0 1 8.6 3.8 8.7 8.7 0 1 0 20.2 15.4Z" />
    </svg>
  );
}

// زر تبديل الوضع. يحفظ الاختيار في المفتاح نفسه مع الحفاظ على بقية التفضيلات (المذهب).
export function ThemeToggle() {
  const [preferences, setPreferences] = useStoredState(PREFERENCES_KEY, parsePreferences, serializePreferences);
  const dark = preferences.dark;
  return (
    <button
      type="button"
      onClick={() => setPreferences((current) => ({ ...current, dark: !current.dark }))}
      aria-label="تغيير المظهر"
      aria-pressed={dark}
      title={dark ? "التبديل إلى الوضع الفاتح" : "التبديل إلى الوضع الداكن"}
      className="water-button flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
    >
      {dark ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}
