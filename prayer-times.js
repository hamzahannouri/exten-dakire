// ============================================================
//  أوقات الصلاة عبر Aladhan API (بلا مفتاح)
//  method=21 = المغرب (وزارة الأوقاف)
// ============================================================
const PRAYER_ORDER = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
const PRAYER_AR = {
  Fajr: "الفجر",
  Sunrise: "الشروق",
  Dhuhr: "الظهر",
  Asr: "العصر",
  Maghrib: "المغرب",
  Isha: "العشاء"
};

function prayerTodayKey() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// جلب الأوقات من API (كيتنادى من الـ background)
async function fetchPrayerTimes(city, country, method) {
  const url =
    "https://api.aladhan.com/v1/timingsByCity?city=" +
    encodeURIComponent(city) +
    "&country=" +
    encodeURIComponent(country) +
    "&method=" +
    (method || 21);
  const res = await fetch(url);
  if (!res.ok) throw new Error("prayer fetch failed");
  const json = await res.json();
  const t = json.data.timings;
  const clean = {};
  ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"].forEach((k) => {
    clean[k] = (t[k] || "").slice(0, 5); // "HH:MM"
  });
  const data = { date: prayerTodayKey(), city, country, timings: clean };
  await chrome.storage.local.set({ prayer: data });
  return data;
}

// قراءة الأوقات المحفوظة (من الصفحات)
async function getStoredPrayer() {
  const { prayer } = await chrome.storage.local.get("prayer");
  return prayer || null;
}

// إضافة دقائق لوقت "HH:MM"
function addMinutes(hhmm, mins) {
  const [h, m] = hhmm.split(":").map(Number);
  const total = h * 60 + m + mins;
  const nh = Math.floor(((total % 1440) + 1440) % 1440 / 60);
  const nm = ((total % 60) + 60) % 60;
  const p = (n) => String(n).padStart(2, "0");
  return `${p(nh)}:${p(nm)}`;
}

// الصلاة القادمة + الوقت الباقي
function nextPrayer(timings) {
  const now = new Date();
  const cur = now.getHours() * 60 + now.getMinutes();
  for (const k of PRAYER_ORDER) {
    if (!timings[k]) continue;
    const [h, m] = timings[k].split(":").map(Number);
    const t = h * 60 + m;
    if (t > cur) return { name: k, ar: PRAYER_AR[k], time: timings[k], inMin: t - cur };
  }
  // عدّاو كاع الصلوات → الفجر ديال غدا
  if (timings.Fajr) {
    const [h, m] = timings.Fajr.split(":").map(Number);
    return { name: "Fajr", ar: PRAYER_AR.Fajr, time: timings.Fajr, inMin: 1440 - cur + h * 60 + m };
  }
  return null;
}

if (typeof self !== "undefined") {
  self.fetchPrayerTimes = fetchPrayerTimes;
  self.addMinutes = addMinutes;
}
