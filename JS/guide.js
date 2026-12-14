/* ═══════════════════════════════════════════════════════════════
   سیستم تولید برگ‌های پاییزی — نسخه بهینه برای موبایل
   ═══════════════════════════════════════════════════════════════ */
function startAutumnLeaves() {

  // در موبایل تعداد برگ‌ها و دفعات ساخت به‌طور محسوسی کمتر است.
  function getSettings() {
    return mobileQuery.matches
      ? { interval: 1100, maxLeaves: 8, initialLeaves: 3, minSize: 10, maxSize: 20, minFall: 10, maxFall: 16, maxSway: 25 }
      : { interval: 300, maxLeaves: 45, initialLeaves: 10, minSize: 12, maxSize: 30, minFall: 6, maxFall: 12, maxSway: 50 };
  }

  let intervalId = null;
  let initialTimeouts = [];



/*
  const layer = document.getElementById("autumnLeaves");
  if (!layer || layer.dataset.autumnInitialized === "1") return;
  layer.dataset.autumnInitialized = "1";

  
  
  const leafEmojis = ["🍁", "🍂", "🍃"];
  const colors = ["leaf-1", "leaf-2", "leaf-3", "leaf-4"];
  const mobileQuery = window.matchMedia("(max-width: 768px)");




  

  function createLeaf() {
    if (document.hidden) return;
    const settings = getSettings();
    if (layer.childElementCount >= settings.maxLeaves) return;

    const leaf = document.createElement("div");
    leaf.className = "autumn-leaf " + colors[Math.floor(Math.random() * colors.length)];
    leaf.textContent = leafEmojis[Math.floor(Math.random() * leafEmojis.length)];
    leaf.style.left = Math.random() * 100 + "vw";

    const size = settings.minSize + Math.random() * (settings.maxSize - settings.minSize);
    leaf.style.fontSize = size + "px";

    const fallDuration = settings.minFall + Math.random() * (settings.maxFall - settings.minFall);
    leaf.style.animationDuration = fallDuration + "s";
    leaf.style.animationDelay = Math.random() * (mobileQuery.matches ? 1 : 2) + "s";

    const sway = (Math.random() * 2 - 1) * settings.maxSway;
    leaf.style.setProperty("--sway", sway + "px");
    layer.appendChild(leaf);

    window.setTimeout(() => leaf.remove(), (fallDuration + 3) * 1000);
  }

  function startGeneration() {
    if (intervalId !== null || document.hidden) return;
    const settings = getSettings();
    intervalId = window.setInterval(createLeaf, settings.interval);
    for (let i = 0; i < settings.initialLeaves; i++) {
      initialTimeouts.push(window.setTimeout(createLeaf, i * (mobileQuery.matches ? 450 : 150)));
    }
  }

  function stopGeneration() {
    if (intervalId !== null) {
      window.clearInterval(intervalId);
      intervalId = null;
    }
    initialTimeouts.forEach(window.clearTimeout);
    initialTimeouts = [];
  }


  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopGeneration();
    else startGeneration();
  });

*/
  // اگر اندازه صفحه از موبایل به دسکتاپ یا برعکس تغییر کرد، تنظیمات تازه اعمال شود.
  if (typeof mobileQuery.addEventListener === "function") {
    mobileQuery.addEventListener("change", () => {
      stopGeneration();
      startGeneration();
    });
  } else if (typeof mobileQuery.addListener === "function") {
    mobileQuery.addListener(() => {
      stopGeneration();
      startGeneration();
    });
  }

  startGeneration();
}

// اجرای سیستم بعد از لود شدن صفحه
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", startAutumnLeaves, { once: true });
} else {
  startAutumnLeaves();
}

/* ============================================================================
   فایل JS/guide.js — راهنمای چندصفحه‌ای + صفحه سازنده + اسپلش + نوار خبری
   ============================================================================ */
(function () {
  "use strict";

  // ═════════════════════════════════════════════════════════════════════════
  // ⚙️ تنظیمات سازنده — این بخش را ویرایش کنید
  // ═════════════════════════════════════════════════════════════════════════
  const CREATOR = {
    name: "جواد مرادی",
    role: "توسعه‌دهنده و طراح شجره‌نامه",
    avatar: "👨‍💻",
    bio: "این شجره‌نامه با عشق و تلاش برای حفظ تاریخ و هویت خانواده درک زی ساخته شده است",
    contacts: [
      { icon: "📞", label: "شماره تماس", value: "09921967218", href: "tel:+989921967218" },
      { icon: "💬", label: "واتساپ",     value: "09921967218", href: "https://wa.me/989921967218" },
      { icon: "✈️", label: "تلگرام",     value: "@javadm72",      href: "https://t.me/javadm72" },
      { icon: "📷", label: "اینستاگرام", value: "@javadm72",      href: "https://instagram.com/javadm72" },
      { icon: "✉️", label: "ایمیل",      value: "apadana.group.com@gemail.com",  href: "mailto:apadana.group.com@gemail.com" },
    ],
  };

  const SEEN_KEY = "shajareh-guide-v2-seen";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[c]));
  const toFa = (n) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);

  let currentPage = 0;
  let isFirstVisit = true;
  let overlayEl = null;

  // ═════════════════════════════════════════════════════════════════════════
  // ساخت HTML صفحه سازنده
  // ═════════════════════════════════════════════════════════════════════════
  function buildCreatorPage() {
    const contactsHTML = CREATOR.contacts.map((c, i) => `
      <a class="creator-contact" href="${esc(c.href)}" target="_blank" rel="noopener" style="--delay:${0.15 + i * 0.08}s">
        <span class="creator-contact-icon">${c.icon}</span>
        <div class="creator-contact-info">
          <div class="creator-contact-label">${esc(c.label)}</div>
          <div class="creator-contact-value">${esc(c.value)}</div>
        </div>
      </a>
    `).join("");

    return `
      <div class="creator-page">
        <div class="creator-particles" id="creatorParticles"></div>
        <div class="creator-avatar">${esc(CREATOR.avatar)}</div>
        <h2 class="creator-name">${esc(CREATOR.name)}</h2>
        <div class="creator-role">${esc(CREATOR.role)}</div>
        <div class="creator-contacts">${contactsHTML}</div>
        <div class="creator-note">${esc(CREATOR.bio)}</div>
      </div>
    `;
  }

  function buildCreatorParticles() {
    const container = document.getElementById("creatorParticles");
    if (!container) return;
    container.innerHTML = "";
    for (let i = 0; i < 25; i++) {
      const p = document.createElement("div");
      p.className = "creator-particle";
      p.style.left = (Math.random() * 100) + "%";
      p.style.bottom = "-10px";
      p.style.setProperty("--dur", (5 + Math.random() * 5) + "s");
      p.style.setProperty("--delay", (Math.random() * 5) + "s");
      p.style.setProperty("--drift", ((Math.random() - 0.5) * 120).toFixed(0) + "px");
      container.appendChild(p);
    }
  }

  // ═════════════════════════════════════════════════════════════════════════
  // محتوای صفحات
  // ═════════════════════════════════════════════════════════════════════════
  const PAGES = [
    // ───── صفحه ۱: خوش آمدید ─────
    /*
          <li style="--delay:.15s"><span class="guide-icon-badge">👥</span> کارت‌ها، نسل‌ها و نقش‌ها</li>
          <li style="--delay:.15s"><span class="guide-icon-badge">👥</span> ابزارهای نمایش</li>
          <li style="--delay:.45s"><span class="guide-icon-badge">🎨</span> ۸ تم رنگی + تم سفارشی</li>
          <li style="--delay:.65s"><span class="guide-icon-badge">⌨️</span> میان‌برهای کیبورد</li>
          <li style="--delay:.25s"><span class="guide-icon-badge">🌿</span> باز و بسته کردن شاخه‌ها</li>
          <li style="--delay:.05s"><span class="guide-icon-badge">👤</span> آشنایی با سازنده</li>
          <li style="--delay:.65s"><span class="guide-icon-badge">⌨️</span> دکمه های مدیریت و ابزار</li>

        */
    {
      id: "welcome",
      icon: "",
      html: `
        <div class="guide-hero">
          <div class="guide-hero-emoji">🌳</div>
          <h1 class="guide-hero-title">به شجره‌نامه درک زی<br>خوش آمدید</h1>
          <p class="guide-subtitle" style="font-size:14px;margin-top:8px">در 5 صفحه کوتاه با تمام امکانات این برنامه آشنا می‌شوید</p>
        </div>
        <ul class="guide-list">
        

          <li style="--delay:.15s"><span class="guide-icon-badge">👥</span> نمایش همسران</li>
          <li style="--delay:.25s"><span class="guide-icon-badge">🌿</span> شاخه های چندگانه</li>
          <li style="--delay:.15s"><span class="guide-icon-badge">👥</span> نوار سلسله مراتب</li>
          <li style="--delay:.35s"><span class="guide-icon-badge">🔍</span> جستجوی سریع افراد</li>
          <li style="--delay:.55s"><span class="guide-icon-badge">🖼️</span> گالری تصاویر و آلبوم</li>
        </ul>
      `
    },

    // ───── صفحه ۲: درباره من / سازنده (مشکی-طلایی) ─────
    {
      id: "creator",
      icon: "",
      title: "",
      subtitle: "",
      onMount: buildCreatorParticles,
      html: buildCreatorPage()
    },
    /*
    // ───── صفحه ۳: کارت‌های شخصی ─────
    {
      id: "cards",
      icon: "👤",
      title: "کارت‌های شخصی",
      subtitle: "هر کارت یک عضو از خانواده است",
      html: `
        <div class="guide-demo-card male" style="--delay:.05s">
          <div class="guide-demo-role">عضو شجره‌نامه</div>
          <div class="guide-demo-avatar">👨</div>
          <div class="guide-demo-name">نام شخص</div>
          <div class="guide-demo-family">فامیلی</div>
        </div>
        <ul class="guide-list">
          <li style="--delay:.15s"><span class="guide-icon-badge">🎨</span><div><span class="chip male">آبی</span> = مرد &nbsp;•&nbsp; <span class="chip female">صورتی</span> = زن</div></li>
          <li style="--delay:.3s"><span class="guide-icon-badge">●</span><div><span class="chip alive"><span class="g-chip-alive-dot"></span> نقطه سبز</span> گوشه کارت = شخص زنده است</div></li>
          <li style="--delay:.45s"><span class="guide-icon-badge">🏷</span><div>برچسب بالای کارت نقش را نشان می‌دهد: <span class="chip tip">عضو شجره‌نامه</span> یا <span class="chip warn">همسر</span></div></li>
        </ul>
      `
    },

    // ───── صفحه ۴: نمایش فرزندان ─────
    {
      id: "children",
      icon: "👨‍👩‍👧",
      title: "نمایش فرزندان",
      subtitle: "باز و بسته کردن نسل‌ها",
      html: `
        <p>زیر هر کارت یک دکمه گرد شناور وجود دارد:</p>
        <div class="guide-demo-card male" style="--delay:.05s;margin-bottom:26px">
          <div class="guide-demo-avatar">👨</div>
          <div class="guide-demo-name">نام شخص</div>
          <div class="guide-demo-family">فامیلی</div>
          <div class="guide-demo-plus">+</div>
        </div>
        <ul class="guide-list">
          <li style="--delay:.15s"><span class="chip icon">+</span><div>فرزندان <strong>بسته</strong> هستند — کلیک کنید تا باز شوند</div></li>
          <li style="--delay:.3s"><span class="chip icon">−</span><div>فرزندان <strong>باز</strong> هستند — کلیک کنید تا بسته شوند</div></li>
          <li style="--delay:.45s"><span class="guide-icon-badge">ℹ️</span><div>اگر شخصی زیر کارتش هیچ دکمه‌ای نداشته باشد یعنی <strong>مجرد</strong> بوده یا فرزندی ندارد</div></li>
        </ul>
      `
    },
*/
    // ───── صفحه ۵: همسران ─────
    {
      id: "spouses",
      icon: "💑",
      title: "همسران و ازدواج",
      subtitle: "چطور همسران نمایش داده می‌شوند",
      html: `
        <p>در هر ازدواج، همسران در کنار هم یا زیر هم نمایش داده می‌شوند:</p>
        <ul class="guide-list">
          <li style="--delay:.05s"><span class="guide-icon-badge">1️⃣</span><div><span class="chip tip">یک همسر</span> کنار شخص با رنگ متفاوت نمایش داده می‌شود</div></li>
          <li style="--delay:.2s"><span class="guide-icon-badge">👥</span><div><span class="chip warn">چند همسر</span> زیر کارت اصلی با دکمه <span class="chip icon">+</span> باز می‌شوند</div></li>
          <li style="--delay:.35s"><span class="guide-icon-badge">🔢</span><div>ترتیب همسران بالای هر کارت نوشته می‌شود: <strong>همسر اول</strong>، <strong>همسر دوم</strong>، ...</div></li>
        </ul>
        <div class="guide-shortcut" style="--delay:.5s;margin-top:8px"><span style="font-size:20px">💡</span><span>از پنل تنظیمات ⚙️ می‌توانید نمایش همسران را کلاً خاموش کنید</span></div>
      `
    },

    // ───── صفحه ۶: شاخه‌های چندگانه ─────
    {
      id: "multi-branch",
      icon: "⇆",
      title: "شاخه‌های چندگانه",
      subtitle: "وقتی یک نفر در چند جای درخت حضور دارد",
      html: `
        <p>هر شخص ممکن است در چند شاخه از درخت وجود داشته باشد:</p>
        <ul class="guide-list">
          <li style="--delay:.05s"><span class="chip icon">⇆</span><div>گوشه سمت چپ کارت ظاهر می‌شود — نشانه حضور در شاخه‌های دیگر</div></li>
          <li style="--delay:.2s"><span class="guide-icon-badge">📋</span><div>با کلیک روی <span class="chip icon">⇆</span> منویی باز می‌شود که شاخه‌های مختلف را توصیف می‌کند</div></li>
          <li style="--delay:.35s"><span class="guide-icon-badge">🎯</span><div>با انتخاب یک شاخه، درخت به آن مکان می‌پرد</div></li>
        </ul>
      `
    },

    // ───── صفحه ۷: نوار سلسله‌مراتب ─────
    {
      id: "ancestry",
      icon: "🧭",
      title: "نوار سلسله‌مراتب",
      subtitle: "مسیر تا ریشه خانواده",
      html: `
        <p>بالای صفحه یک نوار اطلاعاتی مسیر شما را از <strong>ریشه</strong> تا <strong>شخص فعلی</strong> نشان می‌دهد:</p>
        <div class="guide-shortcut" style="--delay:.05s;margin-bottom:14px;justify-content:center">
          <span style="font-size:12px;color:var(--g-text-dim)">محمد حسن › هارون › مردان › ... › <strong style="color:var(--g-accent)">پریا خان</strong></span>
        </div>
        <p>برچسب سمت راست نوار:</p>
        <ul class="guide-list">
          <li style="--delay:.15s"><span class="chip tip">از طرف پدر</span><div>اگر از نسل مردان آمده‌اید</div></li>
          <li style="--delay:.3s"><span class="chip female">از طرف مادر</span><div>اگر از نسل زنان آمده‌اید</div></li>
          <li style="--delay:.45s"><span class="chip warn">عضو هر دو شاخه</span><div>اگر شخص در هر دو نسل پدری و مادری حضور دارد</div></li>
        </ul>
      `
    },

    // ───── صفحه ۸: جستجو ─────
    {
      id: "search",
      icon: "🔍",
      title: "جستجو",
      subtitle: "پیدا کردن سریع افراد",
      html: `
        <p>نوار جستجو در بالای صفحه:</p>
        <ul class="guide-list">
          <li style="--delay:.05s"><span class="chip icon">⌕</span><div>کادر جستجو — نام، فامیلی یا نام والدین را تایپ کنید</div></li>
          <li style="--delay:.2s"><span class="chip icon-cyan">🔎</span><div>دکمه جستجوی پیشرفته</div></li>
          <li style="--delay:.35s"><span class="guide-icon-badge">📋</span><div>نتایج شامل نام، والدین و شماره شاخه (اگر چندشاخه‌ای باشد)</div></li>
          <li style="--delay:.5s"><span class="guide-icon-badge">↵</span><div>با کلیک روی نتیجه، درخت به آن شخص می‌پرد</div></li>
        </ul>
        <div class="guide-shortcut" style="--delay:.65s;margin-top:8px"><span style="font-size:20px">💡</span><span>میان‌بر سریع: کلید <span class="chip icon">/</span> فوکوس را روی جستجو می‌برد</span></div>
      `
    },
/*
    // ───── صفحه ۹: ابزارهای نمایش ─────
    {
      id: "tools",
      icon: "🎛️",
      title: "ابزارهای نمایش",
      subtitle: "کنترل زوم و ناوبری",
      html: `
        <p>پایین صفحه یک نوار ابزار برای بزرگ‌نمایی و حرکت وجود دارد:</p>
        <ul class="guide-list">
          <li style="--delay:.05s"><span class="chip icon">−</span><div>کوچک‌نمایی</div></li>
          <li style="--delay:.15s"><span class="chip icon">+</span><div>بزرگ‌نمایی</div></li>
          <li style="--delay:.25s"><span class="chip">100%</span><div>درصد زوم فعلی</div></li>
          <li style="--delay:.35s"><span class="chip icon">⌂</span><div>بازنشانی به حالت اولیه</div></li>
          <li style="--delay:.45s"><span class="chip icon">⇩</span><div>نصب برنامه به‌عنوان اپلیکیشن (PWA)</div></li>
        </ul>
        <div class="guide-shortcut" style="--delay:.6s;margin-top:8px"><span style="font-size:20px">✋</span><span>با کلیک و کشیدن فضای خالی می‌توانید بوم درخت را جابجا کنید (Pan)</span></div>
      `
    },

    // ───── صفحه ۱۰: دکمه‌های مدیریت و ابزار (به‌روزرسانی شد) ─────
    {
      id: "buttons",
      icon: "🛠️",
      title: "دکمه‌های مدیریت و ابزار",
      subtitle: "آمار، آلبوم، چاپ و مدیریت",
      html: `
        <p>در بالای صفحه سمت چپ (یا راست)، چهار دکمه اصلی قرار دارد:</p>
        <ul class="guide-list">
          <li style="--delay:.05s"><span class="guide-icon-badge">📊</span><div><strong>آمار</strong> — نمایش تعداد افراد، نسل‌ها و اطلاعات کلی درخت.</div></li>
          <li style="--delay:.2s"><span class="guide-icon-badge">📸</span><div><strong>آلبوم تصاویر</strong> — نمایش تمام عکس‌های افراد. در این بخش می‌توانید <strong>بر اساس نام شخص جستجو کنید</strong>. با کلیک روی هر عکس، دکمه‌ای زیر آن ظاهر می‌شود که با زدن آن، مستقیماً به شجره‌نامه آن شخص می‌روید.</div></li>
          <li style="--delay:.35s"><span class="guide-icon-badge">🖨</span><div><strong>چاپ</strong> — برای گرفتن یک نسخه چاپی از کل شجره‌نامه.</div></li>
          <li style="--delay:.5s"><span class="guide-icon-badge">🔒</span><div><strong>مدیریت</strong> — پنل اختصاصی برای ویرایش اطلاعات، افزودن افراد جدید و مدیریت کل شجره‌نامه (نیاز به رمز عبور).</div></li>
        </ul>
      `
    },
*/
    // ───── صفحه ۱۱: پروفایل، تصاویر و گالری (به‌روزرسانی شد) ─────
    {
      id: "panel",
      icon: "🖼️",
      title: "پروفایل، تصاویر و گالری",
      subtitle: "مشاهده عکس‌های هر فرد",
      html: `
        <p>با کلیک روی هر کارت در درخت، پنل اطلاعاتی آن شخص باز می‌شود.</p>
        <ul class="guide-list">
          <li style="--delay:.05s"><span class="guide-icon-badge">👤</span><div><strong>تصویر پروفایل:</strong> اگر شخص عکس داشته باشد، در بالای پنل نمایش داده می‌شود. با <strong>کلیک روی عکس</strong>، تصویر در حالت بزرگ‌نمایی (تمام صفحه) باز می‌شود.</div></li>
          <li style="--delay:.2s"><span class="guide-icon-badge">🖼</span><div><strong>گالری تصاویر:</strong> اگر شخص چندین عکس داشته باشد، دکمه <span class="chip tip">مشاهده گالری</span> در پنل او ظاهر می‌شود. با کلیک روی این دکمه، پنجره‌ای باز می‌شود که تمام عکس‌های آلبوم آن شخص را به صورت شبکه‌ای نشان می‌دهد.</div></li>
          <li style="--delay:.35s"><span class="guide-icon-badge">👨‍👩‍👧</span><div><strong>اعضای خانواده:</strong> در این بخش، والدین، همسران و فرزندان شخص لیست شده‌اند که با کلیک روی هر کدام به آن شخص منتقل می‌شوید.</div></li>
          <li style="--delay:.5s"><span class="guide-icon-badge">📅</span><div><strong>حقایق:</strong> اطلاعاتی مثل تاریخ تولد، وفات و محل زندگی در این قسمت قرار دارد.</div></li>
        </ul>
      `
    },
/*
    // ───── صفحه ۱۲: تم‌ها ─────
    {
      id: "theme",
      icon: "🎨",
      title: "ظاهر و تم‌ها",
      subtitle: "شخصی‌سازی برنامه",
      html: `
        <p>دایره‌های رنگی سمت راست صفحه، تم‌های آماده هستند:</p>
        <ul class="guide-list">
          <li style="--delay:.05s"><span class="guide-icon-badge">🎨</span><div><strong>۸ تم آماده</strong>: کلاسیک، جنگل، اقیانوس، غروب، شب، رز، بنفش، مشکی طلایی</div></li>
          <li style="--delay:.2s"><span class="chip icon">✎</span><div>تم سفارشی — رنگ‌های دلخواه خود را تنظیم کنید</div></li>
          <li style="--delay:.35s"><span class="guide-icon-badge">⚙️</span><div>پنل تنظیمات — با کلید <span class="chip warn">نمایش همسر افراد</span> می‌توانید همسران را در درخت مخفی یا نمایش دهید</div></li>
        </ul>
      `
    },

    // ───── صفحه ۱۳: میان‌برها ─────
    {
      id: "shortcuts",
      icon: "⌨️",
      title: "میان‌برهای کیبورد",
      subtitle: "کار سریع‌تر برای حرفه‌ای‌ها",
      html: `
        <div class="guide-shortcuts">
          <div class="guide-shortcut" style="--delay:.02s"><span class="guide-key">+</span><span>بزرگ‌نمایی</span></div>
          <div class="guide-shortcut" style="--delay:.06s"><span class="guide-key">−</span><span>کوچک‌نمایی</span></div>
          <div class="guide-shortcut" style="--delay:.1s"><span class="guide-key">0</span><span>بازنشانی زوم</span></div>
          <div class="guide-shortcut" style="--delay:.14s"><span class="guide-key">F</span><span>نمایش کل درخت</span></div>
          <div class="guide-shortcut" style="--delay:.18s"><span class="guide-key">E</span><span>باز کردن همه</span></div>
          <div class="guide-shortcut" style="--delay:.22s"><span class="guide-key">C</span><span>بستن همه</span></div>
          <div class="guide-shortcut" style="--delay:.26s"><span class="guide-key">/</span><span>رفتن به جستجو</span></div>
          <div class="guide-shortcut" style="--delay:.3s"><span class="guide-key">H</span><span>کلیدهای میان‌بر</span></div>
          <div class="guide-shortcut" style="--delay:.34s"><span class="guide-key">← →</span><span>حرکت افقی</span></div>
          <div class="guide-shortcut" style="--delay:.38s"><span class="guide-key">↑ ↓</span><span>حرکت عمودی</span></div>
          <div class="guide-shortcut" style="--delay:.42s"><span class="guide-key">Ctrl+S</span><span>پشتیبان‌گیری (JSON)</span></div>
          <div class="guide-shortcut" style="--delay:.46s"><span class="guide-key">Ctrl+O</span><span>بازیابی از فایل</span></div>
          <div class="guide-shortcut" style="--delay:.5s"><span class="guide-key">Enter</span><span>باز کردن کارت فوکوس‌شده</span></div>
          <div class="guide-shortcut" style="--delay:.54s"><span class="guide-key">Esc</span><span>بستن پنجره‌ها</span></div>
        </div>
      `
    },
*/
    // ───── صفحه ۱۴: پایان ─────
    {
      id: "ready",
      icon: "🎉",
      title: "آماده‌اید!",
      subtitle: "همه امکانات را شناختید",
      html: `
        <div class="guide-hero" style="padding:6px 0">
          <div class="guide-hero-emoji" style="animation-duration:2s">🎉</div>
          <h2 class="guide-hero-title" style="font-size:22px">وقت کاوش در خانواده است</h2>
        </div>
        <ul class="guide-list">
          <li style="--delay:.1s"><span class="guide-icon-badge">🌳</span><div>روی هر کارت کلیک کنید تا جزئیات کامل را ببینید</div></li>
          <li style="--delay:.25s"><span class="guide-icon-badge">⌨️</span><div>از میان‌برها برای کار سریع‌تر استفاده کنید</div></li>
          <li style="--delay:.4s"><span class="guide-icon-badge">💾</span><div>برای امنیت، با <span class="chip icon">Ctrl+S</span> از داده‌ها پشتیبان بگیرید</div></li>
        </ul>
      `
    }
  ];

  const TOTAL = PAGES.length;

  // ═════════════════════════════════════════════════════════════════════════
  // ساخت overlay
  // ═════════════════════════════════════════════════════════════════════════
  function buildOverlay() {
    if (overlayEl) return;

    overlayEl = document.createElement("div");
    overlayEl.id = "guideOverlay";
    overlayEl.innerHTML = `
      <div class="guide-bg">
        <div class="guide-orb guide-orb-1"></div>
        <div class="guide-orb guide-orb-2"></div>
        <div class="guide-orb guide-orb-3"></div>
      </div>
      <div class="guide-container">
        <div class="guide-header">
          <div class="guide-logo">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 2v6M12 22v-6M4.93 4.93l4.24 4.24M14.83 14.83l4.24 4.24M2 12h6M22 12h-6M4.93 19.07l4.24-4.24M14.83 9.17l4.24-4.24"/>
            </svg>
            <span>راهنمای شجره‌نامه درکزی</span>
          </div>
          <div class="guide-page-indicator" id="guideIndicator"></div>
          <button class="guide-close" id="guideCloseBtn" type="button" title="بستن">✕</button>
        </div>
        <div class="guide-progress"><div class="guide-progress-bar" id="guideProgressBar"></div></div>
        <div class="guide-body" id="guideBody"></div>
        <div class="guide-footer">
          <button class="guide-btn" id="guidePrev" type="button">→ قبلی</button>
          <div class="guide-dots" id="guideDots"></div>
          <button class="guide-btn guide-btn-primary" id="guideNext" type="button">بعدی ←</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlayEl);

    document.getElementById("guideCloseBtn").onclick = handleClose;
    document.getElementById("guidePrev").onclick = () => goTo(currentPage - 1, -1);
    document.getElementById("guideNext").onclick = handleNext;

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && overlayEl && overlayEl.classList.contains("show")) {
        if (!isFirstVisit) handleClose();
      }
      if (!overlayEl || !overlayEl.classList.contains("show")) return;
      if (e.key === "ArrowLeft") { e.preventDefault(); goTo(currentPage + 1, 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); goTo(currentPage - 1, -1); }
    });

    overlayEl.addEventListener("click", (e) => {
      if (e.target === overlayEl && !isFirstVisit) handleClose();
    });

    const dotsWrap = document.getElementById("guideDots");
    for (let i = 0; i < TOTAL; i++) {
      const d = document.createElement("button");
      d.type = "button";
      d.className = "guide-dot";
      d.dataset.index = i;
      d.title = "صفحه " + (i + 1);
      d.onclick = () => goTo(i, i > currentPage ? 1 : -1);
      dotsWrap.appendChild(d);
    }
  }

  // ═════════════════════════════════════════════════════════════════════════
  // رندر
  // ═════════════════════════════════════════════════════════════════════════
  function renderPage(index) {
    const p = PAGES[index];
    let html = "";
    if (p.title) {
      html += `<div class="guide-item" style="--delay:0"><div class="guide-page-icon">${p.icon || ""}</div></div>`;
      html += `<h2 class="guide-title guide-item" style="--delay:.05s">${p.title}</h2>`;
      if (p.subtitle) html += `<p class="guide-subtitle guide-item" style="--delay:.1s">${p.subtitle}</p>`;
    }
    html += `<div class="guide-item" style="--delay:${p.title ? .15 : 0}s">${p.html}</div>`;
    return html;
  }

  // ═════════════════════════════════════════════════════════════════════════
  // ناوبری
  // ═════════════════════════════════════════════════════════════════════════
  function goTo(index, direction = 1) {
    if (index < 0 || index >= TOTAL) return;
    if (index === currentPage && overlayEl.classList.contains("show")) return;

    currentPage = index;
    const page = PAGES[index];
    overlayEl.dataset.page = page.id || "";

    const body = document.getElementById("guideBody");
    body.style.transition = "opacity .18s ease, transform .18s ease";
    body.style.opacity = "0";
    body.style.transform = direction > 0 ? "translateX(-16px)" : "translateX(16px)";

    setTimeout(() => {
      body.innerHTML = renderPage(index);
      body.scrollTop = 0;

      if (typeof page.onMount === "function") {
        requestAnimationFrame(() => page.onMount());
      }

      body.style.transition = "opacity .28s ease, transform .28s ease";
      body.style.opacity = "1";
      body.style.transform = "translateX(0)";
      updateUI();
    }, 170);
  }

  function updateUI() {
    document.getElementById("guideIndicator").textContent = `${toFa(currentPage + 1)} از ${toFa(TOTAL)}`;
    const pct = ((currentPage + 1) / TOTAL) * 100;
    document.getElementById("guideProgressBar").style.width = pct + "%";

    document.querySelectorAll(".guide-dot").forEach((d, i) => {
      d.classList.toggle("active", i === currentPage);
      d.classList.toggle("done", i < currentPage);
    });

    const prevBtn = document.getElementById("guidePrev");
    const nextBtn = document.getElementById("guideNext");
    prevBtn.disabled = currentPage === 0;

    if (currentPage === TOTAL - 1) {
      nextBtn.textContent = "🎉 شروع کاوش";
      nextBtn.className = "guide-btn guide-btn-finish";
    } else {
      nextBtn.textContent = "بعدی ←";
      nextBtn.className = "guide-btn guide-btn-primary";
    }
    nextBtn.disabled = false;
  }

  function handleNext() {
    if (currentPage === TOTAL - 1) completeGuide();
    else goTo(currentPage + 1, 1);
  }

  function handleClose() {
    if (isFirstVisit && currentPage < TOTAL - 1) return;
    closeGuide();
  }

  // ═════════════════════════════════════════════════════════════════════════
  // باز / بسته
  // ═════════════════════════════════════════════════════════════════════════
  function openGuide() {
    if (!overlayEl) buildOverlay();
    isFirstVisit = !localStorage.getItem(SEEN_KEY);
    overlayEl.classList.toggle("can-close", !isFirstVisit);
    overlayEl.classList.add("show");
    document.body.style.overflow = "hidden";

    // اگر کاربر خودش راهنما را باز کرد، از اول شروع میکنیم
    currentPage = 0;
    overlayEl.dataset.page = PAGES[0].id || "";
    const body = document.getElementById("guideBody");
    body.innerHTML = renderPage(0);
    body.style.opacity = "1";
    body.style.transform = "translateX(0)";
    updateUI();
  }

  function closeGuide() {
    if (!overlayEl) return;
    overlayEl.classList.remove("show");
    document.body.style.overflow = "";
    
    // ⭐ این ۳ خط را اضافه کنید تا بعد از بستن راهنما، درخت دوباره در وسط صفحه قرار بگیرد
    setTimeout(() => {
      const vp = document.getElementById("treeViewport");
      if (vp) vp.scrollLeft = Math.max(0, (vp.scrollWidth - vp.clientWidth) / 2);
    }, 100);
  }

  function completeGuide() {
    localStorage.setItem(SEEN_KEY, "1");
    isFirstVisit = false;
    closeGuide();
    setTimeout(showWelcomeToast, 300);
  }

  function showWelcomeToast() {
    const toast = document.createElement("div");
    toast.textContent = "🎉 خوش آمدید! برای باز کردن راهنما، روی دکمه ? کلیک کنید";
    toast.style.cssText = `
      position:fixed;bottom:80px;left:50%;transform:translateX(-50%);
      background:linear-gradient(135deg,#10b981,#059669);color:#fff;
      padding:12px 22px;border-radius:30px;font-family:inherit;font-size:14px;font-weight:700;
      z-index:999999;box-shadow:0 10px 30px rgba(16,185,129,.5);direction:rtl;
      animation:gToastIn .4s ease,gToastOut .4s ease 2.6s forwards;
    `;
    const style = document.createElement("style");
    style.textContent = `
      @keyframes gToastIn{from{opacity:0;transform:translateX(-50%) translateY(20px)}}
      @keyframes gToastOut{to{opacity:0;transform:translateX(-50%) translateY(-10px)}}
    `;
    document.head.appendChild(style);
    document.body.appendChild(toast);
    setTimeout(() => { toast.remove(); style.remove(); }, 3200);
  }

  // ═════════════════════════════════════════════════════════════════════════
  // اسپلش
  // ═════════════════════════════════════════════════════════════════════════
  function buildSplashParticles(container) {
    for (let i = 0; i < 22; i++) {
      const p = document.createElement("div");
      p.className = "splash-particle";
      p.style.left = (Math.random() * 100) + "%";
      p.style.bottom = "-20px";
      p.style.animationDelay = (Math.random() * 2.5) + "s";
      p.style.animationDuration = (2 + Math.random() * 2) + "s";
      container.appendChild(p);
    }
  }

  // ═════════════════════════════════════════════════════════════════════════
  // نوار خبری
  // ═════════════════════════════════════════════════════════════════════════
  function buildNewsTicker() {
    const content = document.getElementById("newsTickerContent");
    if (!content) return;

    const phone = CREATOR.contacts[0]?.value || "";
    const segmentHTML = `
      <span class="news-segment">
        <span class="news-name">${esc(CREATOR.name)}</span>
        <span class="news-sep">◆</span>
        <span class="news-desc">${esc(CREATOR.bio)}</span>
        <span class="news-sep">◆</span>
        <span class="news-phone">📞 ${esc(phone)}</span>
        <span class="news-sep">◆</span>
        <span class="news-emoji">🌳</span>
      </span>
    `;

    content.innerHTML = segmentHTML.repeat(4);

    requestAnimationFrame(() => {
      const seg = content.querySelector(".news-segment");
      if (!seg) return;
      const segW = seg.offsetWidth || 300;
      const viewW = content.parentElement.offsetWidth || window.innerWidth;
      const targetW = viewW * 2 + segW;
      let count = Math.ceil(targetW / segW);
      count = Math.max(4, Math.min(count, 20));

      content.innerHTML = segmentHTML.repeat(count);
      content.style.setProperty("--slide", `-${(100 / count).toFixed(4)}%`);
      content.style.animationDuration = Math.max(30, count * 5) + "s";
    });
  }

  // ═════════════════════════════════════════════════════════════════════════
  // راه‌اندازی
  // ═════════════════════════════════════════════════════════════════════════
  function autoStart() {
    const oldOverlay = document.getElementById("helpOverlay");
    if (oldOverlay) oldOverlay.style.display = "none";

    buildNewsTicker();

    const splash = document.getElementById("imageEnter");
    const firstTime = !localStorage.getItem(SEEN_KEY);

    if (!splash) {
      // حتی اگر اسپلش نبود، راهنما را باز کن
      setTimeout(openGuide, 600);
      return;
    }

    // فاز ۱: نمایش اسپلش
    document.body.classList.add("splash-active");
    document.body.style.overflow = "hidden";
    buildSplashParticles(splash);

    const splashDuration = firstTime ? 5000 : 3400;

    // فاز ۲: محو شدن اسپلش + بالا آمدن محتوا
    setTimeout(() => {
      splash.classList.remove("showLogo1");
      document.body.classList.remove("splash-active");
      document.body.classList.add("splash-done");
      document.body.style.overflow = "";

      setTimeout(() => { splash.style.display = "none"; }, 1000);
    }, splashDuration);

    // فاز ۳: باز کردن راهنما — حالا همیشه اجرا می‌شود
    setTimeout(openGuide, splashDuration + 900);
  }

  // اتصال دکمه راهنما در صفحه
  document.addEventListener("DOMContentLoaded", () => {
    const helpBtn = document.getElementById("helpBtn");
    if (helpBtn) {
      helpBtn.addEventListener("click", (e) => {
        e.preventDefault();
        openGuide();
      });
    }
  });

  // میانبر کلید H
  document.addEventListener("keydown", (e) => {
    if (e.key.toLowerCase() === "h" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const tag = (e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || e.target.isContentEditable) return;
      openGuide();
    }
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", autoStart);
  } else {
    autoStart();
  }

  // API عمومی
  window.GuideApp = {
    open: openGuide,
    close: closeGuide,
    reset: () => { localStorage.removeItem(SEEN_KEY); },
    isFirstVisit: () => !localStorage.getItem(SEEN_KEY),
    pages: TOTAL,
    creator: CREATOR,
  };
  
})();