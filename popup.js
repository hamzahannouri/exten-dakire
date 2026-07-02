const tabs = [...document.querySelectorAll(".tab")];
const listEl = document.getElementById("list");
const progressWrap = document.getElementById("progressWrap");
const randomView = document.getElementById("randomView");
const fillEl = document.getElementById("fill");
const labelEl = document.getElementById("plabel");

const elCat = document.getElementById("cat");
const elText = document.getElementById("text");
const elSrc = document.getElementById("src");

function onProgress(done, total) {
  fillEl.style.width = (total ? (done / total) * 100 : 0) + "%";
  labelEl.textContent = `${done}/${total}`;
  loadStats();
}

async function loadStats() {
  const s = await getStats();
  document.getElementById("streakPill").textContent = "🔥 " + s.current;
}

async function loadNextPrayer() {
  const prayer = await getStoredPrayer();
  const pill = document.getElementById("nextPrayerPill");
  if (!prayer || !prayer.timings) { pill.textContent = "🕌 —"; return; }
  const next = nextPrayer(prayer.timings);
  if (next) {
    const h = Math.floor(next.inMin / 60), m = next.inMin % 60;
    pill.textContent = `🕌 ${next.ar} ${next.time}`;
  }
}

async function showChecklist(period) {
  progressWrap.classList.remove("hidden");
  listEl.classList.remove("hidden");
  randomView.classList.add("hidden");
  await renderChecklist(listEl, { period, onProgress });
}

function showRandom() {
  progressWrap.classList.add("hidden");
  listEl.classList.add("hidden");
  randomView.classList.remove("hidden");
  loadRandom();
}

function renderRandom(item) {
  if (!item) return;
  elCat.textContent = item.cat;
  elText.textContent = item.text;
  elSrc.textContent = item.src;
}

function loadRandom() {
  chrome.runtime.sendMessage({ type: "GET_RANDOM" }, (item) => {
    if (chrome.runtime.lastError || !item) {
      renderRandom(AZKAR[Math.floor(Math.random() * AZKAR.length)]);
    } else {
      renderRandom(item);
    }
  });
}

// التبويبات
tabs.forEach((t) => {
  t.addEventListener("click", () => {
    tabs.forEach((x) => x.classList.toggle("active", x === t));
    if (t.dataset.tab === "random") showRandom();
    else showChecklist(t.dataset.tab);
  });
});

document.getElementById("next").addEventListener("click", loadRandom);
document.getElementById("settings").addEventListener("click", () => chrome.runtime.openOptionsPage());
document.getElementById("openFull").addEventListener("click", () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("azkar.html") });
});

// البداية: الصباح ولا المساء حسب الوقت
const hour = new Date().getHours();
const startPeriod = hour >= 4 && hour < 16 ? "sabah" : "masa";
tabs.forEach((x) => x.classList.toggle("active", x.dataset.tab === startPeriod));
showChecklist(startPeriod);
loadStats();
loadNextPrayer();
