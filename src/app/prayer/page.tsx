"use client";

import Link from "next/link";
import { useCallback, useState } from "react";

type PrayerTimes = {
  Fajr: string;
  Sunrise: string;
  Dhuhr: string;
  Asr: string;
  Maghrib: string;
  Isha: string;
};

type PrayerResponse = {
  data?: {
    timings?: PrayerTimes;
    date?: { readable?: string; hijri?: { date?: string; month?: { ar?: string } } };
    meta?: { timezone?: string; method?: { name?: string } };
  };
  code?: number;
  status?: string;
};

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
  const [locationLabel, setLocationLabel] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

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
      setTimes(json.data.timings);
      setGregorianDate(json.data.date?.readable ?? "");
      setHijriDate([json.data.date?.hijri?.date, json.data.date?.hijri?.month?.ar].filter(Boolean).join(" "));
      setTimezone(json.data.meta?.timezone ?? "");
      setMethodName(json.data.meta?.method?.name ?? "");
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
        {error && <p role="alert" className="mt-3 rounded-xl bg-[#fff1ed] p-3 text-sm leading-6 text-[#9b4434]">{error}</p>}
      </section>

      {times && (
        <>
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
              <h2 className="font-bold">اتجاه القبلة</h2>
              <p className="mt-2 text-sm text-[#718176]">الاتجاه محسوب من الشمال الجغرافي، وليس بوصلة حية.</p>
              <div className="relative mx-auto mt-5 flex h-56 w-56 items-center justify-center rounded-full border-[10px] border-[#edf2e9] bg-[#f8faf6]">
                <span className="absolute top-2 text-xs font-bold text-[#718176]">شمال</span>
                <span className="absolute bottom-2 text-xs text-[#718176]">جنوب</span>
                <span className="absolute right-2 text-xs text-[#718176]">شرق</span>
                <span className="absolute left-2 text-xs text-[#718176]">غرب</span>
                <div className="absolute h-40 w-px bg-[#dbe4d9]" />
                <div className="absolute h-px w-40 bg-[#dbe4d9]" />
                <div className="relative flex h-36 w-36 items-center justify-center rounded-full border border-[#dce5d9] bg-white">
                  <div className="absolute h-28 w-1 origin-center rounded-full bg-[#d5c28d]" style={{ transform: `rotate(${bearing}deg) translateY(-14px)` }} />
                  <span className="z-10 flex h-12 w-12 items-center justify-center rounded-full bg-[#315c43] text-2xl text-[#f0dfae]">۞</span>
                </div>
              </div>
              <p className="mt-4 text-2xl font-bold tabular-nums text-[#315c43]">{bearing.toFixed(1)}°</p>
              <p className="mt-1 text-xs text-[#849187]">زاوية القبلة باتجاه عقارب الساعة من الشمال</p>
            </section>
          )}
        </>
      )}
      <p className="mt-6 text-center text-xs leading-6 text-[#9aa59a]">لا يُرسل التطبيق موقعك إلا عند ضغطك على زر تحديد الموقع. لا يتم حفظ الإحداثيات في حساب أو تخزينها محلياً.</p>
    </main>
  );
}
