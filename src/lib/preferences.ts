// تفضيلات سكينة المحفوظة محلياً. المفتاح ثابت لأنه موجود في بيانات المستخدمين القديمة.
export const PREFERENCES_KEY = "sakina.preferences.v1";

export type Preferences = { dark: boolean; madhhab: string };

export const DEFAULT_PREFERENCES: Preferences = { dark: false, madhhab: "shafii" };

export function parsePreferences(raw: string | null): Preferences {
  if (!raw) return DEFAULT_PREFERENCES;
  try {
    const saved = JSON.parse(raw);
    return {
      dark: typeof saved?.dark === "boolean" ? saved.dark : false,
      madhhab: typeof saved?.madhhab === "string" ? saved.madhhab : "shafii",
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function serializePreferences(value: Preferences): string {
  return JSON.stringify(value);
}

export function isDarkPreference(raw: string | null): boolean {
  return parsePreferences(raw).dark;
}

// يُضبط قبل أول رسم عبر <head>، حتى لا يظهر الوضع الفاتح لحظة ثم يتحول إلى الداكن.
// يقرأ المفتاح نفسه ويكتب السمة على <html>، ويعمل بصمت عند تعذر التخزين.
export const THEME_BOOT_SCRIPT = `(function(){var t="light";try{var r=localStorage.getItem(${JSON.stringify(PREFERENCES_KEY)});if(r){var p=JSON.parse(r);if(p&&p.dark===true)t="dark";}}catch(e){}document.documentElement.setAttribute("data-theme",t);})();`;
