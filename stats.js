// ============================================================
//  الإحصائيات والـ streak ديال إكمال الأذكار
//  كيتسجّل فـ chrome.storage.local تحت "history"
//  history = { "YYYY-MM-DD": { sabah: bool, masa: bool } }
// ============================================================

function statsTodayKey() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function dayKeyOffset(offset) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

async function getHistory() {
  const { history } = await chrome.storage.local.get("history");
  return history || {};
}

// تسجيل إكمال (أو إلغاء إكمال) وقت معيّن لليوم
async function recordCompletion(period, isComplete) {
  const history = await getHistory();
  const key = statsTodayKey();
  if (!history[key]) history[key] = { sabah: false, masa: false };
  history[key][period] = isComplete;
  await chrome.storage.local.set({ history });
}

// حساب الإحصائيات
async function getStats() {
  const history = await getHistory();
  const today = statsTodayKey();
  const todayRec = history[today] || { sabah: false, masa: false };

  // يوم "كامل" = الصباح والمساء بجوج
  const isFull = (rec) => rec && rec.sabah && rec.masa;

  // streak حالي: نعدّو الأيام المتتالية الكاملة، بدينا من اليوم ولا البارح
  let current = 0;
  let start = isFull(history[today]) ? 0 : -1; // إلا اليوم ماكملش، نبداو من البارح
  for (let i = start; i > -400; i--) {
    if (isFull(history[dayKeyOffset(i)])) current++;
    else break;
  }

  // أحسن streak
  const days = Object.keys(history).filter((k) => isFull(history[k])).sort();
  let best = 0, run = 0, prev = null;
  for (const k of days) {
    if (prev && (new Date(k) - new Date(prev)) === 86400000) run++;
    else run = 1;
    best = Math.max(best, run);
    prev = k;
  }

  const totalSabah = Object.values(history).filter((r) => r.sabah).length;
  const totalMasa = Object.values(history).filter((r) => r.masa).length;
  const totalFull = Object.values(history).filter(isFull).length;

  return {
    current,
    best,
    totalSabah,
    totalMasa,
    totalFull,
    todaySabah: todayRec.sabah,
    todayMasa: todayRec.masa
  };
}

if (typeof self !== "undefined") self.recordCompletion = recordCompletion;
