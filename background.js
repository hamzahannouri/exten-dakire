// Service Worker - الإشعارات + الـ alarms + أوقات الصلاة
importScripts("data.js", "prayer-times.js");

const RANDOM_ALARM = "azkar-random";
const SABAH_ALARM = "azkar-sabah";
const MASA_ALARM = "azkar-masa";
const PRAYER_ALARM = "azkar-prayer-fetch";
const ADHAN_PREFIX = "adhan-";

// أنماط الأذان المتوفرة
const ADHAN_FILES = ["azan1", "azan3", "azan4", "azan5", "azan6", "azan7", "azan8"];

// النمط الافتراضي حسب البلد
const COUNTRY_ADHAN = {
  Morocco: "azan7", Algeria: "azan7", Tunisia: "azan7", Mauritania: "azan7", Libya: "azan7",
  "Saudi Arabia": "azan1", Kuwait: "azan1", Qatar: "azan1", "United Arab Emirates": "azan1", Bahrain: "azan1", Oman: "azan1", Yemen: "azan1",
  Egypt: "azan4", Sudan: "azan4",
  Turkey: "azan5",
  Syria: "azan6", Palestine: "azan6", Jordan: "azan6", Lebanon: "azan6", Iraq: "azan6"
};

function adhanFileFor(style, country) {
  if (style && style !== "auto" && ADHAN_FILES.includes(style)) return style;
  return COUNTRY_ADHAN[country] || "azan1";
}

const DEFAULTS = {
  randomEnabled: true,
  intervalMinutes: 60,
  cats: ["ذكر", "دعاء", "آية", "حديث"],
  sabahEnabled: true,
  sabahTime: "06:30",
  masaEnabled: true,
  masaTime: "17:30",
  // أوقات الصلاة
  prayerEnabled: true,
  city: "Casablanca",
  country: "Morocco",
  method: 21,
  linkPrayer: true, // اربط الصباح بالفجر والمساء بالعصر
  sabahOffset: 30, // دقائق بعد الفجر
  masaOffset: 30, // دقائق بعد العصر
  // الأذان
  adhanEnabled: true,
  adhanStyle: "auto", // "auto" (حسب البلد) أو اسم ملف
  adhanVolume: 0.85
};

async function getSettings() {
  const stored = await chrome.storage.sync.get(DEFAULTS);
  return { ...DEFAULTS, ...stored };
}

function pickRandom(cats) {
  const pool = AZKAR.filter((a) => cats.includes(a.cat));
  const list = pool.length ? pool : AZKAR;
  return list[Math.floor(Math.random() * list.length)];
}

function nextOccurrence(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  const now = new Date();
  const next = new Date();
  next.setHours(h, m, 0, 0);
  if (next.getTime() <= now.getTime()) next.setDate(next.getDate() + 1);
  return next.getTime();
}

// نحسب وقت تذكير الصباح/المساء (إما ثابت أو مربوط بالصلاة)
async function reminderTime(period, s, prayer) {
  if (s.linkPrayer && prayer && prayer.timings) {
    if (period === "sabah" && prayer.timings.Fajr)
      return addMinutes(prayer.timings.Fajr, s.sabahOffset);
    if (period === "masa" && prayer.timings.Asr)
      return addMinutes(prayer.timings.Asr, s.masaOffset);
  }
  return period === "sabah" ? s.sabahTime : s.masaTime;
}

async function setupAlarms() {
  const s = await getSettings();
  const { prayer } = await chrome.storage.local.get("prayer");

  await chrome.alarms.clear(RANDOM_ALARM);
  await chrome.alarms.clear(SABAH_ALARM);
  await chrome.alarms.clear(MASA_ALARM);

  if (s.randomEnabled) {
    const min = Math.max(1, s.intervalMinutes);
    chrome.alarms.create(RANDOM_ALARM, { delayInMinutes: min, periodInMinutes: min });
  }
  if (s.sabahEnabled) {
    const t = await reminderTime("sabah", s, prayer);
    chrome.alarms.create(SABAH_ALARM, { when: nextOccurrence(t), periodInMinutes: 1440 });
  }
  if (s.masaEnabled) {
    const t = await reminderTime("masa", s, prayer);
    chrome.alarms.create(MASA_ALARM, { when: nextOccurrence(t), periodInMinutes: 1440 });
  }

  // alarm يومي لتحديث أوقات الصلاة
  chrome.alarms.create(PRAYER_ALARM, { when: nextOccurrence("00:05"), periodInMinutes: 1440 });

  // جدولة الأذان فأوقات الصلاة الخمسة
  const all = await chrome.alarms.getAll();
  for (const a of all) if (a.name.startsWith(ADHAN_PREFIX)) await chrome.alarms.clear(a.name);
  if (s.adhanEnabled && prayer && prayer.timings) {
    for (const k of ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"]) {
      const t = prayer.timings[k];
      if (!t) continue;
      chrome.alarms.create(ADHAN_PREFIX + k, { when: nextOccurrence(t), periodInMinutes: 1440 });
    }
  }
}

// إنشاء المستند الخفي إلا ماكانش
async function ensureOffscreen() {
  if (chrome.runtime.getContexts) {
    const ctx = await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] });
    if (ctx.length) return;
  }
  try {
    await chrome.offscreen.createDocument({
      url: "offscreen.html",
      reasons: ["AUDIO_PLAYBACK"],
      justification: "تشغيل صوت الأذان فوقت الصلاة"
    });
  } catch (e) { /* واجد من قبل */ }
}

// تشغيل الأذان
async function playAdhan(prayerName) {
  const s = await getSettings();
  if (!s.adhanEnabled) return;
  const file = "audio/" + adhanFileFor(s.adhanStyle, s.country) + ".mp3";
  await ensureOffscreen();
  chrome.runtime.sendMessage({
    target: "offscreen",
    type: "PLAY",
    url: chrome.runtime.getURL(file),
    volume: s.adhanVolume
  });
  // إشعار مرافق
  chrome.notifications.create("adhan-" + Date.now(), {
    type: "basic",
    iconUrl: "icons/icon128.png",
    title: "🕌 حان وقت الصلاة",
    message: prayerName ? "حان الآن وقت صلاة " + prayerName : "حان الآن وقت الصلاة",
    priority: 2
  });
}

async function updatePrayer() {
  const s = await getSettings();
  if (!s.prayerEnabled) return;
  try {
    await fetchPrayerTimes(s.city, s.country, s.method);
    await setupAlarms(); // نعاودو نضبطو التذكير على الأوقات الجداد
  } catch (e) {
    console.warn("تعذّر جلب أوقات الصلاة:", e);
  }
}

async function showRandomNotification() {
  const { cats } = await getSettings();
  const item = pickRandom(cats);
  chrome.notifications.create("rnd-" + Date.now(), {
    type: "basic",
    iconUrl: "icons/icon128.png",
    title: item.cat + "  •  " + item.src,
    message: item.text,
    priority: 2
  });
}

function showReminder(period) {
  const isSabah = period === "sabah";
  chrome.notifications.create("rem-" + period, {
    type: "basic",
    iconUrl: "icons/icon128.png",
    title: isSabah ? "🌅 أذكار الصباح" : "🌙 أذكار المساء",
    message: "حان وقت " + (isSabah ? "أذكار الصباح" : "أذكار المساء") + "، كليكي هنا باش تبداها.",
    priority: 2,
    requireInteraction: true
  });
}

chrome.runtime.onInstalled.addListener(async () => {
  await setupAlarms();
  await updatePrayer();
  showRandomNotification();
});

chrome.runtime.onStartup.addListener(async () => {
  await setupAlarms();
  updatePrayer();
});

const PRAYER_AR_NAME = { Fajr: "الفجر", Dhuhr: "الظهر", Asr: "العصر", Maghrib: "المغرب", Isha: "العشاء" };

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === RANDOM_ALARM) showRandomNotification();
  else if (alarm.name === SABAH_ALARM) showReminder("sabah");
  else if (alarm.name === MASA_ALARM) showReminder("masa");
  else if (alarm.name === PRAYER_ALARM) updatePrayer();
  else if (alarm.name.startsWith(ADHAN_PREFIX)) {
    const k = alarm.name.slice(ADHAN_PREFIX.length);
    playAdhan(PRAYER_AR_NAME[k] || "");
  }
});

chrome.notifications.onClicked.addListener((id) => {
  if (id.startsWith("rem-")) {
    const period = id.endsWith("masa") ? "masa" : "sabah";
    chrome.tabs.create({ url: chrome.runtime.getURL("azkar.html?period=" + period) });
    chrome.notifications.clear(id);
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "GET_RANDOM") {
    getSettings().then((s) => sendResponse(pickRandom(s.cats)));
    return true;
  }
  if (msg.type === "TEST_NOTIFICATION") {
    showRandomNotification().then(() => sendResponse({ ok: true }));
    return true;
  }
  if (msg.type === "SETTINGS_UPDATED") {
    updatePrayer().then(setupAlarms).then(() => sendResponse({ ok: true }));
    return true;
  }
  if (msg.type === "REFRESH_PRAYER") {
    updatePrayer().then(() => sendResponse({ ok: true }));
    return true;
  }
  if (msg.type === "TEST_ADHAN") {
    playAdhan("(تجربة)").then(() => sendResponse({ ok: true }));
    return true;
  }
  if (msg.type === "STOP_ADHAN") {
    chrome.runtime.sendMessage({ target: "offscreen", type: "STOP" });
    sendResponse({ ok: true });
    return true;
  }
});
