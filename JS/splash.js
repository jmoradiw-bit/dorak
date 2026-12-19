/* ============================================================================
   splash.js — ترکیب سه فاز:
     ۱) سه تصویر splash با انیمیشن
     ۲) پس‌زمینه + نوار لودینگ انیمیشنی
     ۳) ورود سایت با انیمیشن
   ⭐ فقط SPLASH_SETTINGS و SPLASH_IMAGES را ویرایش کنید
   ============================================================================ */
(function () {
  "use strict";

  // ⭐⭐⭐ تنظیمات فاز ۱ (تصاویر splash) ⭐⭐⭐
  const SPLASH_IMAGES = [];

// ⭐⭐⭐ تنظیمات فاز ۲ (نوار لودینگ) ⭐⭐⭐
  const LOADING_SETTINGS = {};

  // ⭐⭐⭐ تنظیمات فاز ۳ (پایان) ⭐⭐⭐
  const OPEN_GUIDE_AFTER = true;
  const GUIDE_DELAY_MS   = 500;

  // ⭐⭐⭐ بقیه کد — نیازی به تغییر ندارد ⭐⭐⭐

  const splash = document.getElementById("splashScreen");
  if (!splash) { console.error("[Splash] ❌ #splashScreen در HTML نیست"); return; }

  const prevOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let finished = false;

  // ─── آماده‌سازی ساختار داخلی splash ───
  splash.innerHTML = `
    <div class="splash-phase splash-phase-images" id="splashPhaseImages">
      <img id="splashImage" alt="splash" />
    </div>
    <div class="splash-phase splash-phase-loading" id="splashPhaseLoading" hidden>
      <div class="splash-bg" style="background-image:url('${LOADING_SETTINGS.bgImage}')"></div>
      <div class="splash-bottom">
        ${LOADING_SETTINGS.showPercent ? '<div class="splash-percent">0%</div>' : ""}
        <div class="splash-bar" style="width:${LOADING_SETTINGS.barWidth}%; height:${LOADING_SETTINGS.barHeight}px">
          <div class="splash-bar-fill" style="background:${LOADING_SETTINGS.barColor}"></div>
        </div>
        <div class="splash-label">${LOADING_SETTINGS.label}</div>
      </div>
    </div>
  `;

  const phaseImages  = splash.querySelector("#splashPhaseImages");
  const phaseLoading = splash.querySelector("#splashPhaseLoading");
  const img          = splash.querySelector("#splashImage");
  const fill         = splash.querySelector(".splash-bar-fill");
  const percent      = splash.querySelector(".splash-percent");

  // ─── پایان همه چیز ───
  async function finish() {
    if (finished) return;
    finished = true;

    // نوار به ۱۰۰٪
    if (fill) fill.style.width = "100%";
    if (percent) percent.textContent = "100%";
    await sleep(300);

    splash.classList.add("splash-closing");
    await sleep(800);
    splash.remove();
    document.body.style.overflow = prevOverflow;
    document.body.classList.add("site-enter");
    console.log("[Splash] پایان — سایت نمایش داده شد");

    if (OPEN_GUIDE_AFTER) {
      setTimeout(() => {
        if (window.TreeApp?.showShortcutsHelp) {
          console.log("[Splash] باز کردن راهنما");
          window.TreeApp.showShortcutsHelp();
        }
      }, GUIDE_DELAY_MS);
    }
  }

  // ─── فاز ۱: تصاویر splash ───
  function loadImg(src) {
    return new Promise((resolve, reject) => {
      const i = new Image();
      i.onload  = () => { console.log("[Splash] ✅", src); resolve(); };
      i.onerror = () => { console.error("[Splash] ❌", src); reject(new Error(src)); };
      i.src = src;
    });
  }

  async function runImagePhase() {
    if (!SPLASH_IMAGES.length) return;

    // اولین تصویر
    try {
      await loadImg(SPLASH_IMAGES[0].src);
    } catch (_) {
      console.warn("[Splash] اولین تصویر لود نشد — فاز تصاویر لغو شد");
      return;
    }
    img.src = SPLASH_IMAGES[0].src;
    img.classList.remove("splash-enter", "splash-exit");
    void img.offsetWidth;
    img.classList.add("splash-enter");

    // بقیه پیش‌بارگذاری
    const preloads = SPLASH_IMAGES.slice(1).map((it) =>
      loadImg(it.src).catch(() => null)
    );

    for (let i = 0; i < SPLASH_IMAGES.length; i++) {
      if (finished) return;
      const item = SPLASH_IMAGES[i];

      if (i > 0) {
        await preloads[i - 1];
        if (finished) return;
        img.classList.remove("splash-enter");
        img.classList.add("splash-exit");
        await sleep(450);
        img.src = item.src;
        img.classList.remove("splash-exit");
        void img.offsetWidth;
        img.classList.add("splash-enter");
      }
      console.log(`[Splash] تصویر ${i + 1}/${SPLASH_IMAGES.length} — ${item.duration}ms`);
      await sleep(item.duration);
    }
  }

  // ─── فاز ۲: نوار لودینگ ───
  async function runLoadingPhase() {
    // سوئیچ فاز با انیمیشن
    phaseImages.classList.add("splash-phase-out");
    await sleep(500);
    phaseImages.hidden = true;
    phaseLoading.hidden = false;
    phaseLoading.classList.add("splash-phase-in");
    await sleep(500);

    // اجرای نوار
    const steps = [
      { at: 0.15, pct: 20 },
      { at: 0.40, pct: 55 },
      { at: 0.65, pct: 78 },
      { at: 0.85, pct: 92 },
      { at: 0.97, pct: 98 },
    ];
    const total = LOADING_SETTINGS.duration;
    let lastPct = 0, lastTime = 0;

    for (const step of steps) {
      if (finished) return;
      const targetTime = step.at * total;
      const wait = targetTime - lastTime;
      if (wait > 0) await sleep(wait);

      const fromPct = lastPct, toPct = step.pct;
      const animDur = Math.max(150, wait);
      const start   = performance.now();

      await new Promise((resolve) => {
        function tick() {
          if (finished) return resolve();
          const t = Math.min(1, (performance.now() - start) / animDur);
          const eased = 1 - Math.pow(1 - t, 3);
          const val = fromPct + (toPct - fromPct) * eased;
          fill.style.width = val + "%";
          if (percent) percent.textContent = Math.round(val) + "%";
          if (t < 1) requestAnimationFrame(tick);
          else resolve();
        }
        requestAnimationFrame(tick);
      });

      lastPct = toPct;
      lastTime = targetTime;
    }

    const remain = Math.max(0, total - lastTime);
    if (remain > 0) await sleep(remain);
  }

  // ─── اجرای کل ───
  async function runAll() {
    await runImagePhase();
    if (finished) return;
    await runLoadingPhase();
    if (finished) return;
    await finish();
  }

  // Skip
  splash.addEventListener("click", () => {
    if (!finished) { console.log("[Splash] skip"); finish(); }
  });
  document.addEventListener("keydown", (e) => {
    if (finished) return;
    if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      finish();
    }
  });

  // شروع
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", runAll);
  } else {
    runAll();
  }
})();