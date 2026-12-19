
/* =========================================
   SAAYAN - MOBILE MENU CONTROLLER
   Connected to original tree controls
   ========================================= */

(function () {
  "use strict";

  function initMobileMenu() {

    if (document.getElementById("mobileMenuOverlay")) return;

    /* ساخت منوی موبایل */

    document.body.insertAdjacentHTML("beforeend", `

      <div id="mobileMenuRoot">

        <button id="mobileMenuToggle"
                type="button"
                aria-label="باز کردن منو"
                aria-expanded="false">
          <span class="menu-toggle-mark" aria-hidden="true">☰</span>
          <span class="menu-title">منو</span>
        </button>

        <div id="mobileMenuOverlay">

          <aside id="mobileMenuPanel" aria-label="منوی شجره‌نامه">

            <!-- Header -->

            <header class="mobile-menu-header">

              <div class="mobile-menu-brand">

                <div class="mobile-menu-logo" aria-hidden="true">
                  <span>🌳</span>
                </div>

                <div>
                  <div class="mobile-menu-title">
                    منوی شجره‌نامه
                  </div>

                  <div class="mobile-menu-subtitle">
                    مدیریت و نمایش خانواده
                  </div>
                </div>

              </div>

              <button id="mobileMenuClose"
                      type="button"
                      aria-label="بستن منو">
                ×
              </button>

            </header>


            <!-- Zoom -->

            <section class="mobile-menu-section">

              <div class="mobile-menu-section-title">
                <span class="menu-symbol">⌕</span>
                بزرگ‌نمایی شجره‌نامه
              </div>

              <div class="mobile-zoom-row">

                <button class="mobile-zoom-btn"
                        id="mobileZoomOut"
                        type="button">−</button>

                <input type="range"
                       id="mobileZoomSlider"
                       min="55"
                       max="170"
                       step="5"
                       value="100">

                <button class="mobile-zoom-btn"
                        id="mobileZoomIn"
                        type="button">+</button>

                <span id="mobileZoomValue">100%</span>

              </div>

              <button class="mobile-zoom-reset"
                      id="mobileZoomReset"
                      type="button">
                بازنشانی بزرگ‌نمایی
              </button>

            </section>




            <section class="mobile-menu-section">
              <div class="mobile-menu-section-title">
                <span class="menu-symbol">🔎</span>
                جستجوی پیشرفته
              </div>
              <button class="mobile-action-btn mobile-adv-search-btn"
                id="mobileAdvSearchBtn"
                type="button">
                <span class="menu-action-icon">🔎</span>
                فیلتر براساس نام، سال...
              </button>
            </section>








            <!-- Spouses -->

            <section class="mobile-menu-section">

              <div class="mobile-setting-row">

                <span>💍 نمایش همسران</span>

                <label class="mobile-switch">

                  <input type="checkbox"
                         id="mobileSpouseToggle"
                         checked>

                  <span></span>

                </label>

              </div>

            </section>


            <!-- Theme
            
            
             <section class="mobile-menu-section">

              <div class="mobile-menu-section-title">
                <span class="menu-symbol">🎨</span>
                انتخاب تم سایت
              </div>

              <div id="mobileThemeSwatches"></div>

              <button class="mobile-theme-custom"
                      id="mobileCustomTheme"
                      type="button">
                ✎ انتخاب رنگ دلخواه
              </button>

            </section>
            
            
            -->

           


            <!-- Four main actions -->

            <section class="mobile-menu-section">

              <div class="mobile-menu-section-title">
                <span class="menu-symbol">✦</span>
                امکانات سریع
              </div>

              <div class="mobile-action-grid">

                <button class="mobile-action-btn"
                        data-mobile-action="stats">

                  <span class="mobile-action-icon">📊</span>
                  آمار خانواده

                </button>


                <button class="mobile-action-btn"
                        data-mobile-action="print">

                  <span class="mobile-action-icon">🖨️</span>
                  چاپ شجره‌نامه

                </button>


                <button class="mobile-action-btn"
                        data-mobile-action="album">

                  <span class="mobile-action-icon">🖼️</span>
                  آلبوم تصاویر

                </button>


                <button class="mobile-action-btn"
                        data-mobile-action="admin">

                  <span class="mobile-action-icon">⚙️</span>
                  پنل مدیریت

                </button>

              </div>

            </section>


            <!-- Footer actions -->

            <footer class="mobile-menu-footer">

              <button class="mobile-footer-btn"
                      data-mobile-action="help">

                📖 راهنمای استفاده از شجره‌نامه

                <span class="footer-arrow">‹</span>

              </button>


              <button class="mobile-footer-btn collapse"
                      data-mobile-action="collapse">

                ✕ بستن تمام شاخه‌های شجره‌نامه

                <span class="footer-arrow">‹</span>

              </button>

            </footer>

          </aside>

        </div>

      </div>

    `);


    /* عناصر اصلی */

    const $ = id => document.getElementById(id);

    const overlay = $("mobileMenuOverlay");
    const panel = $("mobileMenuPanel");
    const toggle = $("mobileMenuToggle");

    const slider = $("mobileZoomSlider");
    const zoomValue = $("mobileZoomValue");


    /* باز و بسته کردن منو */

    function openMenu() {

      overlay.classList.add("open");

      toggle.setAttribute("aria-expanded", "true");

      document.body.style.overflow = "hidden";

      syncSpouses();
      syncZoom();

    }

    function closeMenu() {

      overlay.classList.remove("open");

      toggle.setAttribute("aria-expanded", "false");

      document.body.style.overflow = "";

    }

    toggle.addEventListener("click", openMenu);

    $("mobileMenuClose").addEventListener("click", closeMenu);

    overlay.addEventListener("click", e => {

      if (e.target === overlay) {
        closeMenu();
      }

    });

    panel.addEventListener("click", e => {
      e.stopPropagation();
    });

    document.addEventListener("keydown", e => {

      if (e.key === "Escape" && overlay.classList.contains("open")) {
        closeMenu();
      }

    });


    /* =================================
       اتصال زوم به دکمه‌های اصلی سایت
       ================================= */

    function getCurrentZoom() {

      const label = $("zoomLabel");

      if (!label) return 100;

      const value = parseInt(label.textContent, 10);

      return Number.isFinite(value) ? value : 100;

    }

    function syncZoom() {

      const current = getCurrentZoom();

      slider.value = current;

      zoomValue.textContent = current + "%";

    }

    function changeZoom(direction) {

      const id = direction > 0
        ? "zoomInBtn"
        : "zoomOutBtn";

      const originalButton = $(id);

      if (originalButton) {
        originalButton.click();
      }

      syncZoom();

    }

    function setZoom(value) {

      const original = getCurrentZoom();

      // هماهنگی با گام ۱۰ درصدی زوم اصلی

      let target = Math.round(Number(value) / 10) * 10;

      target = Math.max(55, Math.min(170, target));

      let difference = target - original;

      while (difference >= 10) {

        changeZoom(1);
        difference -= 10;

      }

      while (difference <= -10) {

        changeZoom(-1);
        difference += 10;

      }

      syncZoom();

    }

    slider.addEventListener("input", e => {

      setZoom(e.target.value);

    });

    $("mobileZoomIn").addEventListener("click", () => {
      changeZoom(1);
    });

    $("mobileZoomOut").addEventListener("click", () => {
      changeZoom(-1);
    });

    $("mobileZoomReset").addEventListener("click", () => {

      const original = $("resetViewBtn");

      if (original) original.click();

      syncZoom();

    });


    /* =================================
       نمایش و مخفی کردن همسران
       ================================= */

    const originalSpouse = $("toggleSpouses");

    const mobileSpouse = $("mobileSpouseToggle");

    function syncSpouses() {

      if (!originalSpouse) return;

      mobileSpouse.checked = originalSpouse.checked;

    }

    if (originalSpouse) {

      syncSpouses();

      originalSpouse.addEventListener("change", syncSpouses);

      mobileSpouse.addEventListener("change", () => {

        originalSpouse.checked = mobileSpouse.checked;

        originalSpouse.dispatchEvent(
          new Event("change", { bubbles: true })
        );

      });

    }


    /* =================================
       اتصال تم‌های اصلی سایت
       ================================= */

    const originalSwatches = $("themeSwatches");

    const mobileSwatches = $("mobileThemeSwatches");

    function renderMobileThemes() {

      if (!originalSwatches) return;

      mobileSwatches.innerHTML = "";

      const originalItems = Array.from(
        originalSwatches.children
      );

      originalItems.forEach((original, index) => {

        const button = document.createElement("button");

        button.type = "button";

        button.className = "mobile-theme-color";

        button.title = original.title || ("تم " + (index + 1));

        const computed = getComputedStyle(original);
        const swatchBackground =
          computed.backgroundImage && computed.backgroundImage !== "none"
            ? computed.backgroundImage
            : (computed.backgroundColor !== "rgba(0, 0, 0, 0)"
                ? computed.backgroundColor
                : (original.style.background || "#888"));
        button.style.background = swatchBackground;
        button.setAttribute("aria-label", button.title);
        button.setAttribute("aria-pressed", "false");

        if (
          original.classList.contains("active") ||
          original.getAttribute("aria-pressed") === "true"
        ) {
          button.classList.add("active");
          button.setAttribute("aria-pressed", "true");
        }

        button.addEventListener("click", () => {

          // اجرای همان عملکرد انتخاب تم اصلی

          original.click();

          mobileSwatches
            .querySelectorAll(".mobile-theme-color")
            .forEach(item => {
              item.classList.remove("active");
              item.setAttribute("aria-pressed", "false");
            });

          button.classList.add("active");
          button.setAttribute("aria-pressed", "true");

        });

        mobileSwatches.appendChild(button);

      });

    }

    renderMobileThemes();

    // اگر تم‌ها بعداً ساخته یا تغییر کردند

    if (originalSwatches) {

      const themeObserver = new MutationObserver(() => {

        renderMobileThemes();

      });

      themeObserver.observe(originalSwatches, {
        childList: true,
        subtree: true,
        attributes: true
      });

    }


    /* تم سفارشی اصلی */

    const mobileCustomTheme = $("mobileCustomTheme");
    if (mobileCustomTheme) {
      mobileCustomTheme.addEventListener("click", () => {
        const original = $("customThemeBtn");
        if (original) original.click();
        closeMenu();
      });
    }


    /* =================================
       اتصال چهار دکمه امکانات
       ================================= */

    const actionMap = {

      stats: "statsBtn",

      print: "printBtn",

      album: "albumBtn",

      admin: "adminBtn"

    };

    function clickOriginal(id) {

      // دکمه واقعی موجود در سایت

      let original = null;

      if (id === "statsBtn" ||
          id === "albumBtn" ||
          id === "printBtn") {

        original = document.querySelector(
          "button#" + id
        );

      } else {

        original = $(id);

      }

      if (original) {

        original.click();

        closeMenu();

      } else {

        console.warn(
          "Mobile menu: original button not found:",
          id
        );

      }

    }


    /* =================================
       راهنما و بستن تمام شاخه‌ها
       ================================= */

    function openOriginalHelp() {

      const original = $("helpBtn");

      if (original) {

        original.click();

      } else {

        // میان‌بر واقعی راهنما در tree.js

        document.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "h",
            bubbles: true
          })
        );

      }

      closeMenu();

    }

    function collapseOriginalTree() {

      const original = $("collapseAllBtn");

      if (original) {

        original.click();

      } else {

        // میان‌بر واقعی بستن شاخه‌ها در tree.js

        document.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "c",
            bubbles: true
          })
        );

      }

      closeMenu();

    }


    /* =================================
       مدیریت کلیک منو
       ================================= */

    document.querySelectorAll("[data-mobile-action]")
      .forEach(button => {

        button.addEventListener("click", () => {

          const action = button.dataset.mobileAction;

          if (actionMap[action]) {

            clickOriginal(actionMap[action]);

            return;

          }

          if (action === "help") {

            openOriginalHelp();

            return;

          }

          if (action === "collapse") {

            collapseOriginalTree();

          }

        });

      });


    /* همگام سازی زوم هنگام تغییر از منابع دیگر */

    const zoomObserver = new MutationObserver(syncZoom);

    if ($("zoomLabel")) {

      zoomObserver.observe($("zoomLabel"), {
        childList: true,
        characterData: true,
        subtree: true
      });

    }
    /* =================================
   جستجوی پیشرفته
   ================================= */

const advSearchBtn = $("mobileAdvSearchBtn");

if (advSearchBtn) {

  advSearchBtn.addEventListener("click", () => {

    closeMenu();

    // کمی تأخیر تا انیمیشن بستن منو تمام شود
    setTimeout(() => {

      if (window.TreeApp && typeof window.TreeApp.openAdvancedSearch === "function") {
        window.TreeApp.openAdvancedSearch();
      } else {
        console.warn("openAdvancedSearch در دسترس نیست — مطمئن شوید search-enhanced.js لود شده است");
      }

    }, 220);

  });

}

    console.log("Saayan Mobile Menu initialized.");

  }


  /* اجرای بعد از آماده شدن DOM */

  if (document.readyState === "loading") {

    document.addEventListener(
      "DOMContentLoaded",
      initMobileMenu,
      { once: true }
    );

  } else {

    initMobileMenu();

  }

})();
