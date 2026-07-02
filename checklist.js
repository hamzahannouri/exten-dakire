// ============================================================
//  منطق الـ checklist ديال أذكار الصباح/المساء (مشترك بين popup والصفحة الكاملة)
//  كيعتمد على: morning-evening.js (ADHKAR_ME)
//  الحفظ: chrome.storage.local تحت مفتاح اليوم، وكيتصفّى تلقائيا كل يوم جديد.
// ============================================================

// تاريخ اليوم بصيغة YYYY-MM-DD (محلي)
function todayKey() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// نص الذكر حسب الوقت
function dhikrText(item, period) {
  if (period === "sabah" && item.sabah) return item.sabah;
  if (period === "masa" && item.masa) return item.masa;
  return item.text || item.sabah || item.masa;
}

// الأذكار الخاصة بوقت معيّن
function itemsFor(period) {
  return ADHKAR_ME.filter((a) => a.period === "both" || a.period === period);
}

// جلب تقدّم اليوم
async function loadProgress() {
  const key = "progress_" + todayKey();
  const data = await chrome.storage.local.get(key);
  return data[key] || { sabah: {}, masa: {} };
}

async function saveProgress(progress) {
  const key = "progress_" + todayKey();
  await chrome.storage.local.set({ [key]: progress });
  // تنظيف الأيام القديمة (نخليو غير اليوم)
  const all = await chrome.storage.local.get(null);
  const old = Object.keys(all).filter((k) => k.startsWith("progress_") && k !== key);
  if (old.length) chrome.storage.local.remove(old);
}

// رسم الـ checklist داخل container
// opts: { period: "sabah"|"masa", onProgress?: (done,total)=>void }
async function renderChecklist(container, opts) {
  const period = opts.period;
  const items = itemsFor(period);
  let progress = await loadProgress();
  const pcat = progress[period] || (progress[period] = {});

  container.innerHTML = "";

  function updateProgressBar() {
    const total = items.length;
    const done = items.filter((it) => (pcat[it.id] || 0) >= it.count).length;
    if (opts.onProgress) opts.onProgress(done, total);
    // تسجيل الإكمال فالإحصائيات
    if (typeof recordCompletion === "function") {
      recordCompletion(period, done === total && total > 0);
    }
  }

  items.forEach((item) => {
    const cur = pcat[item.id] || 0;
    const done = cur >= item.count;

    const card = document.createElement("div");
    card.className = "dhikr-item" + (done ? " done" : "");

    const counter = document.createElement("div");
    counter.className = "counter";
    counter.textContent = `${Math.min(cur, item.count)}/${item.count}`;

    const txt = document.createElement("p");
    txt.className = "dhikr-text";
    txt.textContent = dhikrText(item, period);

    const src = document.createElement("div");
    src.className = "dhikr-src";
    src.textContent = item.src;

    const check = document.createElement("span");
    check.className = "check";
    check.textContent = "✓";

    card.append(check, counter, txt, src);

    // تكليك = زيد عداد؛ إلا كمل، تكليك أخرى كيرجّع لـ 0
    card.addEventListener("click", async () => {
      let v = pcat[item.id] || 0;
      v = v >= item.count ? 0 : v + 1;
      pcat[item.id] = v;
      const isDone = v >= item.count;
      card.classList.toggle("done", isDone);
      counter.textContent = `${Math.min(v, item.count)}/${item.count}`;
      await saveProgress(progress);
      updateProgressBar();
    });

    container.appendChild(card);
  });

  updateProgressBar();

  // دالة إعادة التصفير
  return async function reset() {
    progress[period] = {};
    Object.assign(pcat, {});
    for (const k of Object.keys(pcat)) delete pcat[k];
    await saveProgress(progress);
    await renderChecklist(container, opts);
  };
}
