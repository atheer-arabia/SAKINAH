"use client";

import Link from "next/link";
import { ThemeToggle } from "@/components/theme";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useClientValue, useStoredRaw, writeStoredRaw } from "../../lib/browser-state";
import { updateWorshipRecord, useWorshipRecord } from "../../lib/worship-store";
import { PRAYER_IDS, PRAYER_LABELS, setPrayer, summarizeDay, type PrayerId } from "../../lib/worship-record";

type PrayerTimes = {
  Fajr: string;
  Sunrise: string;
  Dhuhr: string;
  Asr: string;
  Maghrib: string;
  Isha: string;
};

type CompassEvent = DeviceOrientationEvent & { webkitCompassHeading?: number; webkitCompassAccuracy?: number };
type CompassPermission = { requestPermission?: () => Promise<"granted" | "denied"> };

type PrayerResponse = {
  data?: {
    timings?: PrayerTimes;
    date?: { readable?: string; hijri?: { date?: string; month?: { ar?: string } } };
    meta?: { timezone?: string; method?: { name?: string } };
  };
  code?: number;
  status?: string;
};

const PRAYER_CACHE_KEY = "sakina.prayer-times.v1";

type PrayerRecord = {
  date: string;
  timings: PrayerTimes;
  hijriDate: string;
  gregorianDate: string;
  timezone: string;
  methodName: string;
  method?: string;
};

function localDateKey() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

// يُرجع النسخة المحفوظة إن كانت صالحة، وإلا null (تُتجاهل النسخة التالفة).
function parseCachedPrayer(raw: string | null): PrayerRecord | null {
  if (!raw) return null;
  try {
    const cached = JSON.parse(raw) as Partial<PrayerRecord>;
    if (typeof cached.date !== "string" || !cached.timings?.Fajr || !cached.timings?.Maghrib) return null;
    return {
      date: cached.date,
      timings: cached.timings,
      hijriDate: cached.hijriDate ?? "",
      gregorianDate: cached.gregorianDate ?? "",
      timezone: cached.timezone ?? "",
      methodName: cached.methodName ?? "",
      method: cached.method,
    };
  } catch {
    return null;
  }
}

const prayerNames: { key: keyof PrayerTimes; label: string }[] = [
  { key: "Fajr", label: "الفجر" },
  { key: "Sunrise", label: "الشروق" },
  { key: "Dhuhr", label: "الظهر" },
  { key: "Asr", label: "العصر" },
  { key: "Maghrib", label: "المغرب" },
  { key: "Isha", label: "العشاء" },
];

function qiblaBearing(latitude: number, longitude: number) {
  const kaabaLat = (21.4225 * Math.PI) / 180;
  const kaabaLon = (39.8262 * Math.PI) / 180;
  const lat = (latitude * Math.PI) / 180;
  const deltaLon = kaabaLon - (longitude * Math.PI) / 180;
  const y = Math.sin(deltaLon);
  const x = Math.cos(lat) * Math.tan(kaabaLat) - Math.sin(lat) * Math.cos(deltaLon);
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

// الساعة بدقة الثانية كقيمة خارجية، لتُحسب الصلاة القادمة من الوقت الحالي دون ضبط حالة داخل effect.
function subscribeToClock(onTick: () => void) {
  const timer = window.setInterval(onTick, 1000);
  return () => window.clearInterval(timer);
}

function readClockSecond() {
  return Math.floor(Date.now() / 1000);
}

function nextPrayerAt(times: PrayerTimes, now: Date) {
  const upcoming = prayerNames
    .filter((prayer) => prayer.key !== "Sunrise")
    .map((prayer) => {
      const match = times[prayer.key].match(/^(\d{1,2}):(\d{2})/);
      if (!match) return null;
      const date = new Date(now);
      date.setHours(Number(match[1]), Number(match[2]), 0, 0);
      if (date.getTime() <= now.getTime()) date.setDate(date.getDate() + 1);
      return { label: prayer.label, time: times[prayer.key].slice(0, 5), date };
    })
    .filter((item): item is { label: string; time: string; date: Date } => item !== null)
    .sort((a, b) => a.date.getTime() - b.date.getTime())[0];
  if (!upcoming) return null;
  const secondsLeft = Math.max(0, Math.floor((upcoming.date.getTime() - now.getTime()) / 1000));
  const hours = Math.floor(secondsLeft / 3600);
  const minutes = Math.floor((secondsLeft % 3600) / 60);
  const seconds = secondsLeft % 60;
  return {
    label: upcoming.label,
    time: upcoming.time,
    remaining: [hours, minutes, seconds].map((part) => String(part).padStart(2, "0")).join(":"),
  };
}

export default function PrayerPage() {
  // المواقيت المحفوظة تُعتبر صالحة لهذا اليوم فقط. وتُحسب من التخزين، لا من setState داخل effect.
  const todayKey = useClientValue(localDateKey, "");
  const cachedRaw = useStoredRaw(PRAYER_CACHE_KEY);
  const worshipRecord = useWorshipRecord();
  const dayKey = useClientValue(localDateKey, "");
  const prayerSummary = summarizeDay(worshipRecord, dayKey);

  function setPrayerDone(id: PrayerId, done: boolean) {
    if (!dayKey) return;
    updateWorshipRecord((current) => setPrayer(current, dayKey, id, done));
  }
  const cachedToday = useMemo(() => {
    const cached = parseCachedPrayer(cachedRaw);
    return cached && cached.date === todayKey ? cached : null;
  }, [cachedRaw, todayKey]);
  // نتيجة الجلب في هذه الجلسة، وهي تُكتب أيضاً في التخزين.
  const [fetched, setFetched] = useState<PrayerRecord | null>(null);
  const record = fetched ?? cachedToday;
  const times = record?.timings ?? null;
  const hijriDate = record?.hijriDate ?? "";
  const gregorianDate = record?.gregorianDate ?? "";
  const timezone = record?.timezone ?? "";
  const methodName = record?.methodName ?? "";
  const [methodChoice, setMethodChoice] = useState<string | null>(null);
  const method = methodChoice ?? cachedToday?.method ?? "3";
  const [bearing, setBearing] = useState<number | null>(null);
  const [heading, setHeading] = useState<number | null>(null);
  const [compassStatus, setCompassStatus] = useState("لم يتم تشغيل البوصلة بعد");
  const [compassEnabled, setCompassEnabled] = useState(false);
  const [locationNote, setLocationNote] = useState<string | null>(null);
  const locationLabel = locationNote ?? (cachedToday ? "مواقيت محفوظة لهذا اليوم على هذا الجهاز" : "");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [notificationEnabled, setNotificationEnabled] = useState(false);
  // لا تُعرض الصلاة القادمة إلا مع مواقيت صالحة لهذا اليوم.
  const clockSecond = useSyncExternalStore(subscribeToClock, readClockSecond, () => 0);
  const visibleNext = useMemo(
    () => (times ? nextPrayerAt(times, new Date(clockSecond * 1000)) : null),
    [times, clockSecond],
  );
  const lastNotifiedRef = useRef("");

  useEffect(() => {
    if (!times || !notificationEnabled) return;
    const now = new Date(clockSecond * 1000);
    const currentPrayer = prayerNames.find((prayer) =>
      prayer.key !== "Sunrise" &&
      times[prayer.key].slice(0, 5) === `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
    );
    const currentKey = currentPrayer ? `${now.toDateString()}-${currentPrayer.key}` : "";
    if (currentPrayer && Notification.permission === "granted" && lastNotifiedRef.current !== currentKey) {
      new Notification(`حان الآن وقت صلاة ${currentPrayer.label}`, { body: "حافظ على صلاتك، جعلها الله قرة عينك." });
      lastNotifiedRef.current = currentKey;
    }
  }, [clockSecond, times, notificationEnabled]);

  async function enablePrayerNotifications() {
    if (!("Notification" in window)) {
      setError("هذا المتصفح لا يدعم إشعارات النظام.");
      return;
    }
    const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (permission === "granted") {
      setNotificationEnabled(true);
      setError("");
    } else {
      setError("لم يُسمح بالإشعارات. يمكنك تفعيلها من إعدادات المتصفح.");
    }
  }

  useEffect(() => {
    if (!compassEnabled) return;
    const handleOrientation = (event: Event) => {
      const orientation = event as CompassEvent;
      let value: number | null = null;
      if (typeof orientation.webkitCompassHeading === "number" && Number.isFinite(orientation.webkitCompassHeading)) {
        value = orientation.webkitCompassHeading;
      } else if (orientation.absolute && typeof orientation.alpha === "number" && Number.isFinite(orientation.alpha)) {
        value = (360 - orientation.alpha + 360) % 360;
      }
      if (value !== null) {
        setHeading(value);
        setCompassStatus("البوصلة تعمل — حرّك الهاتف ببطء حتى تستقر القراءة");
      }
    };

    window.addEventListener("deviceorientationabsolute", handleOrientation as EventListener, true);
    window.addEventListener("deviceorientation", handleOrientation as EventListener, true);
    return () => {
      window.removeEventListener("deviceorientationabsolute", handleOrientation as EventListener, true);
      window.removeEventListener("deviceorientation", handleOrientation as EventListener, true);
    };
  }, [compassEnabled]);

  async function enableCompass() {
    setCompassStatus("جارٍ تفعيل مستشعر الاتجاه...");
    try {
      const orientationConstructor = DeviceOrientationEvent as typeof DeviceOrientationEvent & CompassPermission;
      if (typeof orientationConstructor.requestPermission === "function") {
        const permission = await orientationConstructor.requestPermission();
        if (permission !== "granted") {
          setCompassStatus("لم يُمنح إذن مستشعر الاتجاه. يمكنك السماح به من إعدادات المتصفح.");
          return;
        }
      }
      setHeading(null);
      setCompassEnabled(true);
      setCompassStatus("بانتظار قراءة المستشعر...");
    } catch {
      setCompassStatus("تعذر تشغيل البوصلة. تحقق من أذونات المستشعر واستخدم اتصالاً آمناً HTTPS.");
    }
  }

  const loadPrayerData = useCallback(async (latitude: number, longitude: number) => {
    setLoading(true);
    setError("");
    try {
      const url = new URL("https://api.aladhan.com/v1/timings");
      url.searchParams.set("latitude", String(latitude));
      url.searchParams.set("longitude", String(longitude));
      url.searchParams.set("method", method);
      const response = await fetch(url.toString());
      if (!response.ok) throw new Error("تعذر جلب مواقيت الصلاة من المصدر.");
      const json = (await response.json()) as PrayerResponse;
      if (!json.data?.timings) throw new Error("لم تصل بيانات مواقيت الصلاة بشكل صحيح.");
      const nextHijriDate = [json.data.date?.hijri?.date, json.data.date?.hijri?.month?.ar].filter(Boolean).join(" ");
      const nextGregorianDate = json.data.date?.readable ?? "";
      const nextTimezone = json.data.meta?.timezone ?? "";
      const nextMethodName = json.data.meta?.method?.name ?? "";
      const date = localDateKey();
      setFetched({
        date,
        timings: json.data.timings,
        hijriDate: nextHijriDate,
        gregorianDate: nextGregorianDate,
        timezone: nextTimezone,
        methodName: nextMethodName,
        method,
      });
      // إن تعذّر التخزين تبقى المواقيت ظاهرة في الصفحة الحالية، لأن النتيجة محفوظة في `fetched`.
      writeStoredRaw(PRAYER_CACHE_KEY, JSON.stringify({
        date,
        timings: json.data.timings,
        hijriDate: nextHijriDate,
        gregorianDate: nextGregorianDate,
        timezone: nextTimezone,
        methodName: nextMethodName,
        method,
        savedAt: new Date().toISOString(),
      }));
      setBearing(qiblaBearing(latitude, longitude));
      setLocationNote("الموقع الذي سمحت للتطبيق باستخدامه");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "حدث خطأ غير متوقع.");
    } finally {
      setLoading(false);
    }
  }, [method]);

  function detectLocation() {
    setError("");
    if (!navigator.geolocation) {
      setError("المتصفح لا يدعم تحديد الموقع. جرّب متصفحاً حديثاً.");
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        void loadPrayerData(position.coords.latitude, position.coords.longitude);
      },
      (geoError) => {
        setLoading(false);
        setError(
          geoError.code === geoError.PERMISSION_DENIED
            ? "لم تمنح إذن الموقع. اسمح به من إعدادات المتصفح ثم أعد المحاولة."
            : geoError.code === geoError.TIMEOUT
              ? "استغرق تحديد الموقع وقتاً طويلاً. أعد المحاولة."
              : "تعذر تحديد موقعك حالياً. تحقق من تفعيل خدمة الموقع."
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 300000 }
    );
  }

  return (
    <main dir="rtl" className="mx-auto min-h-screen w-full max-w-3xl px-4 py-8 text-[#1d3027]">
      <div className="flex items-center justify-between gap-3">
        <Link href="/worship" className="text-sm font-semibold text-[#5d6b61] hover:text-[#174c38]">← العودة إلى العبادات</Link>
        <ThemeToggle />
      </div>
      <header className="mb-7 mt-8">
        <p className="mb-2 text-sm font-medium text-[#606b4d]">سَكِينَة · صلاتك وطمأنينتك</p>
        <h1 className="text-3xl font-bold">مواقيت الصلاة والقبلة</h1>
        <p className="mt-2 text-sm leading-7 text-[#5d6b61]">اعرض المواقيت واتجاه القبلة وفق إحداثيات موقعك، بعد منح إذن الموقع.</p>
      </header>

      <section className="mb-5 rounded-3xl border border-[#e1e7dd] bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-bold">صلواتي اليوم</h2>
          <span className="text-xs font-semibold text-[#174c38]">{prayerSummary.prayersDone} من {prayerSummary.prayersTotal}</span>
        </div>
        <p className="mt-1 text-xs leading-6 text-[#5d6b61]">سجّل الصلوات التي أدّيتها اليوم، وتظهر تلقائياً في رحلتي. هذه العلامات للتنظيم فقط، ولا تحكم على قبول الصلاة.</p>
        <div className="mt-4 grid grid-cols-5 gap-2">
          {PRAYER_IDS.map((id) => {
            const done = prayerSummary.prayers[id];
            return (
              <label key={id} className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border p-2 text-center text-xs font-semibold ${done ? "border-[#174c38] bg-[#174c38] text-white" : "border-[#e1e7dd] bg-[#f7f9f5] text-[#4d6456]"}`}>
                <input
                  type="checkbox"
                  checked={done}
                  onChange={(event) => setPrayerDone(id, event.target.checked)}
                  aria-label={PRAYER_LABELS[id]}
                  className="h-4 w-4 accent-[#e8d49b]"
                />
                <span>{PRAYER_LABELS[id]}</span>
              </label>
            );
          })}
        </div>
      </section>

      <section className="rounded-3xl border border-[#e1e7dd] bg-white p-5 shadow-sm">
        <label htmlFor="calculation-method" className="mb-2 block text-sm font-semibold">طريقة حساب المواقيت</label>
        <select id="calculation-method" value={method} onChange={(event) => setMethodChoice(event.target.value)} className="w-full rounded-xl border border-[#e1e7dd] bg-white p-3 text-sm text-[#1d3027]">
          <option value="3">رابطة العالم الإسلامي</option>
          <option value="4">أم القرى</option>
          <option value="5">الهيئة المصرية العامة للمساحة</option>
          <option value="2">الجمعية الإسلامية لأمريكا الشمالية</option>
          <option value="13">رئاسة الشؤون الدينية التركية</option>
        </select>
        <p className="mt-2 text-xs leading-6 text-[#5d6b61]">قد تختلف المواقيت بين طرق الحساب والجهات المحلية. اختر الطريقة المعتمدة في منطقتك عند توفرها.</p>
        <button type="button" onClick={detectLocation} disabled={loading} className="mt-4 w-full rounded-xl bg-[#174c38] px-4 py-3 font-semibold text-white transition hover:bg-[#244a34] disabled:opacity-60">
          {loading ? "جارٍ تحديد الموقع وجلب البيانات..." : times ? "تحديث الموقع والمواقيت" : "تحديد موقعي وعرض المواقيت"}
        </button>
        {locationLabel && <p className="mt-2 text-xs leading-6 text-[#5d6b61]">{locationLabel}</p>}
        {error && <p role="alert" className="mt-3 rounded-xl bg-[#fff1ed] p-3 text-sm leading-6 text-[#9b4434]">{error}</p>}
      </section>

      {times && (
        <>
          <section className="mt-5 rounded-3xl border border-[#d9e6d6] bg-[#f4f8f1] p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[#5d6b61]">الصلاة القادمة</p>
                <h2 className="mt-1 text-2xl font-bold text-[#174c38]">{visibleNext?.label ?? "—"}</h2>
                <p className="mt-1 text-sm text-[#5d6b61]">موعدها {visibleNext?.time ?? "—"}</p>
              </div>
              <div className="rounded-2xl bg-white px-4 py-3 text-center">
                <p className="text-xs text-[#5d6b61]">الوقت المتبقي</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-[#174c38]">{visibleNext?.remaining ?? "--:--:--"}</p>
              </div>
            </div>
            <button type="button" onClick={enablePrayerNotifications} disabled={notificationEnabled} className="mt-4 w-full rounded-xl border border-[#b9cdb7] bg-white px-4 py-3 text-sm font-semibold text-[#174c38] transition hover:bg-[#edf3eb] disabled:opacity-60">
              {notificationEnabled ? "إشعارات الصلاة مفعّلة أثناء فتح الصفحة" : "تفعيل إشعار وقت الصلاة"}
            </button>
            <p className="mt-2 text-xs leading-6 text-[#5d6b61]">الإشعار يعمل ما دامت صفحة سكينة مفتوحة في المتصفح. إغلاق الصفحة أو إيقاف المتصفح يمنع التنبيه؛ هذه ليست منبّهات خلفية مضمونة.</p>
          </section>

          <section className="mt-5 rounded-3xl border border-[#e1e7dd] bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-bold">مواقيت اليوم</h2>
                <p className="mt-1 text-xs text-[#5d6b61]">{gregorianDate} · {hijriDate}</p>
              </div>
              <span className="rounded-full bg-[#edf3eb] px-3 py-1 text-xs text-[#506f56]">{timezone}</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {prayerNames.map((prayer) => (
                <div key={prayer.key} className="rounded-2xl bg-[#f5f6f0] p-4">
                  <p className="text-sm text-[#5d6b61]">{prayer.label}</p>
                  <p className="mt-2 text-xl font-bold tabular-nums text-[#174c38]">{times[prayer.key]}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs leading-6 text-[#5d6b61]">طريقة الحساب: {methodName}. المواقيت مقدّمة من خدمة AlAdhan، ويُستحسن مطابقتها مع تقويم المسجد المحلي.</p>
          </section>

          {bearing !== null && (
            <section className="mt-5 rounded-3xl border border-[#e1e7dd] bg-white p-5 text-center shadow-sm">
              <h2 className="font-bold">بوصلة القبلة</h2>
              <p className="mt-2 text-sm leading-6 text-[#5d6b61]">فعّل مستشعر الاتجاه ليشير السهم إلى القبلة أثناء تدوير الهاتف.</p>
              <button type="button" onClick={enableCompass} className="mt-3 rounded-xl bg-[#174c38] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#244a34]">
                {compassEnabled ? "إعادة تفعيل البوصلة" : "تشغيل البوصلة"}
              </button>
              <p aria-live="polite" className="mt-3 text-xs text-[#5d6b61]">{compassStatus}</p>
              <div className="relative mx-auto mt-5 flex h-64 w-64 items-center justify-center rounded-full border-[10px] border-[#edf2e9] bg-[#f8faf6] shadow-inner">
                <div className="absolute inset-0 transition-transform duration-200" style={{ transform: `rotate(${heading === null ? 0 : -heading}deg)` }}>
                  <span className="absolute left-1/2 top-2 -translate-x-1/2 text-sm font-black text-[#174c38]">شمال N</span>
                  <span className="absolute bottom-2 left-1/2 -translate-x-1/2 text-xs font-semibold text-[#5d6b61]">جنوب S</span>
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#5d6b61]">شرق E</span>
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#5d6b61]">غرب W</span>
                  <div className="absolute left-1/2 top-1/2 h-[88%] w-px -translate-x-1/2 -translate-y-1/2 bg-[#dbe4d9]" />
                  <div className="absolute left-1/2 top-1/2 h-px w-[88%] -translate-x-1/2 -translate-y-1/2 bg-[#dbe4d9]" />
                </div>
                <div className="absolute inset-0" style={{ transform: `rotate(${heading === null ? bearing : bearing - heading}deg)` }}>
                  <div className="absolute left-1/2 top-5 flex -translate-x-1/2 flex-col items-center">
                    <span className="text-xs font-bold text-[#816327]">القبلة</span>
                    <span className="mt-1 h-0 w-0 border-x-[11px] border-b-[27px] border-x-transparent border-b-[#b28b42]" />
                  </div>
                </div>
                <div className="z-10 flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-[#174c38] text-3xl text-[#f0dfae] shadow-md">۞</div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#f5f6f0] p-3">
                  <p className="text-xs text-[#5d6b61]">زاوية القبلة من الشمال</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-[#174c38]">{bearing.toFixed(1)}°</p>
                </div>
                <div className="rounded-xl bg-[#f5f6f0] p-3">
                  <p className="text-xs text-[#5d6b61]">اتجاه الهاتف</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-[#174c38]">{heading === null ? "—" : `${heading.toFixed(0)}°`}</p>
                </div>
              </div>
              <p className="mt-3 text-xs leading-6 text-[#5d6b61]">
                {heading === null
                  ? "قبل تشغيل المستشعر، يظهر سهم القبلة نسبةً إلى الشمال. بعد التشغيل يدور القرص مع الهاتف ويبقى سهم القبلة في اتجاهها."
                  : `وجّه أعلى الهاتف نحو السهم الذهبي. الزاوية المتبقية: ${((bearing - heading + 360) % 360).toFixed(1)}° من اتجاه الشمال.`}
              </p>
              <p className="mt-2 text-[11px] leading-5 text-[#636963]">دقة البوصلة تعتمد على مستشعر جهازك ومعايرته، وقد تتأثر بالمغناطيس والمعادن. استخدمها كدليل تقريبي وتحقق من الاتجاه عند الشك.</p>
            </section>
          )}
        </>
      )}
      <p className="mt-6 text-center text-xs leading-6 text-[#616861]">لا يُرسل التطبيق موقعك إلا عند ضغطك على زر تحديد الموقع. لا يتم حفظ الإحداثيات في حساب أو تخزينها محلياً.</p>
    </main>
  );
}
