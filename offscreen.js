// مستند خفي كيشغّل صوت الأذان (لأن الـ service worker ماقدرش يشغّل الصوت)
const player = document.getElementById("player");

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.target !== "offscreen") return;
  if (msg.type === "PLAY") {
    player.src = msg.url;
    player.volume = typeof msg.volume === "number" ? msg.volume : 0.8;
    player.currentTime = 0;
    player.play().catch((e) => console.warn("تعذّر تشغيل الأذان:", e));
  } else if (msg.type === "STOP") {
    player.pause();
    player.currentTime = 0;
  }
});
