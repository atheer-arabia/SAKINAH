"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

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

function localDateKey() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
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

export default function PrayerPage() {
  const [method, setMethod] = useState("3");
  const [times, setTimes] = useState<PrayerTimes | null>(null);
  const [hijriDate, setHijriDate] = useState("");
  const [gregorianDate, setGregorianDate] = useState("");
  const [timezone, setTimezone] = useState("");
  const [methodName, setMethodName] = useState("");
  const [bearing, setBearing] = useState<number | null>(null);
  const [heading, setHeading] = useState<number | null>(null);
  const [compassStatus, setCompassStatus] = useState("لم يتم تشغيل البوصلة بعد");
  const [compassEnabled, setCompassEnabled] = useState(false);
  const [locationLabel, setLocationLabel] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [notificationEnabled, setNotificationEnabled] = useState(false);
  const [nextPrayer, setNextPrayer] = useState<{ label: string; time: string; remaining: string } | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PRAYER_CACHE_KEY);
      if (!raw) return;
      const cached = JSON.parse(raw) as { date?: string; timings?: PrayerTimes; hijriDate?: string; gregorianDate?: string; timezone?: string; methodName?: string; method?: string };
      if (cached.date !== localDateKey() || !cached.timings?.Fajr || !cached.timings?.Maghrib) return;
      setTimes(cached.timings);
      setHijriDate(cached.hijriDate ?? "");
      setGregorianDate(cached.gregorianDate ?? "");
      setTimezone(cached.timezone ?? "");
      setMethodName(cached.methodName ?? "");
      if (cached.method) setMethod(cached.method);
      setLocationLabel("مواقيت محفوظة لهذا اليوم على هذا الجهاز");
    } catch {
      // تجاهل النسخة المحلية غير الصالحة.
    }
  }, []);

  useEffect(() => {
    if (!times) {
      setNextPrayer(null);
      return;
    }
    let lastNotified = "";
    const update = () => {
      const now = new Date();
      const upcoming = prayerNames
        .filter((prayer) => prayer.key !== "Sunrise")
        .map((prayer) => {
          const match = times[prayer.key].match(/^(\d{1,2}):(\d{2})/);
          if (!match) return null;
          const date = new Date(now);
          date.setHours(Number(match[1]), Number(match[2]), 0, 0);
          if (date.getTime() <= now.getTime()) date.setDate(date.getDate() + 1);
          return { label: prayer.label, time: times[prayer.key].slice(0, 5), date, key: prayer.key };
        })
        .filter((item): item is { label: string; time: string; date: Date; key: keyof PrayerTimes } => item !== null)
        .sort((a, b) => a.date.getTime() - b.date.getTime())[0];
      if (!upcoming) return;
      const secondsLeft = Math.max(0, Math.floor((upcoming.date.getTime() - now.getTime()) / 1000));
      const hours = Math.floor(secondsLeft / 3600);
      const minutes = Math.floor((secondsLeft % 3600) / 60);
      const seconds = secondsLeft % 60;
      setNextPrayer({
        label: upcoming.label,
        time: upcoming.time,
        remaining: [hours, minutes, seconds].map((part) => String(part).padStart(2, "0")).join(":"),
      });
      const currentPrayer = prayerNames.find((prayer) =>
        prayer.key !== "Sunrise" &&
        times[prayer.key].slice(0, 5) === `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
      );
      const currentKey = currentPrayer ? `${now.toDateString()}-${currentPrayer.key}` : "";
      if (notificationEnabled && currentPrayer && Notification.permission === "granted" && lastNotified !== currentKey) {
        new Notification(`حان الآن وقت صلاة ${currentPrayer.label}`, { body: "حافظ على صلاتك، جعلها الله قرة عينك." });
        lastNotified = currentKey;
      }
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [times, notificationEnabled]);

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
      setTimes(json.data.timings);
      setGregorianDate(nextGregorianDate);
      setHijriDate(nextHijriDate);
      setTimezone(nextTimezone);
      setMethodName(nextMethodName);
      try {
        localStorage.setItem(PRAYER_CACHE_KEY, JSON.stringify({
          date: localDateKey(),
          timings: json.data.timings,
          hijriDate: nextHijriDate,
          gregorianDate: nextGregorianDate,
          timezone: nextTimezone,
          methodName: nextMethodName,
          method,
          savedAt: new Date().toISOString(),
        }));
      } catch {
        // تبقى المواقيت متاحة في الصفحة الحالية حتى إن تعذر التخزين.
      }
      setBearing(qiblaBearing(latitude, longitude));
      setLocationLabel("الموقع الذي سمحت للتطبيق باستخدامه");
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
    <main dir="rtl" className="mx-auto min-h-screen w-full max-w-3xl px-4 py-8 text-[#24372d]">
      <Link href="/worship" className="text-sm font-semibold text-[#718176] hover:text-[#315c43]">← العودة إلى العبادات</Link>
      <header className="mb-7 mt-8">
        <p className="mb-2 text-sm font-medium text-[#8b9b70]">سَكِينَة · صلاتك وطمأنينتك</p>
        <h1 className="text-3xl font-bold">مواقيت الصلاة والقبلة</h1>
        <p className="mt-2 text-sm leading-7 text-[#718176]">اعرض المواقيت واتجاه القبلة وفق إحداثيات موقعك، بعد منح إذن الموقع.</p>
      </header>

      <section className="rounded-3xl border border-[#e1e9df] bg-white p-5 shadow-sm">
        <label htmlFor="calculation-method" className="mb-2 block text-sm font-semibold">طريقة حساب المواقيت</label>
        <select id="calculation-method" value={method} onChange={(event) => setMethod(event.target.value)} className="w-full rounded-xl border border-[#dce5d9] bg-white p-3 text-sm text-[#24372d]">
          <option value="3">رابطة العالم الإسلامي</option>
          <option value="4">أم القرى</option>
          <option value="5">الهيئة المصرية العامة للمساحة</option>
          <option value="2">الجمعية الإسلامية لأمريكا الشمالية</option>
          <option value="13">رئاسة الشؤون الدينية التركية</option>
        </select>
        <p className="mt-2 text-xs leading-6 text-[#849187]">قد تختلف المواقيت بين طرق الحساب والجهات المحلية. اختر الطريقة المعتمدة في منطقتك عند توفرها.</p>
        <button type="button" onClick={detectLocation} disabled={loading} className="mt-4 w-full rounded-xl bg-[#315c43] px-4 py-3 font-semibold text-white transition hover:bg-[#244a34] disabled:opacity-60">
          {loading ? "جارٍ تحديد الموقع وجلب البيانات..." : times ? "تحديث الموقع والمواقيت" : "تحديد موقعي وعرض المواقيت"}
        </button>
        {locationLabel && <p className="mt-2 text-xs leading-6 text-[#718176]">{locationLabel}</p>}
        {error && <p role="alert" className="mt-3 rounded-xl bg-[#fff1ed] p-3 text-sm leading-6 text-[#9b4434]">{error}</p>}
      </section>

      {times && (
        <>
          <section className="mt-5 rounded-3xl border border-[#d9e6d6] bg-[#f4f8f1] p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[#718176]">الصلاة القادمة</p>
                <h2 className="mt-1 text-2xl font-bold text-[#315c43]">{nextPrayer?.label ?? "—"}</h2>
                <p className="mt-1 text-sm text-[#718176]">موعدها {nextPrayer?.time ?? "—"}</p>
              </div>
              <div className="rounded-2xl bg-white px-4 py-3 text-center">
                <p className="text-xs text-[#849187]">الوقت المتبقي</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-[#315c43]">{nextPrayer?.remaining ?? "--:--:--"}</p>
              </div>
            </div>
            <button type="button" onClick={enablePrayerNotifications} disabled={notificationEnabled} className="mt-4 w-full rounded-xl border border-[#b9cdb7] bg-white px-4 py-3 text-sm font-semibold text-[#315c43] transition hover:bg-[#edf3eb] disabled:opacity-60">
              {notificationEnabled ? "إشعارات الصلاة مفعّلة أثناء فتح الصفحة" : "تفعيل إشعار وقت الصلاة"}
            </button>
            <p className="mt-2 text-xs leading-6 text-[#849187]">الإشعار يعمل ما دامت صفحة سكينة مفتوحة في المتصفح. إغلاق الصفحة أو إيقاف المتصفح يمنع التنبيه؛ هذه ليست منبّهات خلفية مضمونة.</p>
          </section>

          <section className="mt-5 rounded-3xl border border-[#e1e9df] bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-bold">مواقيت اليوم</h2>
                <p className="mt-1 text-xs text-[#849187]">{gregorianDate} · {hijriDate}</p>
              </div>
              <span className="rounded-full bg-[#edf3eb] px-3 py-1 text-xs text-[#55765b]">{timezone}</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {prayerNames.map((prayer) => (
                <div key={prayer.key} className="rounded-2xl bg-[#f5f7f2] p-4">
                  <p className="text-sm text-[#718176]">{prayer.label}</p>
                  <p className="mt-2 text-xl font-bold tabular-nums text-[#315c43]">{times[prayer.key]}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs leading-6 text-[#849187]">طريقة الحساب: {methodName}. المواقيت مقدّمة من خدمة AlAdhan، ويُستحسن مطابقتها مع تقويم المسجد المحلي.</p>
          </section>

          {bearing !== null && (
            <section className="mt-5 rounded-3xl border border-[#e1e9df] bg-white p-5 text-center shadow-sm">
              <h2 className="font-bold">بوصلة القبلة</h2>
              <p className="mt-2 text-sm leading-6 text-[#718176]">فعّل مستشعر الاتجاه ليشير السهم إلى القبلة أثناء تدوير الهاتف.</p>
              <button type="button" onClick={enableCompass} className="mt-3 rounded-xl bg-[#315c43] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#244a34]">
                {compassEnabled ? "إعادة تفعيل البوصلة" : "تشغيل البوصلة"}
              </button>
              <p aria-live="polite" className="mt-3 text-xs text-[#849187]">{compassStatus}</p>
              <div className="relative mx-auto mt-5 flex h-64 w-64 items-center justify-center rounded-full border-[10px] border-[#edf2e9] bg-[#f8faf6] shadow-inner">
                <div className="absolute inset-0 transition-transform duration-200" style={{ transform: `rotate(${heading === null ? 0 : -heading}deg)` }}>
                  <span className="absolute left-1/2 top-2 -translate-x-1/2 text-sm font-black text-[#315c43]">شمال N</span>
                  <span className="absolute bottom-2 left-1/2 -translate-x-1/2 text-xs font-semibold text-[#718176]">جنوب S</span>
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#718176]">شرق E</span>
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#718176]">غرب W</span>
                  <div className="absolute left-1/2 top-1/2 h-[88%] w-px -translate-x-1/2 -translate-y-1/2 bg-[#dbe4d9]" />
                  <div className="absolute left-1/2 top-1/2 h-px w-[88%] -translate-x-1/2 -translate-y-1/2 bg-[#dbe4d9]" />
                </div>
                <div className="absolute inset-0" style={{ transform: `rotate(${heading === null ? bearing : bearing - heading}deg)` }}>
                  <div className="absolute left-1/2 top-5 flex -translate-x-1/2 flex-col items-center">
                    <span className="text-xs font-bold text-[#9a762f]">القبلة</span>
                    <span className="mt-1 h-0 w-0 border-x-[11px] border-b-[27px] border-x-transparent border-b-[#b28b42]" />
                  </div>
                </div>
                <div className="z-10 flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-[#315c43] text-3xl text-[#f0dfae] shadow-md">۞</div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#f5f7f2] p-3">
                  <p className="text-xs text-[#849187]">زاوية القبلة من الشمال</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-[#315c43]">{bearing.toFixed(1)}°</p>
                </div>
                <div className="rounded-xl bg-[#f5f7f2] p-3">
                  <p className="text-xs text-[#849187]">اتجاه الهاتف</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-[#315c43]">{heading === null ? "—" : `${heading.toFixed(0)}°`}</p>
                </div>
              </div>
              <p className="mt-3 text-xs leading-6 text-[#849187]">
                {heading === null
                  ? "قبل تشغيل المستشعر، يظهر سهم القبلة نسبةً إلى الشمال. بعد التشغيل يدور القرص مع الهاتف ويبقى سهم القبلة في اتجاهها."
                  : `وجّه أعلى الهاتف نحو السهم الذهبي. الزاوية المتبقية: ${((bearing - heading + 360) % 360).toFixed(1)}° من اتجاه الشمال.`}
              </p>
              <p className="mt-2 text-[11px] leading-5 text-[#a0aaa0]">دقة البوصلة تعتمد على مستشعر جهازك ومعايرته، وقد تتأثر بالمغناطيس والمعادن. استخدمها كدليل تقريبي وتحقق من الاتجاه عند الشك.</p>
            </section>
          )}
        </>
      )}
      <p className="mt-6 text-center text-xs leading-6 text-[#9aa59a]">لا يُرسل التطبيق موقعك إلا عند ضغطك على زر تحديد الموقع. لا يتم حفظ الإحداثيات في حساب أو تخزينها محلياً.</p>
    </main>
  );
}
