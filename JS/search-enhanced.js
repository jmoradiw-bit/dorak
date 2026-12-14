/* ============================================================================
   search-enhanced.js — جستجوی مدرن + جستجوی پیشرفته
   ============================================================================ */
(function () {
  "use strict";

  /* ------------------------------------------------------------------ */
  /*  حالت ماژول                                                         */
  /* ------------------------------------------------------------------ */
  let searchInput, resultsEl, advBtn, advModal;
  let activeIndex = -1;
  let currentResults = [];
  let advResults = [];
  let debounceTimer = null;

  /* --------------------- helpers ------------------------------------ */
  const $ = (id) => document.getElementById(id);
  const getPerson        = (id) => window.TreeApp.getPerson(id);
  const parentsOf        = (id) => window.TreeApp.parentsOf(id);
  const allLocationsOf   = (id) => window.TreeApp.allLocationsOf(id);
  const resolveRoleLabel = (p, id) => window.TreeApp.resolveRoleLabel(p, id);
  const escapeHTML       = (s) => window.TreeApp.escapeHTML(s);
  const toFa             = (n) => window.TreeApp.toFa(n);

  function toEnDigits(str) {
    return String(str || "")
      .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
      .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  }
  function parseYear(v) {
    if (v === "" || v == null) return NaN;
    return parseInt(toEnDigits(String(v).trim()), 10);
  }
  function isDeceased(p) {
    return p.hiat === "f" || !!p.deathYear;
  }
  function initials(name) {
    const n = (name || "").trim();
    return n ? n.charAt(0) : "?";
  }

  /* ------------------------------------------------------------------ */
  /*  Initialisation                                                    */
  /* ------------------------------------------------------------------ */
  function init() {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", init);
      return;
    }
    searchInput = $("searchInput");
    resultsEl   = $("searchResults");
    advBtn      = $("advSearchBtn");

    if (!searchInput || !resultsEl) {
      console.warn("[Search+] searchInput/searchResults یافت نشد");
      return;
    }

    // override existing handlers
    searchInput.oninput   = onInput;
    searchInput.onfocus   = () => { if (searchInput.value.trim()) performSearch(searchInput.value); };
    searchInput.onkeydown = onKeyDown;

    if (advBtn) advBtn.addEventListener("click", openAdvancedSearch);

    // expose
    window.TreeApp.openAdvancedSearch = openAdvancedSearch;

    // safety net: اضافه کردن به پنل تنظیمات
    injectIntoSettings();
  }

  function injectIntoSettings() {
    const fs = $("futureSettings");
    if (!fs || fs.querySelector("#advSearchMenuItem")) return;
    const b = document.createElement("button");
    b.type = "button";
    b.id = "advSearchMenuItem";
    b.className = "adv-search-menu-item";
    b.innerHTML = "🔎 جستجوی پیشرفته";
    b.onclick = openAdvancedSearch;
    fs.appendChild(b);
  }

  /* ------------------------------------------------------------------ */
  /*  Quick search                                                      */
  /* ------------------------------------------------------------------ */
  function onInput(e) {
    clearTimeout(debounceTimer);
    const q = e.target.value;
    debounceTimer = setTimeout(() => performSearch(q), 140);
  }

  function onKeyDown(e) {
    if (!resultsEl.hidden && currentResults.length) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        activeIndex = Math.min(activeIndex + 1, currentResults.length - 1);
        highlightActive();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        activeIndex = Math.max(activeIndex - 1, 0);
        highlightActive();
      } else if (e.key === "Enter") {
        e.preventDefault();
        const pick = activeIndex >= 0 ? currentResults[activeIndex] : currentResults[0];
        if (pick) selectResult(pick);
      } else if (e.key === "Escape") {
        hideResults();
        searchInput.blur();
      }
    } else if (e.key === "Enter" && searchInput.value.trim()) {
      performSearch(searchInput.value);
    }
  }

  function highlightActive() {
    resultsEl.querySelectorAll(".search-result-item").forEach((el, i) => {
      el.classList.toggle("is-active", i === activeIndex);
      if (i === activeIndex) el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
  }

  function hideResults() {
    if (resultsEl) resultsEl.hidden = true;
    activeIndex = -1;
    currentResults = [];
  }

  function selectResult(id) {
    hideResults();
    if (advModal) closeAdvancedSearch();
    const p = getPerson(id);
    if (searchInput && !searchInput.matches(":focus")) { /* keep */ }
    if (searchInput) searchInput.value = p.name || "";
    window.TreeApp.handleNavigate(id);
  }

  function performSearch(raw) {
    const q = (raw || "").trim();
    if (!q) { hideResults(); return; }
    const matches = collectMatches({ text: q });
    renderResultsInto(resultsEl, matches, {
      emptyMessage: `نتیجه‌ای برای «${escapeHTML(q)}» یافت نشد`,
      highlight: q,
      headerLabel: `${toFa(matches.length)} نتیجه`,
    });
  }

  /* ------------------------------------------------------------------ */
  /*  جمع‌آوری مطابقت‌ها                                                */
  /* ------------------------------------------------------------------ */
  function collectMatches(filters) {
    const T = window.TreeApp;
    const showSpouses = $("toggleSpouses")?.checked !== false;
    const out = [];
    const seenKeys = new Set();

    for (const id in T.people) {
      const p = getPerson(id);
      if (!p) continue;

      // dedupe by _key (افراد چند-شاخه یک‌بار)
      if (p._key) {
        if (seenKeys.has(p._key)) continue;
      }

      if (!showSpouses && p.familyRole === "spouse") continue;

      /* ---- متن ---- */
      if (filters.text) {
        const q = filters.text.toLowerCase();
        const parents = parentsOf(id).map((x) => getPerson(x).name).join(" ");
        const hay = [p.name, p.family, parents, p.place || "", p.note || ""].join(" ").toLowerCase();
        if (!hay.includes(q)) continue;
      }

      /* ---- نام ---- */
      if (filters.name && !(p.name || "").toLowerCase().includes(filters.name.toLowerCase())) continue;
      /* ---- نام خانوادگی ---- */
      if (filters.family && !(p.family || "").toLowerCase().includes(filters.family.toLowerCase())) continue;
      /* ---- جنسیت ---- */
      if (filters.gender && p.gender !== filters.gender) continue;
      /* ---- وضعیت ---- */
      if (filters.status) {
        const d = isDeceased(p);
        if (filters.status === "alive" && d) continue;
        if (filters.status === "deceased" && !d) continue;
      }
      /* ---- سال تولد ---- */
      if (filters.birthFrom) {
        const by = parseYear(p.birthYear);
        if (isNaN(by) || by < parseYear(filters.birthFrom)) continue;
      }
      if (filters.birthTo) {
        const by = parseYear(p.birthYear);
        if (isNaN(by) || by > parseYear(filters.birthTo)) continue;
      }
      /* ---- سال وفات ---- */
      if (filters.deathFrom) {
        const dy = parseYear(p.deathYear);
        if (isNaN(dy) || dy < parseYear(filters.deathFrom)) continue;
      }
      if (filters.deathTo) {
        const dy = parseYear(p.deathYear);
        if (isNaN(dy) || dy > parseYear(filters.deathTo)) continue;
      }
      /* ---- محل ---- */
      if (filters.place && !(p.place || "").toLowerCase().includes(filters.place.toLowerCase())) continue;
      /* ---- دارای عکس ---- */
      if (filters.hasPhoto && !p.photo) continue;

      if (p._key) seenKeys.add(p._key);
      out.push(id);
    }

    // sort برای متن
    if (filters.text) {
      const q = filters.text.toLowerCase();
      out.sort((a, b) => {
        const na = (getPerson(a).name || "").toLowerCase();
        const nb = (getPerson(b).name || "").toLowerCase();
        const sa = na.startsWith(q) ? 0 : na.includes(q) ? 1 : 2;
        const sb = nb.startsWith(q) ? 0 : nb.includes(q) ? 1 : 2;
        return sa - sb;
      });
    }
    return out;
  }

  /* ------------------------------------------------------------------ */
  /*  Rendering                                                         */
  /* ------------------------------------------------------------------ */
  function renderResultsInto(container, ids, opts) {
    if (!container) return;
    container.innerHTML = "";

    if (!ids.length) {
      container.innerHTML = `
        <div class="search-empty">
          <div class="search-empty-icon">🔍</div>
          <div>${opts.emptyMessage || "نتیجه‌ای یافت نشد"}</div>
        </div>`;
      container.hidden = false;
      return;
    }

    const header = document.createElement("div");
    header.className = "search-results-header";
    header.innerHTML = `<span>${opts.headerLabel || ""}</span>${opts.highlight ? `<span>«${escapeHTML(opts.highlight)}»</span>` : ""}`;
    container.appendChild(header);

    const list = document.createElement("div");
    list.className = "search-results-list";

    const slice = ids.slice(0, 25);
    currentResults = slice;
    activeIndex = -1;
    slice.forEach((id) => list.appendChild(renderItem(id, opts.highlight)));

    if (ids.length > 25) {
      const more = document.createElement("div");
      more.className = "search-empty";
      more.style.padding = "12px 8px";
      more.innerHTML = `<span style="font-size:11.5px;opacity:.7">و ${toFa(ids.length - 25)} نتیجه دیگر — جستجو را دقیق‌تر کنید</span>`;
      list.appendChild(more);
    }

    container.appendChild(list);
    container.hidden = false;
  }

  function renderItem(id, query) {
    const p = getPerson(id);
    const parents = parentsOf(id);
    const father = parents.find((pid) => getPerson(pid).gender === "male");
    const mother = parents.find((pid) => getPerson(pid).gender === "female");
    const locs = allLocationsOf(id);
    const deceased = isDeceased(p);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "search-result-item";
    btn.dataset.personId = id;

    /* --- آواتار --- */
    const av = document.createElement("div");
    av.className = "result-avatar";
    if (p.photo) {
      const img = document.createElement("img");
      img.src = p.photo;
      img.alt = p.name || "";
      img.onerror = () => { img.remove(); av.textContent = initials(p.name); };
      av.appendChild(img);
    } else {
      av.textContent = initials(p.name);
    }
    btn.appendChild(av);

    /* --- اطلاعات --- */
    const info = document.createElement("div");
    info.className = "result-info";

    // نام + نام خانوادگی با هایلایت
    const nameEl = document.createElement("div");
    nameEl.className = "result-name";
    const fullName = [p.name, p.family].filter(Boolean).join(" ");
    nameEl.innerHTML = highlight(fullName, query);
    info.appendChild(nameEl);

    // متا (وضعیت + سال + محل)
    const meta = document.createElement("div");
    meta.className = "result-meta";
    const bits = [];
    bits.push(deceased
      ? `<span class="meta-deceased">† متوفی</span>`
      : `<span class="meta-alive">✦ زنده</span>`);

    const yrs = (p.birthYear || p.deathYear)
      ? `${p.birthYear || "?"}${p.deathYear ? " – " + p.deathYear : ""}`
      : "";
    if (yrs) bits.push(`<span>📅 ${yrs}</span>`);

    if (p.place && p.place !== "نامعلوم")
      bits.push(`<span>📍 ${escapeHTML(p.place)}</span>`);

    meta.innerHTML = bits.join("");
    info.appendChild(meta);

    // والدین
    const parentParts = [];
    if (father && getPerson(father).name && getPerson(father).name !== "نامعلوم")
      parentParts.push(`پدر: ${getPerson(father).name}`);
    if (mother && getPerson(mother).name && getPerson(mother).name !== "نامعلوم")
      parentParts.push(`مادر: ${getPerson(mother).name}`);
    if (parentParts.length) {
      const pe = document.createElement("div");
      pe.className = "result-parents";
      pe.textContent = parentParts.join(" • ");
      info.appendChild(pe);
    }

    btn.appendChild(info);

    /* --- نشان‌ها --- */
    const badges = document.createElement("div");
    badges.className = "result-badges";

    if (locs.length > 1) {
      const b = document.createElement("span");
      b.className = "result-badge branch";
      b.textContent = `⇆ ${toFa(locs.length)} شاخه`;
      badges.appendChild(b);
    }
    const role = resolveRoleLabel(p, id);
    if (role && role !== "عضو شجره نامه" && role !== "همسر") {
      const b = document.createElement("span");
      b.className = "result-badge role";
      b.textContent = role;
      badges.appendChild(b);
    }
    if (badges.children.length) btn.appendChild(badges);

    btn.addEventListener("click", () => selectResult(id));
    return btn;
  }

  function highlight(text, query) {
    const safe = escapeHTML(text);
    if (!query) return safe;
    const q = query.trim();
    if (!q) return safe;
    const esc = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    try {
      return safe.replace(new RegExp(`(${esc})`, "gi"), "<mark>$1</mark>");
    } catch (_) {
      return safe;
    }
  }

  /* ------------------------------------------------------------------ */
  /*  Advanced Search                                                   */
  /* ------------------------------------------------------------------ */
  function openAdvancedSearch() {
    if (advModal) return;
    advModal = document.createElement("div");
    advModal.className = "adv-search-modal";
    advModal.innerHTML = advHTML();
    document.body.appendChild(advModal);

    // بستن با کلیک بیرون
    advModal.addEventListener("click", (e) => { if (e.target === advModal) closeAdvancedSearch(); });
    advModal.querySelector(".adv-search-close").onclick = closeAdvancedSearch;

    // پاک کردن
    advModal.querySelector("#advClearBtn").onclick = () => {
      advModal.querySelectorAll("input, select").forEach((el) => {
        if (el.type === "checkbox") el.checked = false;
        else el.value = "";
      });
      advResults = [];
      renderResultsInto($("advResults"), [], {
        emptyMessage: "فیلترها را پر کنید تا نتایج اینجا نمایش داده شوند",
        headerLabel: "",
      });
    };

    // submit
    advModal.querySelector("#advSearchSubmit").onclick = () => {
      if (advResults.length === 0) return;
      selectResult(advResults[0]);
    };

    // live search
    advModal.querySelectorAll("input, select").forEach((el) => {
      el.addEventListener("input", runAdvanced);
      el.addEventListener("change", runAdvanced);
    });

    // Esc
    const onEsc = (e) => {
      if (e.key === "Escape") {
        closeAdvancedSearch();
        document.removeEventListener("keydown", onEsc);
      }
    };
    document.addEventListener("keydown", onEsc);

    // initial empty state
    renderResultsInto($("advResults"), [], {
      emptyMessage: "فیلترها را پر کنید تا نتایج اینجا نمایش داده شوند",
      headerLabel: "",
    });

    setTimeout(() => advModal?.querySelector("#adv-name")?.focus(), 120);
  }

  function closeAdvancedSearch() {
    if (!advModal) return;
    const el = advModal;
    advModal = null;
    el.style.animation = "searchFadeIn .18s reverse";
    setTimeout(() => el.remove(), 170);
  }

  function readFilters() {
    const g = (id) => ($(id)?.value || "").trim();
    const c = (id) => !!$(id)?.checked;
    return {
      name:      g("adv-name"),
      family:    g("adv-family"),
      gender:    g("adv-gender"),
      status:    g("adv-status"),
      birthFrom: g("adv-birth-from"),
      birthTo:   g("adv-birth-to"),
      deathFrom: g("adv-death-from"),
      deathTo:   g("adv-death-to"),
      place:     g("adv-place"),
      hasPhoto:  c("adv-has-photo"),
    };
  }

  function runAdvanced() {
    const f = readFilters();
    const any = Object.values(f).some(Boolean);
    const target = $("advResults");
    if (!target) return;

    if (!any) {
      advResults = [];
      renderResultsInto(target, [], {
        emptyMessage: "فیلترها را پر کنید تا نتایج اینجا نمایش داده شوند",
        headerLabel: "",
      });
      return;
    }

    advResults = collectMatches(f);
    renderResultsInto(target, advResults, {
      emptyMessage: "فردی با این مشخصات یافت نشد",
      highlight: f.name || "",
      headerLabel: `${toFa(advResults.length)} نتیجه`,
    });
  }

  function advHTML() {
    const cy = new Date().getFullYear();
    return `
      <div class="adv-search-panel">
        <div class="adv-search-head">
          <h3>🔎 جستجوی پیشرفته</h3>
          <button class="adv-search-close" type="button" aria-label="بستن">×</button>
        </div>
        <div class="adv-search-body">
          <div class="adv-search-grid">
            <div class="adv-field">
              <label>نام</label>
              <input type="text" id="adv-name" placeholder="نام کوچک..." autocomplete="off">
            </div>
            <div class="adv-field">
              <label>نام خانوادگی</label>
              <input type="text" id="adv-family" placeholder="نام خانوادگی..." autocomplete="off">
            </div>
            <div class="adv-field">
              <label>جنسیت</label>
              <select id="adv-gender">
                <option value="">همه</option>
                <option value="male">مرد</option>
                <option value="female">زن</option>
              </select>
            </div>
            <div class="adv-field">
              <label>وضعیت</label>
              <select id="adv-status">
                <option value="">همه</option>
                <option value="alive">زنده</option>
                <option value="deceased">متوفی</option>
              </select>
            </div>
            <div class="adv-field">
              <label>سال تولد</label>
              <div class="adv-range">
                <input type="number" id="adv-birth-from" placeholder="از" min="1200" max="${cy}">
                <span>—</span>
                <input type="number" id="adv-birth-to" placeholder="تا" min="1200" max="${cy}">
              </div>
            </div>
            <div class="adv-field">
              <label>سال وفات</label>
              <div class="adv-range">
                <input type="number" id="adv-death-from" placeholder="از" min="1200" max="${cy}">
                <span>—</span>
                <input type="number" id="adv-death-to" placeholder="تا" min="1200" max="${cy}">
              </div>
            </div>
            <div class="adv-field full">
              <label>محل زندگی</label>
              <input type="text" id="adv-place" placeholder="مثلاً: درکزی، سراوان..." autocomplete="off">
            </div>
            <div class="adv-field full">
              <label class="adv-checkbox">
                <input type="checkbox" id="adv-has-photo">
                <span>فقط افراد دارای عکس</span>
              </label>
            </div>
          </div>
          <div class="adv-search-results" id="advResults" style="margin-top:20px;"></div>
        </div>
        <div class="adv-search-foot">
          <button type="button" class="btn-secondary" id="advClearBtn">پاک کردن</button>
          <button type="button" class="btn-primary" id="advSearchSubmit">جستجو</button>
        </div>
      </div>`;
  }

  /* ------------------------------------------------------------------ */
  /*  Boot                                                              */
  /* ------------------------------------------------------------------ */
  (function waitForTreeApp(attempt) {
    if (window.TreeApp) {
      init();
      window.TreeApp.openAdvancedSearch = openAdvancedSearch;
      return;
    }
    if (attempt > 100) {
      console.warn("[Search+] TreeApp هرگز آماده نشد");
      return;
    }
    setTimeout(() => waitForTreeApp(attempt + 1), 100);
  })(0);
  
})();