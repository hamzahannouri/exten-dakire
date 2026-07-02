const listEl = document.getElementById("list");
const ringFg = document.getElementById("ringFg");
const ringText = document.getElementById("ringText");
const labelEl = document.getElementById("plabel");
const resetBtn = document.getElementById("reset");
const tabs = [...document.querySelectorAll(".tab")];
const RING_LEN = 213.6;

let currentPeriod = "sabah";
let resetFn = null;

function onProgress(done, total) {
  const pct = total ? done / total : 0;
  ringFg.style.strokeDashoffset = RING_LEN * (1 - pct);
  ringText.textContent = Math.round(pct * 100) + "%";
  labelEl.textContent = `${done} / ${total} ذكر`;
  loadStats(); // نحدّثو الإحصائيات منين يتبدّل التقدّم
}

async function show(period) {
  currentPeriod = period;
  tabs.forEach((t) => t.classList.toggle("active", t.dataset.period === period));
  resetFn = await renderChecklist(listEl, { period, onProgress });
}

tabs.forEach((t) => t.addEventListener("click", () => show(t.dataset.period)));

resetBtn.addEventListener("click", async () => {
  if (resetFn && confirm("واش بغيتي تعاود تبدا أذكار " + (currentPeriod === "sabah" ? "الصباح" : "المساء") + "؟")) {
    await resetFn();
  }
});

// ===== الإحصائيات =====
async function loadStats() {
  const s = await getStats();
  document.getElementById("streak").textContent = s.current;
  document.getElementById("best").textContent = s.best;
  document.getElementById("totalFull").textContent = s.totalFull;
  document.getElementById("tSabah").classList.toggle("on", s.todaySabah);
  document.getElementById("tMasa").classList.toggle("on", s.todayMasa);
}

// ===== أوقات الصلاة =====
async function loadPrayer() {
  const box = document.getElementById("prayerBox");
  const prayer = await getStoredPrayer();
  if (!prayer || !prayer.timings) {
    document.getElementById("prayerRow").innerHTML =
      '<div class="muted" style="grid-column:1/-1;text-align:center">جاري جلب أوقات الصلاة... (فعّلها من الإعدادات)</div>';
    chrome.runtime.sendMessage({ type: "REFRESH_PRAYER" }, () => setTimeout(loadPrayer, 1500));
    return;
  }
  document.getElementById("prayerCity").textContent = "— " + prayer.city;
  const next = nextPrayer(prayer.timings);
  if (next) {
    const h = Math.floor(next.inMin / 60), m = next.inMin % 60;
    document.getElementById("nextPrayer").textContent =
      `${next.ar} بعد ${h ? h + "س " : ""}${m}د`;
  }
  const row = document.getElementById("prayerRow");
  row.innerHTML = "";
  PRAYER_ORDER.forEach((k) => {
    const cell = document.createElement("div");
    cell.className = "pcell" + (next && next.name === k ? " active" : "");
    cell.innerHTML = `<div class="pname">${PRAYER_AR[k]}</div><div class="ptime">${prayer.timings[k] || "--:--"}</div>`;
    row.appendChild(cell);
  });
}

// ===== الثيم =====
const themeBtn = document.getElementById("theme");
async function loadTheme() {
  const { theme } = await chrome.storage.local.get("theme");
  const light = theme === "light";
  document.body.classList.toggle("light", light);
  themeBtn.textContent = light ? "☀️" : "🌙";
}
themeBtn.addEventListener("click", async () => {
  const light = !document.body.classList.contains("light");
  document.body.classList.toggle("light", light);
  themeBtn.textContent = light ? "☀️" : "🌙";
  await chrome.storage.local.set({ theme: light ? "light" : "dark" });
});

// ===== البداية =====
loadTheme();
loadStats();
loadPrayer();
const params = new URLSearchParams(location.search);
show(params.get("period") === "masa" ? "masa" : "sabah");
