const DEFAULTS = {
  randomEnabled: true,
  intervalMinutes: 60,
  cats: ["ذكر", "دعاء", "آية", "حديث"],
  sabahEnabled: true,
  sabahTime: "06:30",
  masaEnabled: true,
  masaTime: "17:30",
  prayerEnabled: true,
  city: "Casablanca",
  country: "Morocco",
  method: 21,
  linkPrayer: true,
  sabahOffset: 30,
  masaOffset: 30,
  adhanEnabled: true,
  adhanStyle: "auto",
  adhanVolume: 0.85
};

const ADHAN_FILES = ["azan1", "azan3", "azan4", "azan5", "azan6", "azan7", "azan8"];
const COUNTRY_ADHAN = {
  Morocco: "azan7", Algeria: "azan7", Tunisia: "azan7", Mauritania: "azan7", Libya: "azan7",
  "Saudi Arabia": "azan1", Kuwait: "azan1", Qatar: "azan1", "United Arab Emirates": "azan1", Bahrain: "azan1", Oman: "azan1", Yemen: "azan1",
  Egypt: "azan4", Sudan: "azan4", Turkey: "azan5",
  Syria: "azan6", Palestine: "azan6", Jordan: "azan6", Lebanon: "azan6", Iraq: "azan6"
};
function adhanFileFor(style, country) {
  if (style && style !== "auto" && ADHAN_FILES.includes(style)) return style;
  return COUNTRY_ADHAN[country] || "azan1";
}
const previewAudio = new Audio();

const el = (id) => document.getElementById(id);
const catBoxes = [...document.querySelectorAll(".cat")];
const statusEl = el("status");

// تحميل الإعدادات
chrome.storage.sync.get(DEFAULTS, (s) => {
  el("randomEnabled").checked = s.randomEnabled;
  el("interval").value = s.intervalMinutes;
  catBoxes.forEach((b) => (b.checked = s.cats.includes(b.value)));
  el("sabahEnabled").checked = s.sabahEnabled;
  el("sabahTime").value = s.sabahTime;
  el("masaEnabled").checked = s.masaEnabled;
  el("masaTime").value = s.masaTime;
  el("prayerEnabled").checked = s.prayerEnabled;
  el("city").value = s.city;
  el("country").value = s.country;
  el("linkPrayer").checked = s.linkPrayer;
  el("sabahOffset").value = s.sabahOffset;
  el("masaOffset").value = s.masaOffset;
  el("adhanEnabled").checked = s.adhanEnabled;
  el("adhanStyle").value = s.adhanStyle;
  el("adhanVolume").value = s.adhanVolume;
  el("volLabel").textContent = Math.round(s.adhanVolume * 100) + "%";
});

// مؤشر مستوى الصوت
el("adhanVolume").addEventListener("input", () => {
  el("volLabel").textContent = Math.round(el("adhanVolume").value * 100) + "%";
  previewAudio.volume = parseFloat(el("adhanVolume").value);
});

// رسالة خطأ واضحة إلا ماتحمّلش الملف الصوتي
previewAudio.addEventListener("error", () => {
  const c = previewAudio.error ? previewAudio.error.code : "?";
  flash("⚠️ ماقدرش يحمّل ملف الصوت (code " + c + "). تأكد أنك عملتي reload للإكستنشن.");
});

// معاينة الأذان (محليا فصفحة الإعدادات)
el("previewAdhan").addEventListener("click", () => {
  const file = adhanFileFor(el("adhanStyle").value, el("country").value.trim() || "Morocco");
  const url = chrome.runtime.getURL("audio/" + file + ".mp3");
  previewAudio.src = url;
  previewAudio.volume = parseFloat(el("adhanVolume").value);
  previewAudio.currentTime = 0;
  flash("▶️ كنشغّل: " + file + " …");
  previewAudio.play()
    .then(() => flash("🔊 كيتشغّل الأذان (" + file + ")"))
    .catch((e) => flash("⚠️ تعذّر التشغيل: " + e.name + " — " + e.message));
});
el("stopAdhan").addEventListener("click", () => { previewAudio.pause(); previewAudio.currentTime = 0; });

function flash(msg) {
  statusEl.textContent = msg;
  setTimeout(() => (statusEl.textContent = ""), 2500);
}

el("save").addEventListener("click", () => {
  const cats = catBoxes.filter((b) => b.checked).map((b) => b.value);
  if (el("randomEnabled").checked && cats.length === 0) {
    flash("⚠️ ختار تصنيف واحد على الأقل للإشعارات العشوائية.");
    return;
  }
  const settings = {
    randomEnabled: el("randomEnabled").checked,
    intervalMinutes: Math.min(1440, Math.max(1, parseInt(el("interval").value) || 60)),
    cats: cats.length ? cats : DEFAULTS.cats,
    sabahEnabled: el("sabahEnabled").checked,
    sabahTime: el("sabahTime").value || "06:30",
    masaEnabled: el("masaEnabled").checked,
    masaTime: el("masaTime").value || "17:30",
    prayerEnabled: el("prayerEnabled").checked,
    city: el("city").value.trim() || "Casablanca",
    country: el("country").value.trim() || "Morocco",
    method: 21,
    linkPrayer: el("linkPrayer").checked,
    sabahOffset: Math.min(180, Math.max(0, parseInt(el("sabahOffset").value) || 30)),
    masaOffset: Math.min(180, Math.max(0, parseInt(el("masaOffset").value) || 30)),
    adhanEnabled: el("adhanEnabled").checked,
    adhanStyle: el("adhanStyle").value,
    adhanVolume: parseFloat(el("adhanVolume").value)
  };
  chrome.storage.sync.set(settings, () => {
    chrome.runtime.sendMessage({ type: "SETTINGS_UPDATED" }, () => flash("✅ تسجّلات الإعدادات!"));
  });
});

el("test").addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "TEST_NOTIFICATION" }, () => flash("🔔 صيفطنا ليك إشعار تجريبي!"));
});
