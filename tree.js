/* ============================================================================
   فایل tree.js — هسته اصلی شجره‌نامه (نسخه حرفه‌ای، بهینه و کامل)
   ============================================================================ */

// ============================================================================
// 1. متغیرهای سراسری و مقداردهی اولیه (Data Initialization)
// ============================================================================
const people = {};
const marriages = [];
const keyPaths = {};
const personKey = {};
let _uid = 0;

const _newId = (p) => p + ++_uid;
const STORAGE_KEY = "shajareh-tree-data-v1";
const SCHEMA_VERSION = 2;

function _normalize(o) {
  const female = o.gender === "f" || o.gender === "female";
  const deceased = !!o.deceased || !!o.deathYear;
  const aliveFromHiatZ = o.hiatZ === true;
  return {
    name: o.name || "نامعلوم",
    family: o.family || "درکزی",
    gender: female ? "female" : "male",
    hiat: deceased && !aliveFromHiatZ ? "f" : "z",
    birthYear: o.birthYear || "",
    deathYear: o.deathYear || "",
    photo: o.photo || "",
    place: o.place || "نامعلوم",
    note: o.note || "بدون شرح",
    gallery: Array.isArray(o.gallery) ? o.gallery : [],
    newRole: o.newRole || "",
  };
}

function _addNode(node) {
  const mainId = _newId("p");
  people[mainId] = { ..._normalize(node), familyRole: "lineage" };

  if (node.key) {
    personKey[mainId] = node.key;
    people[mainId]._key = node.key;
    (keyPaths[node.key] = keyPaths[node.key] || []).push(mainId);
  }

  if (Array.isArray(node.spouses) && node.spouses.length > 0) {
    node.spouses.forEach((sp) => {
      const spouseId = _newId("s");
      people[spouseId] = { ..._normalize(sp), familyRole: "spouse" };
      if (sp.key) {
        personKey[spouseId] = sp.key;
        people[spouseId]._key = sp.key;
        (keyPaths[sp.key] = keyPaths[sp.key] || []).push(spouseId);
      }
      const childIds = (sp.children || []).map(_addNode);
      marriages.push({ id: _newId("m"), spouses: [mainId, spouseId], children: childIds });
    });
    if (node.children && node.children.length) {
      const childIds = node.children.map(_addNode);
      marriages.push({ id: _newId("m"), spouses: [mainId], children: childIds });
    }
  } else {
    let spouseId = null;
    if (node.spouse) {
      spouseId = _newId("s");
      people[spouseId] = { ..._normalize(node.spouse), familyRole: "spouse" };
      if (node.spouse.key) {
        personKey[spouseId] = node.spouse.key;
        people[spouseId]._key = node.spouse.key;
        (keyPaths[node.spouse.key] = keyPaths[node.spouse.key] || []).push(spouseId);
      }
    }
    const childIds = (node.children || []).map(_addNode);
    if (spouseId || childIds.length) {
      marriages.push({ id: _newId("m"), spouses: spouseId ? [mainId, spouseId] : [mainId], children: childIds });
    }
  }
  return mainId;
}

function dataHash(obj) {
  try {
    const str = JSON.stringify(obj);
    let h = 5381;
    for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) & 0xffffffff;
    return h.toString(36);
  } catch (_) { return ""; }
}

function migrateData(data) {
  const v = data.schemaVersion || 1;
  if (v < 2) {
    Object.keys(data.people || {}).forEach((id) => {
      const p = data.people[id];
      if (!Array.isArray(p.gallery)) p.gallery = [];
      if (typeof p.newRole !== "string") p.newRole = "";
    });
    data.schemaVersion = 2;
  }
  return data;
}

const _sourceHash = typeof familyData !== "undefined" && familyData
  ? dataHash(familyData)
  : typeof familyTree !== "undefined"
    ? dataHash(familyTree)
    : "";

let rootPersonIds = [];
let _loadedFromStorage = false;

(function tryLoadFromStorage() {
  if (!_sourceHash) return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (!data || data.hash !== _sourceHash || !data.people || !data.marriages) return;

    migrateData(data);

    Object.assign(people, data.people);
    data.marriages.forEach((m) => marriages.push(m));
    rootPersonIds = data.rootPersonIds || [];

    Object.keys(people).forEach((id) => {
      const p = people[id];
      if (!Array.isArray(p.gallery)) p.gallery = [];
      if (p._key) {
        personKey[id] = p._key;
        (keyPaths[p._key] = keyPaths[p._key] || []).push(id);
      }
    });

    let maxId = 0;
    [...Object.keys(people), ...marriages.map((m) => m.id)].forEach((id) => {
      const match = String(id).match(/(\d+)$/);
      if (match) maxId = Math.max(maxId, parseInt(match[1]));
    });
    _uid = maxId;
    _loadedFromStorage = true;
  } catch (e) { console.warn("Storage load failed:", e); }
})();

if (!_loadedFromStorage) {
  if (typeof familyData !== "undefined" && familyData && familyData.people) {
    migrateData(familyData);
    Object.assign(people, familyData.people);
    familyData.marriages.forEach((m) => marriages.push(m));
    rootPersonIds = familyData.rootPersonIds || [];
    Object.keys(people).forEach((id) => {
      const p = people[id];
      if (!Array.isArray(p.gallery)) p.gallery = [];
      if (p._key) { personKey[id] = p._key; (keyPaths[p._key] = keyPaths[p._key] || []).push(id); }
    });
    let maxId = 0;
    [...Object.keys(people), ...marriages.map((m) => m.id)].forEach((id) => {
      const match = String(id).match(/(\d+)$/);
      if (match) maxId = Math.max(maxId, parseInt(match[1]));
    });
    _uid = maxId;
  } else if (typeof familyTree !== "undefined") {
    rootPersonIds = [_addNode(familyTree)];
  }
}


// ============================================================================
// 2. منطق اصلی برنامه (Application Core)
// ============================================================================
(function () {
  "use strict";

  let scale = 1;
  let personCardEls = {};
  let expanded = new Set();
  const $ = (id) => document.getElementById(id);

  const ROLE_LABELS = {
    h: "توافق", n: "قرارداد", m: "عضو شجره نامه", member: "عضو شجره نامه", lineage: "عضو شجره نامه",
    w: "همسر", spouse: "همسر", w1: "همسر اول", spouse1: "همسر اول", "1": "همسر اول",
    w2: "همسر دوم", spouse2: "همسر دوم", "2": "همسر دوم", w3: "همسر سوم", spouse3: "همسر سوم", "3": "همسر سوم",
    w4: "همسر چهارم", spouse4: "همسر چهارم", "4": "همسر چهارم", w5: "همسر پنجم", spouse5: "همسر پنجم", "5": "همسر پنجم",
  };

  // --- کش برای عملکرد بهتر ---
  let _parentsCache = null;
  let _childrenCache = null;
  let _unionsCache = null;

  function invalidateCache() {
    _parentsCache = null;
    _childrenCache = null;
    _unionsCache = null;
  }

  // --- توابع کمکی ---
  const getPerson = (id) => people[id] || {
    name: "نامشخص", family: "درکزی", hiat: "z", gender: "male",
    birthYear: "", deathYear: "", photo: "", place: "", note: "",
    familyRole: "spouse", gallery: [], newRole: "",
  };

  const unionsOf = (id) => {
    if (!_unionsCache) {
      _unionsCache = new Map();
      marriages.forEach((m) => {
        m.spouses?.forEach((s) => {
          if (!_unionsCache.has(s)) _unionsCache.set(s, []);
          _unionsCache.get(s).push(m);
        });
      });
    }
    return _unionsCache.get(id) || [];
  };

  const parentsOf = (id) => {
    if (!_parentsCache) {
      _parentsCache = new Map();
      marriages.forEach((m) => {
        m.children?.forEach((c) => {
          if (!_parentsCache.has(c)) _parentsCache.set(c, []);
          const arr = _parentsCache.get(c);
          m.spouses.forEach((p) => { if (!arr.includes(p)) arr.push(p); });
        });
      });
    }
    return _parentsCache.get(id) || [];
  };

  const childrenOf = (id) => {
    if (!_childrenCache) {
      _childrenCache = new Map();
      marriages.forEach((m) => {
        m.spouses?.forEach((s) => {
          if (!_childrenCache.has(s)) _childrenCache.set(s, []);
          const arr = _childrenCache.get(s);
          m.children?.forEach((c) => { if (!arr.includes(c)) arr.push(c); });
        });
      });
    }
    return _childrenCache.get(id) || [];
  };

  const otherSpouse = (m, id) => (m.spouses || []).find((x) => x !== id) || null;
  const years = (p) => (p.birthYear || p.deathYear) ? `${p.birthYear || "?"}  —  ${p.deathYear || ""}` : "";
  const toFa = (n) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
  const escapeHTML = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[c]));

  function saveState() {
    try {
      invalidateCache();
      const data = {
        schemaVersion: SCHEMA_VERSION,
        hash: _sourceHash,
        people: JSON.parse(JSON.stringify(people)),
        marriages: JSON.parse(JSON.stringify(marriages)),
        rootPersonIds: JSON.parse(JSON.stringify(rootPersonIds)),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) { console.warn("Save failed:", e); throw e; }
  }

  function exportData() {
    try {
      const payload = {
        schemaVersion: SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        people: JSON.parse(JSON.stringify(people)),
        marriages: JSON.parse(JSON.stringify(marriages)),
        rootPersonIds: JSON.parse(JSON.stringify(rootPersonIds)),
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      const stamp = new Date().toISOString().slice(0, 10);
      a.href = URL.createObjectURL(blob);
      a.download = `shajareh-backup-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 100);
    } catch (e) {
      console.warn("Export failed:", e);
      alert("خطا در خروجی گرفتن: " + e.message);
    }
  }

  async function importData(file) {
    try {
      const txt = await file.text();
      const data = JSON.parse(txt);
      if (!data || !data.people || !data.marriages) {
        alert("فایل معتبر نیست");
        return;
      }
      if (!confirm("داده‌های فعلی با فایل جایگزین شوند؟ این کار قابل بازگشت نیست.")) return;

      migrateData(data);

      Object.keys(people).forEach((k) => delete people[k]);
      marriages.length = 0;

      Object.assign(people, data.people);
      data.marriages.forEach((m) => marriages.push(m));
      rootPersonIds = data.rootPersonIds || [];
      invalidateCache();

      Object.keys(people).forEach((id) => {
        const p = people[id];
        if (p._key) {
          personKey[id] = p._key;
          (keyPaths[p._key] = keyPaths[p._key] || []).push(id);
        }
      });

      let maxId = 0;
      [...Object.keys(people), ...marriages.map((m) => m.id)].forEach((id) => {
        const match = String(id).match(/(\d+)$/);
        if (match) maxId = Math.max(maxId, parseInt(match[1]));
      });
      _uid = maxId;

      expanded.clear();
      saveState();
      renderTree();
      alert("داده‌ها با موفقیت بازیابی شد");
    } catch (e) {
      console.warn("Import failed:", e);
      alert("خطا در بازیابی: " + e.message);
    }
  }

  function pickImportFile() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) importData(file);
    };
    input.click();
  }

  function autoOrdinal(personId) {
    const unions = unionsOf(personId);
    if (!unions.length) return { n: 0, total: 0 };
    const m = unions[0]; const sp = otherSpouse(m, personId);
    if (!sp) return { n: 0, total: 0 };
    const spUnions = unionsOf(sp);
    if (spUnions.length <= 1) return { n: 0, total: spUnions.length };
    const idx = spUnions.findIndex((x) => x.id === m.id);
    return { n: idx >= 0 ? idx + 1 : 0, total: spUnions.length };
  }

  function resolveRoleLabel(person, personId) {
    const raw = (person.newRole || "").trim();
    if (!raw) {
      if (person.familyRole === "spouse") {
        const { n, total } = autoOrdinal(personId);
        if (n && total > 1) {
          const ordinals = ["اول", "دوم", "سوم", "چهارم", "پنجم"];
          return "همسر " + (ordinals[n - 1] || String(n));
        }
        return "همسر";
      }
      return "عضو شجره نامه";
    }
    const key = raw.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(ROLE_LABELS, key)) return ROLE_LABELS[key];
    if (key === "auto") {
      const { n, total } = autoOrdinal(personId);
      if (n && total > 1) {
        const ordinals = ["اول", "دوم", "سوم", "چهارم", "پنجم"];
        return "همسر " + (ordinals[n - 1] || String(n));
      }
      return "همسر";
    }
    return raw;
  }

  function allLocationsOf(id) {
    const key = personKey[id];
    return key ? (keyPaths[key] || []) : [];
  }

  function describeBranch(locId) {
    const lines = [];
    const parents = parentsOf(locId);
    const father = parents.find((pid) => getPerson(pid).gender === "male");
    const mother = parents.find((pid) => getPerson(pid).gender === "female");
    const parentParts = [];
    if (father) parentParts.push("پدر: " + getPerson(father).name);
    if (mother) parentParts.push("مادر: " + getPerson(mother).name);

    if (parentParts.length) lines.push("👤 " + parentParts.join("  •  "));
    else { lines.push("👤 شاخه‌ی همسر (بدون والد ثبت‌شده)"); return lines.join("\n"); }

    const fatherRole = father ? getPerson(father).familyRole : null;
    const motherRole = mother ? getPerson(mother).familyRole : null;
    let lineageParent = null, sideLabel = "";

    if (fatherRole === "lineage") { lineageParent = father; sideLabel = "پدری"; }
    else if (motherRole === "lineage") { lineageParent = mother; sideLabel = "مادری"; }
    else if (father) { lineageParent = father; sideLabel = "پدری"; }

    if (lineageParent) {
      const gpParents = parentsOf(lineageParent);
      const gpList = [];
      gpParents.forEach((gid) => {
        const g = getPerson(gid);
        const label = (g.gender === "male" ? "پدربزرگ " : "مادربزرگ ") + sideLabel;
        gpList.push(label + ": " + g.name);
      });
      if (gpList.length) {
        const icon = sideLabel === "پدری" ? "👴" : "👵";
        lines.push(icon + " " + gpList.join("  •  "));
      }
    }
    return lines.join("\n");
  }

  // --- ساخت کارت‌ها ---
  function placeholderIcon() {
    const d = document.createElement("div");
    d.innerHTML = '<svg viewBox="0 0 80 80"><circle cx="40" cy="29" r="15" fill="currentColor"/><path d="M14 70c2-18 13-27 26-27s24 9 26 27" fill="currentColor"/></svg>';
    return d.firstChild;
  }

  function avatar(p, profile = false) {
    const d = document.createElement("div");
    d.className = profile ? "profile-avatar" : "avatar";
    if (p.photo) {
      const img = document.createElement("img");
      img.src = p.photo; 
      img.alt = p.name;
      img.onerror = () => 
      {
        console.warn(
          "تصویر بارگذاری نشد",
          p.photo,
          "| شخص:",
          p.name,
          "| مسیر کامل:",
          new URL(p.photo, location.href).href
        );
        d.innerHTML = ""; 
        d.appendChild(placeholderIcon()); 
      };
      img.onload = ()=> console.log("تصویر بارگذاری شد:",p.photo, "برای", p.name);
      d.appendChild(img);
      d.style.cursor = "zoom-in";
      d.addEventListener("click", (e) => { e.stopPropagation(); openPhotoLightbox(p.photo); });
    } else d.appendChild(placeholderIcon());
    return d;
  }

  function buildCard(id, opts = {}) {
    const p = getPerson(id);
    const card = document.createElement("div");

    let depth = 0, current = id, visited = new Set();
    while (current && !visited.has(current)) {
      visited.add(current);
      const parents = parentsOf(current);
      if (parents.length > 0) { current = parents[0]; depth++; } else break;
    }

    card.dataset.role = opts.isSpouse ? "spouse" : "main";
    card.className = `person-card ${p.gender === "female" ? "female" : "male"}${opts.selected ? " selected" : ""} gen-${Math.min(depth + 1, 5)}`;
    card.dataset.personId = id;

    if (p.hiat === "z") card.insertAdjacentHTML("beforeend", '<span class="alive"></span>');
    if (unionsOf(id).length > 1) card.insertAdjacentHTML("beforeend", '<span class="couple-mark"><i></i><i></i></span>');

    const locs = allLocationsOf(id);
    if (locs.length > 1) {
      const btn = document.createElement("button");
      btn.type = "button"; btn.className = "goto-branch-btn"; btn.title = "این شخص در " + locs.length + " شاخه وجود دارد"; btn.textContent = "⇆";
      btn.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); openBranchMenu(id, btn); });
      card.appendChild(btn);
    }

    const role = document.createElement("div");
    role.className = "family-role-label";
    role.textContent = resolveRoleLabel(p, id);
    if ((p.newRole || "").trim()) { role.classList.add("custom-role"); role.dataset.rawRole = p.newRole.trim(); }
    card.appendChild(role);

    if (p.hiat === "f") card.insertAdjacentHTML("beforeend", '<div class="family-hiat-label"></div>');

    card.appendChild(avatar(p));
    card.insertAdjacentHTML("beforeend", `<div class="person-name">${escapeHTML(p.name)}</div><div class="person-family-label">${escapeHTML(p.family)}</div>`);
    if (years(p)) card.insertAdjacentHTML("beforeend", `<div class="person-years">${years(p)}</div>`);

    card.addEventListener("click", () => openPerson(id));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
        e.preventDefault();
        openPerson(id);
      }
    });
    card.tabIndex = 0;
    personCardEls[id] = card;
    return card;
  }

  // --- رندر درخت ---
  function renderSubtree(id, isRoot = false) {
    const showSpouses = document.getElementById('toggleSpouses')?.checked !== false;
    const sub = document.createElement("div");
    sub.className = "subtree";
    const unions = unionsOf(id);

    if (!unions.length) {
      const row = document.createElement("div");
      row.className = "person-row";
      row.appendChild(buildCard(id, { isRoot }));
      sub.appendChild(row);
      return sub;
    }

    if (unions.length === 1) {
      const m = unions[0];
      const sid = otherSpouse(m, id);
      const spPerson = sid ? getPerson(sid) : null;
      const isUnknown = !sid || !spPerson.name || spPerson.name === "نامعلوم" || spPerson.name === "نامشخص";

      const coupleRow = document.createElement("div");

      if (showSpouses && !isUnknown) {
        coupleRow.className = "person-row single-couple";
        coupleRow.dataset.mainPersonId = id;
        coupleRow.appendChild(buildCard(id, { isRoot }));

        if (m.children?.length) {
          const chKey = "ch-" + m.id;
          const chOpen = expanded.has(chKey);
          const chBtn = document.createElement("button");
          chBtn.type = "button"; chBtn.className = "marriage-link has-children horizontal-link"; chBtn.innerHTML = `<span>${chOpen ? "−" : "+"}</span>`;
          chBtn.addEventListener("click", (e) => {
            e.preventDefault(); e.stopPropagation();
            expanded.has(chKey) ? expanded.delete(chKey) : expanded.add(chKey);
            renderTree();
          });
          coupleRow.appendChild(chBtn);
        }
        coupleRow.appendChild(buildCard(sid, { isSpouse: true }));
      } else {
        coupleRow.className = "person-row";
        coupleRow.appendChild(buildCard(id, { isRoot }));

        if (m.children?.length) {
          const chKey = "ch-" + m.id;
          const chOpen = expanded.has(chKey);
          const chBtn = document.createElement("button");
          chBtn.type = "button"; chBtn.className = "marriage-link has-children"; chBtn.innerHTML = `<span>${chOpen ? "−" : "+"}</span>`;
          chBtn.addEventListener("click", (e) => {
            e.preventDefault(); e.stopPropagation();
            expanded.has(chKey) ? expanded.delete(chKey) : expanded.add(chKey);
            renderTree();
          });
          coupleRow.appendChild(chBtn);
        }
      }

      sub.appendChild(coupleRow);

      if (m.children?.length) {
        const chPanel = document.createElement("div");
        chPanel.className = "children-panel"; chPanel.hidden = !expanded.has("ch-" + m.id);
        const cr = document.createElement("div"); cr.className = "children-row" + (m.children.length === 1 ? " single" : "");
        m.children.forEach((cid) => {
          const stub = document.createElement("div"); stub.className = "child-stub"; stub.appendChild(renderSubtree(cid, false)); cr.appendChild(stub);
        });
        chPanel.appendChild(cr); sub.appendChild(chPanel);
      }
      return sub;
    }

    const row = document.createElement("div");
    row.className = "person-row";
    row.appendChild(buildCard(id, { isRoot }));
    sub.appendChild(row);

    if (!showSpouses) {
      const allChildren = [];
      unions.forEach((m) => m.children?.forEach((c) => { if (!allChildren.includes(c)) allChildren.push(c); }));

      if (allChildren.length > 0) {
        const chKey = "ch-all-" + id;
        const chOpen = expanded.has(chKey);
        const chBtn = document.createElement("button");
        chBtn.type = "button"; chBtn.className = "marriage-link has-children"; chBtn.innerHTML = `<span>${chOpen ? "−" : "+"}</span>`;
        chBtn.addEventListener("click", (e) => {
          e.preventDefault(); e.stopPropagation();
          expanded.has(chKey) ? expanded.delete(chKey) : expanded.add(chKey);
          renderTree();
        });
        row.appendChild(chBtn);

        const chPanel = document.createElement("div");
        chPanel.className = "children-panel"; chPanel.hidden = !chOpen;
        const cr = document.createElement("div"); cr.className = "children-row" + (allChildren.length === 1 ? " single" : "");
        allChildren.forEach((cid) => {
          const stub = document.createElement("div"); stub.className = "child-stub"; stub.appendChild(renderSubtree(cid, false)); cr.appendChild(stub);
        });
        chPanel.appendChild(cr); sub.appendChild(chPanel);
      }
      return sub;
    }

    const spKey = "sp-" + id;
    const spOpen = expanded.has(spKey);
    const spBtn = document.createElement("button");
    spBtn.type = "button"; spBtn.className = "marriage-link has-children"; spBtn.innerHTML = `<span>${spOpen ? "−" : "+"}</span>`;
    spBtn.addEventListener("click", (e) => {
      e.preventDefault(); e.stopPropagation();
      expanded.has(spKey) ? expanded.delete(spKey) : expanded.add(spKey);
      renderTree();
    });
    row.appendChild(spBtn);

    const spousesPanel = document.createElement("div");
    spousesPanel.className = "spouses-panel"; spousesPanel.hidden = !spOpen;

    unions.forEach((m) => {
      const sid = otherSpouse(m, id);
      const spPerson = sid ? getPerson(sid) : null;
      const isUnknown = !sid || !spPerson.name || spPerson.name === "نامعلوم" || spPerson.name === "نامشخص";
      if (isUnknown && !m.children?.length) return;

      const block = document.createElement("div");
      block.className = "spouse-block";

      const sRow = document.createElement("div");
      sRow.className = "person-row";

      if (!isUnknown && spPerson) sRow.appendChild(buildCard(sid, { isSpouse: true }));

      if (m.children?.length) {
        const chKey = "ch-" + m.id;
        const chOpen = expanded.has(chKey);
        const chBtn = document.createElement("button");
        chBtn.type = "button"; chBtn.className = "marriage-link has-children"; chBtn.innerHTML = `<span>${chOpen ? "−" : "+"}</span>`;
        chBtn.addEventListener("click", (e) => {
          e.preventDefault(); e.stopPropagation();
          expanded.has(chKey) ? expanded.delete(chKey) : expanded.add(chKey);
          renderTree();
        });
        sRow.appendChild(chBtn);
      }
      block.appendChild(sRow);

      if (m.children?.length) {
        const chPanel = document.createElement("div");
        chPanel.className = "children-panel"; chPanel.hidden = !expanded.has("ch-" + m.id);
        const cr = document.createElement("div"); cr.className = "children-row" + (m.children.length === 1 ? " single" : "");
        m.children.forEach((cid) => {
          const stub = document.createElement("div"); stub.className = "child-stub"; stub.appendChild(renderSubtree(cid, false)); cr.appendChild(stub);
        });
        chPanel.appendChild(cr); block.appendChild(chPanel);
      }
      spousesPanel.appendChild(block);
    });
    sub.appendChild(spousesPanel);
    return sub;
  }

  function renderTree() {
    const root = $("treeRoot");
    if (!root) return;
    root.innerHTML = "";
    personCardEls = {};

    const canvas = $("treeCanvas");
    if (canvas) {
      canvas.style.paddingLeft = "100px";
      canvas.style.paddingRight = "100px";
      canvas.style.boxSizing = "content-box";
    }

    (rootPersonIds || []).forEach((id) => root.appendChild(renderSubtree(id, true)));
    if (!root.children.length) root.innerHTML = '<div style="padding:50px;color:#777">هنوز فردی ثبت نشده است.</div>';

    requestAnimationFrame(() => {
      drawConnectors();
      setTimeout(drawConnectors, 100);
    });
  }

  // --- رسم خطوط اتصال ---
  function drawConnectors() {
    const canvas = document.getElementById("treeCanvas");
    const svg = document.getElementById("connectorLayer");
    if (!canvas || !svg) return;

    const cRect = canvas.getBoundingClientRect();
    const sc = scale || 1;

    const toLocal = (el) => {
      const r = el.getBoundingClientRect();
      return {
        cx: (r.left - cRect.left + r.width / 2) / sc,
        cy: (r.top - cRect.top + r.height / 2) / sc,
        top: (r.top - cRect.top) / sc,
        bottom: (r.top - cRect.top + r.height) / sc,
        left: (r.left - cRect.left) / sc,
        right: (r.left - cRect.left + r.width) / sc
      };
    };

    const w = canvas.offsetWidth, h = canvas.offsetHeight;
    svg.setAttribute("width", w); svg.setAttribute("height", h); svg.setAttribute("viewBox", `0 0 ${w} ${h}`);

    let marriageD = "", childrenD = "";
    const heartPoints = [], pulsePoints = [];
    const showSpouses = document.getElementById('toggleSpouses')?.checked !== false;

    document.querySelectorAll(".subtree").forEach((sub) => {
      if (!sub.offsetParent) return;
      const spouseRow = sub.querySelector(":scope > .person-row.single-couple");

      if (spouseRow && showSpouses) {
        const mainCard = spouseRow.querySelector('.person-card[data-role="main"]');
        const spouseCard = spouseRow.querySelector('.person-card[data-role="spouse"]');
        const btn = spouseRow.querySelector(".marriage-link");

        if (mainCard && spouseCard && btn) {
          const r1 = toLocal(mainCard), r2 = toLocal(spouseCard), rb = toLocal(btn);
          marriageD += `M ${r1.right} ${r1.cy} L ${rb.left} ${rb.cy} `;
          marriageD += `M ${rb.right} ${rb.cy} L ${r2.left} ${r2.cy} `;
          heartPoints.push({ x: rb.cx, y: rb.cy, isSingle: true, horizontal: true });
        }
      } else if (showSpouses) {
        const spousesPanel = sub.querySelector(":scope > .spouses-panel:not([hidden])");
        if (!spousesPanel) return;
        const mainCard = sub.querySelector(":scope > .person-row > .person-card");
        if (!mainCard) return;

        const pr = toLocal(mainCard), px = pr.cx, py = pr.bottom;
        const anchors = [];
        spousesPanel.querySelectorAll(":scope > .spouse-block > .person-row > .person-card").forEach((card) => {
          const cr = toLocal(card); anchors.push({ x: cr.cx, y: cr.top - 22 });
        });
        spousesPanel.querySelectorAll(":scope > .spouse-block > .person-row > .marriage-link").forEach((btn) => {
          if (!btn.parentElement.querySelector('.person-card')) { const br = toLocal(btn); anchors.push({ x: br.cx, y: br.top - 22 }); }
        });

        if (!anchors.length) return;
        const minTop = Math.min(...anchors.map((a) => a.y));
        let busY = minTop - Math.max(22, (minTop - py) * 0.4);
        if (busY < py + 14) busY = py + 14;
        if (busY > minTop - 10) busY = (py + minTop) / 2;

        marriageD += `M ${px} ${py} L ${px} ${busY} `;
        const xs = anchors.map((a) => a.x), minX = Math.min(...xs, px), maxX = Math.max(...xs, px);
        if (maxX > minX) marriageD += `M ${minX} ${busY} L ${maxX} ${busY} `;
        anchors.forEach((a) => {
          const midY = (busY + a.y) / 2;
          marriageD += `M ${a.x} ${busY} C ${a.x} ${midY}, ${a.x} ${midY}, ${a.x} ${a.y} `;
        });
        heartPoints.push({ x: (minX + maxX) / 2, y: busY, isSingle: false });
      }
    });

    document.querySelectorAll(".children-panel:not([hidden])").forEach((panel) => {
      if (!panel.offsetParent) return;
      const parentBlock = panel.parentElement;
      let startEl = null;

      if (parentBlock.classList.contains("spouse-block")) startEl = parentBlock.querySelector(":scope > .person-row > .marriage-link");
      else if (parentBlock.classList.contains("subtree")) startEl = parentBlock.querySelector(":scope > .person-row > .marriage-link") || parentBlock.querySelector(":scope > .person-row.single-couple > .marriage-link");

      if (!startEl || !startEl.offsetParent) return;
      const pr = toLocal(startEl), px = pr.cx, py = pr.bottom;

      const anchors = [];
      panel.querySelectorAll(":scope > .children-row > .child-stub > .subtree > .person-row > .person-card").forEach((card) => {
        if (card.dataset.role === "main") { const cr = toLocal(card); anchors.push({ x: cr.cx, y: cr.top - 22 }); }
      });

      if (!anchors.length) return;
      const minTop = Math.min(...anchors.map((a) => a.y));
      let busY = minTop - Math.max(16, (minTop - py) * 0.35);
      if (busY < py + 10) busY = py + 10;
      if (busY > minTop - 6) busY = (py + minTop) / 2;

      childrenD += `M ${px} ${py} L ${px} ${busY} `;
      const xs = anchors.map((a) => a.x), minX = Math.min(...xs, px), maxX = Math.max(...xs, px);
      if (maxX > minX) childrenD += `M ${minX} ${busY} L ${maxX} ${busY} `;

      anchors.forEach((a) => {
        const midY = (busY + a.y) / 2;
        childrenD += `M ${a.x} ${busY} C ${a.x} ${midY}, ${a.x} ${midY}, ${a.x} ${a.y} `;
        pulsePoints.push({ x: a.x, y: a.y, type: 'children' });
      });
    });

    let html = "";
    if (childrenD) html += `<path class="conn-children tree-texture path-draw" d="${childrenD}"/>`;
    if (marriageD) html += `<path class="conn-marriage tree-texture path-draw" d="${marriageD}"/>`;

    pulsePoints.forEach((pt) => {
      const cls = pt.type === 'marriage' ? 'pulse-marriage' : 'pulse-children';
      html += `<circle class="pulse-dot ${cls}" cx="${pt.x}" cy="${pt.y}" r="3.5" />`;
      html += `<circle class="pulse-ring ${cls}" cx="${pt.x}" cy="${pt.y}" r="3.5" />`;
    });
    heartPoints.forEach((hp) => {
      html += `<circle cx="${hp.x}" cy="${hp.y}" r="14" fill="#fff" stroke="#d4af37" stroke-width="2.5" class="heart-bg" />`;
      html += `<circle class="pulse-ring pulse-marriage heart-pulse" cx="${hp.x}" cy="${hp.y}" r="14" />`;
      html += `<text class="conn-heart" x="${hp.x}" y="${hp.y + 1}" text-anchor="middle" dominant-baseline="central">♥</text>`;
    });

    svg.innerHTML = html;
    setTimeout(() => {
      svg.querySelectorAll('.path-draw').forEach((path) => {
        const length = path.getTotalLength();
        path.style.strokeDasharray = length; path.style.strokeDashoffset = length;
        path.getBoundingClientRect(); path.style.strokeDashoffset = '0';
      });
    }, 10);
  }

  // --- تعاملات، ناوبری و پنل‌ها ---
function showAncestry(personId) {
  const ancestry = []; 
  let current = personId; 
  const visited = new Set();
  
  while (current && !visited.has(current)) {
    visited.add(current);
    const p = getPerson(current); 
    ancestry.push({ id: current, name: p.name, gender: p.gender });
    const parents = parentsOf(current); 
    if (parents.length) current = parents[0]; else break;
  }
  ancestry.reverse();

  const bar = $("ancestry-bar"); 
  if (!bar) return;
  
  const key = personKey[personId], isCross = key && keyPaths[key] && keyPaths[key].length > 1;
  let badge = "";
  
  if (isCross) {
    badge = '<span class="anc-side both">هر دو شاخه</span>';
  } else {
    const directParents = parentsOf(personId); 
    let sideGender = null;
    if (directParents.length > 0) sideGender = getPerson(directParents[0]).gender;
    else { 
      const u = unionsOf(personId)[0]; 
      if (u) { 
        const sp = otherSpouse(u, personId); 
        if (sp) sideGender = getPerson(sp).gender; 
      } 
    }
    if (sideGender === "female") badge = '<span class="anc-side">از طرف مادر</span>';
    else if (sideGender === "male") badge = '<span class="anc-side">از طرف پدر</span>';
  }

  bar.style.display = "flex";
  
  // ساخت HTML جدید با استفاده از کلاس‌های زیبا
  let html = badge;
  ancestry.forEach((it, index) => {
    const isCurrent = it.id === personId;
    const nodeClass = isCurrent ? "ancestry-node current" : "ancestry-node";
    const nameHTML = escapeHTML(it.name);
    
    if (index > 0) {
      html += '<span class="ancestry-sep">‹</span>'; // فلش رو به چپ برای RTL
    }
    html += `<span class="${nodeClass}" data-id="${it.id}">${nameHTML}</span>`;
  });
  
  bar.innerHTML = html;

  // اسکرول خودکار به انتهای سلسله مراتب (سمت چپ در RTL) برای دیدن فرد انتخاب شده
  setTimeout(() => {
    bar.scrollLeft = 0; // در RTL، صفر یعنی انتهای سمت چپ
  }, 50);
}


















  function getPathToRoot(personId) {
    const path = new Set(); let current = personId;
    while (current) {
      path.add(current); const parents = parentsOf(current);
      if (parents.length > 0) current = parents[0]; else break;
    }
    return path;
  }

  function openPerson(id) {
    const p = getPerson(id);
    const body = $("drawerBody"); if (!body) return;
    body.innerHTML = "";

    document.querySelectorAll('.person-card').forEach((card) => {
      card.classList.remove('dimmed', 'focus-path', 'selected', 'highlight');
    });

    const pathIds = getPathToRoot(id);
    document.querySelectorAll('.person-card').forEach((card) => {
      if (!pathIds.has(card.dataset.personId)) card.classList.add('dimmed');
      else card.classList.add('focus-path');
    });

    showAncestry(id);

    const head = document.createElement("div"); head.className = "profile-head"; head.appendChild(avatar(p, true));
    const info = document.createElement("div");
    const parents = parentsOf(id);
    const fatherId = parents.find((pid) => getPerson(pid).gender === "male");
    const motherId = parents.find((pid) => getPerson(pid).gender === "female");

    const isUnknownName = (pid) => { if (!pid) return true; const n = getPerson(pid).name; return !n || n.trim() === "" || n === "نامعلوم" || n === "نامشخص"; };
    let relationText;
    if (fatherId && motherId) {
      const father = getPerson(fatherId), mother = getPerson(motherId);
      const fName = isUnknownName(fatherId) ? "نامعلوم" : escapeHTML(father.name);
      const mName = isUnknownName(motherId) ? "نامعلوم" : escapeHTML(mother.name);
      const motherRoleLabel = resolveRoleLabel(mother, motherId);
      const showMotherRole = !isUnknownName(motherId) && motherRoleLabel && motherRoleLabel !== "همسر";
      const motherDisplay = showMotherRole ? `${mName} <small>(مادر — ${escapeHTML(motherRoleLabel)})</small>` : `${mName} (مادر)`;
      relationText = `فرزندِ ${fName} (پدر) و ${motherDisplay}`;
    } else if (fatherId) {
      relationText = `فرزندِ ${isUnknownName(fatherId) ? "نامعلوم" : escapeHTML(getPerson(fatherId).name)} (پدر)`;
    } else if (motherId) {
      relationText = `فرزندِ ${isUnknownName(motherId) ? "نامعلوم" : escapeHTML(getPerson(motherId).name)} (مادر)`;
    } else { relationText = "پرونده خانوادگی"; }

    const customLabel = (p.newRole || "").trim() ? resolveRoleLabel(p, id) : "";
    const roleBadge = customLabel ? `<div class="profile-role-badge">${escapeHTML(customLabel)}</div>` : "";

    info.innerHTML = `
      <div class="profile-name">${escapeHTML(p.name + " " + p.family)}</div>
      ${roleBadge}
      <div class="profile-relation">${relationText}</div>
      <div class="profile-status ${(p.deathYear || p.hiat === "f") ? "deceased" : "alive"}">
        ${(p.deathYear || p.hiat === "f") ? "† متوفی" : "✦ زنده"}
      </div>
      <div class="research">› درباره مورد این شخص تحقیق کنید</div>`;
    head.appendChild(info); body.appendChild(head);

    // ⭐ گالری — قبل از اعضای خانواده
    if (Array.isArray(p.gallery) && p.gallery.length) {
      const gal = document.createElement("section");
      gal.className = "profile-section";
      gal.innerHTML = '<div class="section-title"><span>گالری تصاویر　⌃</span></div>';
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gallery-btn";
      btn.textContent = `مشاهده گالری (${toFa(p.gallery.length)} تصویر)`;
      btn.onclick = () => openGallery(p.gallery, p.name);
      gal.appendChild(btn);
      body.appendChild(gal);
    }

    const fam = document.createElement("section"); fam.className = "profile-section";
    fam.innerHTML = '<div class="section-title"><span>اعضای خانواده　⌃</span></div>';
    const related = [
      ...parentsOf(id).map((x) => [x, getPerson(x).gender === "female" ? "مادر" : "پدر"]),
      ...unionsOf(id).map((m) => otherSpouse(m, id)).filter(Boolean).map((x) => [x, "همسر"]),
      ...childrenOf(id).map((x) => [x, getPerson(x).gender === "female" ? "دختر" : "پسر"]),
    ];
    const seen = new Set();
    related.forEach(([rid, role]) => {
      if (!rid || seen.has(rid)) return; seen.add(rid);
      const rp = getPerson(rid); const item = document.createElement("div"); item.className = "family-item";
      const av = document.createElement("div"); av.className = "mini-avatar";
      if (rp.photo) av.innerHTML = `<img src="${escapeHTML(rp.photo)}" alt="">`; else av.appendChild(placeholderIcon());
      item.appendChild(av);

      const t = document.createElement("div"); t.className = "family-text";
      const nameUnknown = !rp.name || rp.name === "نامعلوم" || rp.name === "نامشخص";
      const displayName = nameUnknown ? rp.name : `${rp.name} ${rp.family}`;
      t.innerHTML = `<div class="family-name">${escapeHTML(displayName)}</div><div class="family-role">${role}</div><div class="family-hiat">${rp.gender}</div>`;

      item.appendChild(t);
      item.insertAdjacentHTML("beforeend", '<span class="family-arrow">›</span>');
      item.onclick = () => handleNavigate(rid);
      fam.appendChild(item);
    });
    body.appendChild(fam);

    const facts = document.createElement("section"); facts.className = "profile-section";
    facts.innerHTML = `<div class="section-title"><span>حقایق　⌃</span></div>
      <div class="facts">
        <div class="label">تولد</div><div>${escapeHTML(p.birthYear || "--")}</div>
        <div class="label">وفات</div><div>${escapeHTML(p.deathYear || "--")}</div>
        <div class="label">محل زندگی</div><div>${escapeHTML(p.place || "--")}</div>
      </div>`;
    if (p.note) facts.insertAdjacentHTML("beforeend", `<div class="note">${escapeHTML(p.note)}</div>`);
    body.appendChild(facts);

    $("personDrawer").dataset.currentId = id;
    $("personDrawer").classList.add("open");
    $("drawerBackdrop").hidden = false;
    updateHash(id);
    setTimeout(() => $("drawerClose").focus(), 50);
  }

  function closePerson() {
    $("personDrawer").classList.remove("open");
    $("drawerBackdrop").hidden = true;
    clearHash();
  }
  function clearSelection() {
    document.querySelectorAll('.person-card').forEach((card) => {
      card.classList.remove('dimmed', 'focus-path', 'selected', 'highlight');
    });
  }

  function revealPath(id) {
    const showSpouses = document.getElementById('toggleSpouses')?.checked !== false;
    const person = getPerson(id);

    let targetIds = new Set();
    if (person.familyRole === "spouse") {
      const unions = unionsOf(id);
      if (unions.length > 0) {
        const mainSpouse = otherSpouse(unions[0], id);
        if (mainSpouse) {
          const pathToMain = getPathToRoot(mainSpouse);
          pathToMain.forEach(p => targetIds.add(p));
        }
      }
    } else {
      const path = getPathToRoot(id);
      path.forEach(p => targetIds.add(p));
    }

    targetIds.forEach((currId) => {
      const unions = unionsOf(currId);
      if (showSpouses && unions.length > 1) {
        expanded.add("sp-" + currId);
      }

      marriages.forEach((m) => {
        if (m.children?.includes(currId)) {
          if (showSpouses) {
            expanded.add("ch-" + m.id);
          } else {
            const parentId = m.spouses.find(s => unionsOf(s).some(u => u.id === m.id));
            if (parentId) {
              if (unionsOf(parentId).length > 1) expanded.add("ch-all-" + parentId);
              else expanded.add("ch-" + m.id);
            }
          }
        }
      });
    });

    if (person.familyRole === "spouse" && showSpouses) {
      const unions = unionsOf(id);
      if (unions.length > 0) {
        const mainSpouse = otherSpouse(unions[0], id);
        if (mainSpouse && unionsOf(mainSpouse).length > 1) {
          expanded.add("sp-" + mainSpouse);
        } else if (mainSpouse) {
          const m = unionsOf(mainSpouse)[0];
          if (m) expanded.add("ch-" + m.id);
        }
      }
    }

    renderTree();
  }

  function scrollToPerson(id, tries = 0) {
    const card = document.querySelector(`.person-card[data-person-id="${id}"]`);
    const vp = $("treeViewport");
    if (!card || !vp) { if (tries < 30) setTimeout(() => scrollToPerson(id, tries + 1), 100); return; }

    const vpRect = vp.getBoundingClientRect(), cardRect = card.getBoundingClientRect();
    if (cardRect.width === 0 || cardRect.height === 0) { if (tries < 30) setTimeout(() => scrollToPerson(id, tries + 1), 100); return; }

    const drawer = $("personDrawer"), drawerOpen = drawer && drawer.classList.contains("open");
    const drawerW = drawerOpen && window.innerWidth > 700 ? Math.min(430, window.innerWidth) : 0;
    const visibleW = vp.clientWidth - drawerW;
    const cardCenterX = cardRect.left + cardRect.width / 2, cardCenterY = cardRect.top + cardRect.height / 2;
    const targetX = vpRect.left + visibleW / 2, targetY = vpRect.top + vp.clientHeight / 2;
    const deltaX = targetX - cardCenterX, deltaY = targetY - cardCenterY;

    vp.scrollBy({ left: -deltaX, top: -deltaY, behavior: "smooth" });
    card.classList.add("selected"); setTimeout(() => card.classList.remove("selected"), 2200);
  }

  function handleNavigate(id) {
    revealPath(id);
    setTimeout(() => {
      openPerson(id);
      setTimeout(() => {
        scrollToPerson(id);
      }, 150);
    }, 250);
  }

  // --- Deep-link با URL ---
  function updateHash(id) {
    if (!id) return;
    const p = getPerson(id);
    const token = p._key || id;
    try { history.replaceState(null, "", "#person=" + encodeURIComponent(token)); } catch (_) { }
  }

  function clearHash() {
    try {
      if (location.hash.startsWith("#person=")) {
        history.replaceState(null, "", location.pathname + location.search);
      }
    } catch (_) { }
  }

  function resolveDeepLinkToken(token) {
    if (!token) return null;
    if (people[token]) return token;
    if (keyPaths[token] && keyPaths[token].length) return keyPaths[token][0];
    for (const pid in personKey) {
      if (personKey[pid] === token) return pid;
    }
    return null;
  }

  function handleDeepLink() {
    const m = location.hash.match(/#person=([^&]+)/);
    if (!m) return;
    const token = decodeURIComponent(m[1]);
    const id = resolveDeepLinkToken(token);
    if (!id) return;
    setTimeout(() => handleNavigate(id), 500);
  }

  // --- ناوبری: Fit / Expand / Collapse / Help ---
  function fitToScreen() {
    const vp = $("treeViewport");
    const tc = $("treeCanvas");
    if (!vp || !tc) return;
    const w = tc.scrollWidth || 1;
    const h = tc.scrollHeight || 1;
    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    scale = Math.max(0.3, Math.min(vw / w, vh / h, 1));
    applyZoom();
    vp.scrollTo({ left: 0, top: 0, behavior: "smooth" });
    requestAnimationFrame(drawConnectors);
  }

  function expandAll() {
    marriages.forEach((m) => {
      if (m.children && m.children.length) expanded.add("ch-" + m.id);
    });
    Object.keys(people).forEach((id) => {
      if (unionsOf(id).length > 1) expanded.add("sp-" + id);
    });
    renderTree();
  }

  function collapseAll() {
    expanded.clear();
    renderTree();
  }

  function showShortcutsHelp() {
    const existing = document.getElementById("shortcutsHelp");
    if (existing) { existing.remove(); return; }

    const dlg = document.createElement("div");
    dlg.id = "shortcutsHelp";
    dlg.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;direction:rtl;";
    dlg.innerHTML = `
      <div style="background:var(--cardBack,#fff);color:var(--text,#333);border-radius:16px;padding:24px;max-width:440px;width:100%;max-height:85vh;overflow-y:auto;box-shadow:0 20px 60px rgba(0,0,0,.4);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
          <h3 style="margin:0;font-size:18px;">کلیدهای میانبر</h3>
          <button id="shortcutsHelpClose" type="button"
                  style="background:none;border:none;font-size:26px;cursor:pointer;color:inherit;line-height:1;">×</button>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          <tr><td style="padding:7px 0;"><kbd>+</kbd> / <kbd>=</kbd></td><td>بزرگ‌نمایی</td></tr>
          <tr><td style="padding:7px 0;"><kbd>-</kbd></td><td>کوچک‌نمایی</td></tr>
          <tr><td style="padding:7px 0;"><kbd>0</kbd></td><td>بازنشانی زوم به ۱۰۰٪</td></tr>
          <tr><td style="padding:7px 0;"><kbd>F</kbd></td><td>نمایش کل درخت (Fit)</td></tr>
          <tr><td style="padding:7px 0;"><kbd>E</kbd></td><td>باز کردن همه شاخه‌ها</td></tr>
          <tr><td style="padding:7px 0;"><kbd>C</kbd></td><td>بستن همه شاخه‌ها</td></tr>
          <tr><td style="padding:7px 0;"><kbd>/</kbd></td><td>رفتن به جستجو</td></tr>
          <tr><td style="padding:7px 0;"><kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd></td><td>حرکت روی بوم</td></tr>
          <tr><td style="padding:7px 0;"><kbd>Ctrl/Cmd</kbd>+<kbd>S</kbd></td><td>پشتیبان‌گیری (JSON)</td></tr>
          <tr><td style="padding:7px 0;"><kbd>Ctrl/Cmd</kbd>+<kbd>O</kbd></td><td>بازیابی از فایل</td></tr>
          <tr><td style="padding:7px 0;"><kbd>H</kbd></td><td>نمایش این راهنما</td></tr>
          <tr><td style="padding:7px 0;"><kbd>Esc</kbd></td><td>بستن پنجره‌ها</td></tr>
        </table>
      </div>`;
    document.body.appendChild(dlg);
    dlg.addEventListener("click", (ev) => { if (ev.target === dlg) dlg.remove(); });
    dlg.querySelector("#shortcutsHelpClose").onclick = () => dlg.remove();
    const onEsc = (ev) => {
      if (ev.key === "Escape") { dlg.remove(); document.removeEventListener("keydown", onEsc); }
    };
    document.addEventListener("keydown", onEsc);
  }

  function forceReloadFromSource(){
    if(!confirm("ازخوانی تصاویر"))return;
    try{
      localStorage.removeItem(STORAGE_KEY);
      location.href=location.pathname + '?v=' + Date.now() + location.hash;
    } catch (e){
      alert("خطا" + e.message);
    }

  }
  // --- تزریق دکمه‌های ناوبری کنار زوم ---
  function injectToolbarButtons() {
    const zoomIn = $("zoomInBtn");
    if (!zoomIn) return;
    const toolbar = zoomIn.parentElement;
    if (!toolbar) return;
    if (toolbar.querySelector("#fitBtn")) return;

    const makeBtn = (id, label, title, handler) => {
      const b = document.createElement("button");
      b.id = id;
      b.type = "button";
      b.textContent = label;
      b.title = title;
      b.className = zoomIn.className || "";
      b.onclick = handler;
      return b;
    };

    toolbar.appendChild(makeBtn("fitBtn", "⛶", "نمایش کل درخت (F)", fitToScreen));
    toolbar.appendChild(makeBtn("expandAllBtn", "⊞", "باز کردن همه (E)", expandAll));
    toolbar.appendChild(makeBtn("collapseAllBtn", "⊟", "بستن همه (C)", collapseAll));
    toolbar.appendChild(makeBtn("exportBtn", "↓", "پشتیبان‌گیری (Ctrl+S)", exportData));
    toolbar.appendChild(makeBtn("importBtn", "↑", "بازیابی (Ctrl+O)", pickImportFile));
    toolbar.appendChild(makeBtn("reloadBtn", "#", "بازخوانی از فایل اصل", forceReloadFromSource));
    toolbar.appendChild(makeBtn("helpBtn", "?", "کلیدهای میانبر (H)", showShortcutsHelp));
  }

  // --- جستجو ---
  function runSearch(q) {
    q = q.trim().toLowerCase();
    const box = $("searchResults"); if (!box) return;
    box.innerHTML = ""; if (!q) { box.hidden = true; return; }

    const showSpouses = document.getElementById('toggleSpouses')?.checked !== false;

    const matches = Object.keys(people).filter((id) => {
      const p = getPerson(id);
      if (!showSpouses && p.familyRole === "spouse") return false;
      const par = parentsOf(id).map((x) => getPerson(x).name).join(" ");
      return [p.name, p.family, par].join(" ").toLowerCase().includes(q);
    }).slice(0, 15);

    if (!matches.length) { box.innerHTML = '<div class="empty">فردی با این مشخصات پیدا نشد.</div>'; box.hidden = false; return; }

    matches.forEach((id) => {
      const p = getPerson(id), b = document.createElement("button"), locs = allLocationsOf(id);
      if (locs.length > 1) {
        const idx = locs.indexOf(id) + 1, branchInfo = describeBranch(id).replace(/\n/g, "  •  "); b.classList.add("multi-branch");
        b.innerHTML = `<span class="result-name">${escapeHTML(p.name)} <span class="branch-badge">شاخه ${toFa(idx)} از ${toFa(locs.length)}</span></span><span class="relation">${escapeHTML(branchInfo)}</span>`;
      } else {
        const parText = parentsOf(id).length ? "والدین: " + parentsOf(id).map((x) => getPerson(x).name).join(" و ") : "بدون والدین ثبت‌شده";
        b.innerHTML = `<span>${escapeHTML(p.name)}</span><span class="relation">${escapeHTML(parText)}</span>`;
      }
      b.onclick = () => { box.hidden = true; $("searchInput").value = p.name; handleNavigate(id); };
      box.appendChild(b);
    });
    box.hidden = false;
  }

  // --- عکس بزرگ ---
  function openPhotoLightbox(url) {
    if (!url) return;
    const lb = document.getElementById("photoLightbox"), img = document.getElementById("photoLightboxImg");
    if (!lb || !img) return;
    img.src = url; lb.hidden = false; void lb.offsetWidth;
    requestAnimationFrame(() => lb.classList.add("open"));
  }
  function closePhotoLightbox() {
    const lb = document.getElementById("photoLightbox"), img = document.getElementById("photoLightboxImg");
    if (!lb || lb.hidden) return;
    lb.classList.remove("open");
    setTimeout(() => { lb.hidden = true; if (img) img.src = ""; }, 420);
  }
  (function bindLightboxEvents() {
    const lbClose = document.getElementById("photoLightboxClose"), lb = document.getElementById("photoLightbox");
    if (lbClose) lbClose.addEventListener("click", closePhotoLightbox);
    if (lb) lb.addEventListener("click", (e) => { if (e.target.id === "photoLightbox") closePhotoLightbox(); });
  })();

  // --- منوی شاخه ---
  function openBranchMenu(personId, btnEl) {
    const existing = document.getElementById("branchMenu"); if (existing) existing.remove();
    const locs = allLocationsOf(personId), me = getPerson(personId);
    const menu = document.createElement("div"); menu.id = "branchMenu"; menu.className = "branch-menu";
    const header = document.createElement("div"); header.className = "branch-menu-header";
    header.textContent = "«" + me.name + "» در " + locs.length + " شاخه وجود دارد"; menu.appendChild(header);
    const list = document.createElement("div"); list.className = "branch-menu-list";
    locs.forEach((locId, idx) => {
      const item = document.createElement("button"); item.type = "button"; item.className = "branch-menu-item";
      if (locId === personId) item.classList.add("current");
      const title = document.createElement("div"); title.className = "branch-item-title";
      title.textContent = (locId === personId) ? "📍 مکان فعلی (همین شاخه)" : "شاخه " + idx + 1;
      const label = document.createElement("div"); label.className = "branch-item-label"; label.textContent = describeBranch(locId);
      item.appendChild(title); item.appendChild(label);
      item.addEventListener("click", () => { menu.remove(); if (locId !== personId) handleNavigate(locId); });
      list.appendChild(item);
    });
    menu.appendChild(list); document.body.appendChild(menu);
    const rect = btnEl.getBoundingClientRect(); let left = rect.left + rect.width / 2 - menu.offsetWidth / 2; let top = rect.bottom + 8;
    const vw = window.innerWidth, vh = window.innerHeight;
    if (left < 8) left = 8; if (left + menu.offsetWidth > vw - 8) left = vw - menu.offsetWidth - 8;
    if (top + menu.offsetHeight > vh - 8) { top = rect.top - menu.offsetHeight - 8; if (top < 8) top = 8; }
    menu.style.left = left + "px"; menu.style.top = top + "px";
    setTimeout(() => {
      const closeHandler = (ev) => { if (!menu.contains(ev.target) && ev.target !== btnEl) { menu.remove(); document.removeEventListener("click", closeHandler); document.removeEventListener("scroll", closeHandler, true); window.removeEventListener("resize", closeHandler); } };
      document.addEventListener("click", closeHandler); document.addEventListener("scroll", closeHandler, true); window.addEventListener("resize", closeHandler);
    }, 10);
  }

  // --- گالری ---
  function openGallery(urls, name) {
    const modal = $("galleryModal");
    const grid = $("galleryGrid");
    const title = $("galleryTitle");
    if (!modal || !grid) {
      console.warn("galleryModal یا galleryGrid در HTML نیست");
      return;
    }
    if (title) title.textContent = `گالری ${name}`;
    grid.innerHTML = "";
    urls.forEach((url) => {
      const img = document.createElement("img");
      img.src = url;
      img.alt = name;
      img.loading = "lazy";
      img.style.cursor = "zoom-in";
      img.onclick = () => openGalleryViewer(url);
      grid.appendChild(img);
    });
    modal.hidden = false;
  }

  function openGalleryViewer(url) {
    const v = $("galleryViewer");
    const img = $("galleryViewerImg");
    if (!v || !img) return;
    img.src = url;
    v.hidden = false;
  }
  function closeGallery() {
    const m = $("galleryModal");
    if (m) m.hidden = true;
  }
  function closeGalleryViewer() {
    const v = $("galleryViewer");
    const img = $("galleryViewerImg");
    if (!v) return;
    v.hidden = true;
    if (img) img.src = "";
  }

  (function bindGalleryEvents() {
    const gc = $("galleryClose");
    const gm = $("galleryModal");
    const gvc = $("galleryViewerClose");
    const gv = $("galleryViewer");
    if (gc) gc.onclick = closeGallery;
    if (gm) gm.addEventListener("click", (e) => { if (e.target.id === "galleryModal") closeGallery(); });
    if (gvc) gvc.onclick = closeGalleryViewer;
    if (gv) gv.addEventListener("click", (e) => { if (e.target.id === "galleryViewer") closeGalleryViewer(); });
  })();

  function applyZoom() {
    const tc = $("treeCanvas"); if (tc) tc.style.transform = `scale(${scale})`;
    const lbl = $("zoomLabel"); if (lbl) lbl.textContent = `${Math.round(scale * 100)}%`;
  }

  // --- اتصال دکمه‌های زوم ---
  if ($("zoomInBtn")) $("zoomInBtn").onclick = () => { scale = Math.min(1.7, +(scale + .1).toFixed(2)); applyZoom(); drawConnectors(); };
  if ($("zoomOutBtn")) $("zoomOutBtn").onclick = () => { scale = Math.max(.55, +(scale - .1).toFixed(2)); applyZoom(); drawConnectors(); };
  if ($("resetViewBtn")) $("resetViewBtn").onclick = () => { scale = 1; applyZoom(); $("treeViewport").scrollTo({ left: ($("treeViewport").scrollWidth - $("treeViewport").clientWidth) / 2, top: 0, behavior: "smooth" }); drawConnectors(); };

  // --- جستجو و دراور ---
  if ($("searchInput")) $("searchInput").oninput = (e) => runSearch(e.target.value);
  if ($("drawerClose")) $("drawerClose").onclick = closePerson;
  if ($("drawerBackdrop")) $("drawerBackdrop").onclick = closePerson;

  // --- Escape ---
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const lb = $("photoLightbox"); if (lb && !lb.hidden) { closePhotoLightbox(); return; }
      const gv = $("galleryViewer"); if (gv && !gv.hidden) { closeGalleryViewer(); return; }
      const gm = $("galleryModal"); if (gm && !gm.hidden) { closeGallery(); return; }
      closePerson();
    }
  });

  // --- میان‌برهای کیبورد ---
  document.addEventListener("keydown", (e) => {
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || e.target.isContentEditable) return;

    const lb = $("photoLightbox"); if (lb && !lb.hidden) return;
    const gv = $("galleryViewer"); if (gv && !gv.hidden) return;
    const gm = $("galleryModal"); if (gm && !gm.hidden) return;

    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
      if (e.key === "s" || e.key === "S") { e.preventDefault(); exportData(); return; }
      if (e.key === "o" || e.key === "O") { e.preventDefault(); pickImportFile(); return; }
      return;
    }

    switch (e.key) {
      case "+": case "=":
        e.preventDefault();
        scale = Math.min(1.7, +(scale + 0.1).toFixed(2));
        applyZoom(); drawConnectors();
        break;
      case "-": case "_":
        e.preventDefault();
        scale = Math.max(0.55, +(scale - 0.1).toFixed(2));
        applyZoom(); drawConnectors();
        break;
      case "0":
        e.preventDefault();
        scale = 1; applyZoom(); drawConnectors();
        break;
      case "f": case "F":
        e.preventDefault(); fitToScreen(); break;
      case "e": case "E":
        e.preventDefault(); expandAll(); break;
      case "c": case "C":
        e.preventDefault(); collapseAll(); break;
      case "h": case "H":
        e.preventDefault(); showShortcutsHelp(); break;
      case "/":
        e.preventDefault(); $("searchInput")?.focus(); break;
      case "ArrowLeft":
        e.preventDefault(); $("treeViewport")?.scrollBy({ left: -100, behavior: "smooth" }); break;
      case "ArrowRight":
        e.preventDefault(); $("treeViewport")?.scrollBy({ left: 100, behavior: "smooth" }); break;
      case "ArrowUp":
        e.preventDefault(); $("treeViewport")?.scrollBy({ top: -100, behavior: "smooth" }); break;
      case "ArrowDown":
        e.preventDefault(); $("treeViewport")?.scrollBy({ top: 100, behavior: "smooth" }); break;
    }
  });

  document.addEventListener("click", (e) => { if (!e.target.closest(".search-box") && $("searchResults")) $("searchResults").hidden = true; });

  // --- Pan ---
  let drag = false, sx = 0, sy = 0, sl = 0, st = 0;
  const vp = $("treeViewport");
  if (vp) {
    vp.addEventListener("click", (e) => {
      if (!e.target.closest('.person-card, button, input, .search-box, branch-menu')) {
        clearSelection();
      }
    });

    vp.addEventListener("pointerdown", (e) => {
      if (!e.isPrimary || e.target.closest("button,input,.person-card,.person-drawer,.goto-branch-btn,.editor-modal")) return;
      drag = true; vp.classList.add("grabbing"); vp.setPointerCapture?.(e.pointerId);
      sx = e.clientX; sy = e.clientY; sl = vp.scrollLeft; st = vp.scrollTop;
    });
    vp.addEventListener("pointermove", (e) => {
      if (!drag || !e.isPrimary) return; e.preventDefault();
      vp.scrollLeft = sl - (e.clientX - sx); vp.scrollTop = st - (e.clientY - sy);
    });
    const stopDrag = (e) => { if (!drag) return; drag = false; vp.classList.remove("grabbing"); if (e?.pointerId != null) vp.releasePointerCapture?.(e.pointerId); };
    vp.addEventListener("pointerup", stopDrag);
    vp.addEventListener("pointercancel", stopDrag);
    vp.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") stopDrag(e); });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const toggleSpouses = document.getElementById("toggleSpouses");
    if (toggleSpouses) {
      const saved = localStorage.getItem("showSpouses");
      if (saved !== null) toggleSpouses.checked = saved === "true";
      toggleSpouses.addEventListener("change", (e) => {
        localStorage.setItem("showSpouses", e.target.checked);
        expanded.clear(); renderTree();
      });
    }
  });

  // --- شروع ---
  renderTree();
  applyZoom();
  if (rootPersonIds[0]) showAncestry(rootPersonIds[0]);

  setTimeout(() => {
    injectToolbarButtons();
    handleDeepLink();
  }, 100);

  window.addEventListener("hashchange", handleDeepLink);
  window.addEventListener("resize", () => requestAnimationFrame(drawConnectors));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => drawConnectors());

  // --- API عمومی ---
  window.TreeApp = {
    people, marriages, rootPersonIds, personKey, keyPaths, expanded,
    _newId, _normalize, saveState, invalidateCache,
    exportData, importData, pickImportFile,
    getPerson, parentsOf, childrenOf, unionsOf, otherSpouse,
    renderTree, applyZoom, drawConnectors,
    handleNavigate, scrollToPerson, openPerson, closePerson,
    allLocationsOf, resolveRoleLabel,
    fitToScreen, expandAll, collapseAll, showShortcutsHelp,
    ROLE_LABELS, toFa, escapeHTML,
    getSourceHash: () => _sourceHash,
    getStorageKey: () => STORAGE_KEY,
  };

    if (vp) {
    // یک تابع برای اسکرول به مرکز
    const centerTree = () => {
      vp.scrollLeft = Math.max(0, (vp.scrollWidth - vp.clientWidth) / 2);
      vp.scrollTop = 0; // اگر می‌خواهید از نظر عمودی هم بالای صفحه باشد
    };

    window.addEventListener("load", () => {
      centerTree();
      requestAnimationFrame(drawConnectors);
    });

    // حل مشکل بسته شدن و باز شدن راهنما: وقتی ارتفاع صفحه تغییر کرد یا راهنما بسته شد، دوباره مرکزچین کن
    window.addEventListener("resize", centerTree);
    
    // بعد از اینکه انیمیشن ورود تمام شد (حدود ۳ ثانیه بعد)، یک بار دیگر مرکزچین کن
    setTimeout(centerTree, 1000);
    setTimeout(centerTree, 3000);
  }
})();



// ============================================================================
// 3. مدیریت تم‌ها (Theme Manager)
// ============================================================================
(function () {
  const KEY = "shajareh-theme-v2";
  const THEMES = {
    classic: { label: "کلاسیک", swatch: "linear-gradient(135deg,#5c3d17,#f88d00)", ring: "#f88d00", vars: { "--back": "linear-gradient(180deg,#5c3d17,#4a3010)", "--backpeople": "radial-gradient(circle at 20% 20%,#f6ecd2 0%,transparent 45%),radial-gradient(circle at 80% 80%,#fddd8a 0%,transparent 45%),repeating-linear-gradient(45deg,#ecdcb0 0 2px,#e9d7a9 2px 4px),#e9d7a9", "--ink": "#3c2a14", "--text": "#333", "--male": "#39a9bd", "--female": "#e4939a", "--buttonColor": "#f88d00", "--buttonHoverColor": "#d97000", "--jadSpace": "#f88d00", "--tree-line": "#030303", "--cardBack": "#fff", "--topTab": "#fff", "--topTabBorderC": "#5a4510", "--searchBack": "#b8912f", "--selectBack": "#ffd699", "--selectBorder": "#ffd000", "--familyHole": "#f0d98e", "--familyHoleColor": "#5a3a13", "--otherButtonColor": "#f1edac", "--otherButtonHoverColor": "#b6a288", "--otherColor": "#302622" } },
    forest: { label: "جنگل", swatch: "linear-gradient(135deg,#1e4d2b,#7cc576)", ring: "#2e8b57", vars: { "--back": "linear-gradient(180deg,#1e4d2b,#0d3b1e)", "--backpeople": "radial-gradient(circle at 20% 20%,#eafbe4 0%,transparent 45%),radial-gradient(circle at 80% 80%,#c8efb8 0%,transparent 45%),#cde9bf", "--ink": "#0e2c1a", "--text": "#1e3a2a", "--male": "#2e8b57", "--female": "#f8b6c4", "--buttonColor": "#2e8b57", "--buttonHoverColor": "#1f6b3f", "--jadSpace": "#2e8b57", "--tree-line": "#0d3b1e", "--cardBack": "#f4fff2", "--topTab": "#f7fff5", "--topTabBorderC": "#2e8b57", "--searchBack": "#7cc576", "--selectBack": "#c8efb8", "--selectBorder": "#7cc576", "--familyHole": "#d6f0c9", "--familyHoleColor": "#1e4d2b", "--otherButtonColor": "#e7ffb9", "--otherButtonHoverColor": "#83a57d", "--otherColor": "#072005" } },
    ocean: { label: "اقیانوس", swatch: "linear-gradient(135deg,#0b2545,#4a90d9)", ring: "#1e88e5", vars: { "--back": "linear-gradient(180deg,#0b2545,#061a33)", "--backpeople": "radial-gradient(circle at 20% 20%,#dceefc 0%,transparent 45%),radial-gradient(circle at 80% 80%,#b7d9f7 0%,transparent 45%),#bdd9f2", "--ink": "#0b2545", "--text": "#1b3a5c", "--male": "#1e88e5", "--female": "#ff80ab", "--buttonColor": "#1e88e5", "--buttonHoverColor": "#1360ad", "--jadSpace": "#1e88e5", "--tree-line": "#0b2545", "--cardBack": "#fff", "--topTab": "#f5fbff", "--topTabBorderC": "#1e88e5", "--searchBack": "#4a90d9", "--selectBack": "#c9e2f9", "--selectBorder": "#4a90d9", "--familyHole": "#c9e2f9", "--familyHoleColor": "#0b2545", "--otherButtonColor": "#b8edfa", "--otherButtonHoverColor": "#8fb3c2", "--otherColor": "#00232c" } },
    sunset: { label: "غروب", swatch: "linear-gradient(135deg,#7b1e1e,#ff8c42)", ring: "#ff6b35", vars: { "--back": "linear-gradient(180deg,#7b1e1e,#3d0d0d)", "--backpeople": "radial-gradient(circle at 20% 20%,#ffe8cc 0%,transparent 45%),radial-gradient(circle at 80% 80%,#ffcba4 0%,transparent 45%),#ffd0a8", "--ink": "#4a1a0a", "--text": "#4a2410", "--male": "#d35400", "--female": "#e84393", "--buttonColor": "#ff6b35", "--buttonHoverColor": "#d94d1c", "--jadSpace": "#ff6b35", "--tree-line": "#4a1a0a", "--cardBack": "#fff8f0", "--topTab": "#fff5eb", "--topTabBorderC": "#d35400", "--searchBack": "#ff8c42", "--selectBack": "#ffd9b8", "--selectBorder": "#ff8c42", "--familyHole": "#ffd9b8", "--familyHoleColor": "#4a1a0a", "--otherButtonColor": "#fcc8b5", "--otherButtonHoverColor": "#bd9b8f", "--otherColor": "#240a01" } },
    night: { label: "شب", swatch: "linear-gradient(135deg,#0a0e27,#7c9cff)", ring: "#7c9cff", vars: { "--back": "linear-gradient(180deg,#0a0e27,#1a1a2e)", "--backpeople": "radial-gradient(circle at 20% 20%,#2a2a3e 0%,transparent 45%),radial-gradient(circle at 80% 80%,#232337 0%,transparent 45%),#1a1a2e", "--ink": "#d8deff", "--text": "#c8cee0", "--male": "#4dc0dd", "--female": "#e97ba8", "--buttonColor": "#7c9cff", "--buttonHoverColor": "#5674e0", "--jadSpace": "#7c9cff", "--tree-line": "#6a7ab8", "--cardBack": "#232337", "--topTab": "#0f1328", "--topTabBorderC": "#7c9cff", "--searchBack": "#2a2a4a", "--selectBack": "#3a3a5a", "--selectBorder": "#7c9cff", "--familyHole": "#3a3a5a", "--familyHoleColor": "#d8deff", "--otherButtonColor": "#827eaf", "--otherButtonHoverColor": "#92a6b3", "--otherColor": "#302e41" } },
    rose: { label: "رز", swatch: "linear-gradient(135deg,#831843,#f472b6)", ring: "#ec4899", vars: { "--back": "linear-gradient(180deg,#831843,#5c0f2e)", "--backpeople": "radial-gradient(circle at 20% 20%,#ffe0ec 0%,transparent 45%),radial-gradient(circle at 80% 80%,#ffc9dd 0%,transparent 45%),#ffcbdd", "--ink": "#5c0f2e", "--text": "#5c0f2e", "--male": "#8e44ad", "--female": "#e91e63", "--buttonColor": "#ec4899", "--buttonHoverColor": "#c42d75", "--jadSpace": "#ec4899", "--tree-line": "#5c0f2e", "--cardBack": "#fff5f9", "--topTab": "#fce7f3", "--topTabBorderC": "#ec4899", "--searchBack": "#ec4899", "--selectBack": "#fbcfe8", "--selectBorder": "#ec4899", "--familyHole": "#ffd6e5", "--familyHoleColor": "#5c0f2e", "--otherButtonColor": "#ffe2f0", "--otherButtonHoverColor": "#c09fb0", "--otherColor": "#44323b" } },
    purple: { label: "بنفش", swatch: "linear-gradient(135deg,#2e1065,#a855f7)", ring: "#a855f7", vars: { "--back": "linear-gradient(180deg,#2e1065,#1a0a3d)", "--backpeople": "radial-gradient(circle at 20% 20%,#ede4ff 0%,transparent 45%),radial-gradient(circle at 80% 80%,#d8c8ff 0%,transparent 45%),#d8c8ff", "--ink": "#2e1065", "--text": "#2e1065", "--male": "#6366f1", "--female": "#d946ef", "--buttonColor": "#a855f7", "--buttonHoverColor": "#7c3aed", "--jadSpace": "#a855f7", "--tree-line": "#2e1065", "--cardBack": "#f9f5ff", "--topTab": "#f3e8ff", "--topTabBorderC": "#a855f7", "--searchBack": "#8b5cf6", "--selectBack": "#e9d5ff", "--selectBorder": "#a855f7", "--familyHole": "#e9d5ff", "--familyHoleColor": "#2e1065", "--otherButtonColor": "#e2caf8", "--otherButtonHoverColor": "#a28db6", "--otherColor": "#261c30" } },
    royal: { label: "مشکی طلایی", swatch: "linear-gradient(135deg,#000,#d4af37)", ring: "#d4af37", vars: { "--back": "linear-gradient(180deg,#1a1a1a,#000)", "--backpeople": "radial-gradient(circle at 20% 20%,#3a3320 0%,transparent 45%),radial-gradient(circle at 80% 80%,#2a2415 0%,transparent 45%),#1a1a1a", "--ink": "#f0e0a8", "--text": "#d4af37", "--male": "#4dc0dd", "--female": "#e8b4c8", "--buttonColor": "#d4af37", "--buttonHoverColor": "#b08f1f", "--jadSpace": "#d4af37", "--tree-line": "#d4af37", "--cardBack": "#1a1a1a", "--topTab": "#0a0a0a", "--topTabBorderC": "#d4af37", "--searchBack": "#2a2a2a", "--selectBack": "#3a3320", "--selectBorder": "#d4af37", "--familyHole": "#3a3320", "--familyHoleColor": "#f0e0a8", "--otherButtonColor": "#cfcfcf", "--otherButtonHoverColor": "#b8ac85", "--otherColor": "#27251c" } }
  };
  const DEF = { accent: "#f88d00", back: "#5c3d17", treeBg: "#e9d7a9", male: "#39a9bd", female: "#e4939a", line: "#030303", card: "#ffffff", text: "#333333" };
  const IDS = ["accent", "back", "treeBg", "male", "female", "line", "card", "text"];

  function apply(vars) { Object.keys(vars).forEach((k) => document.documentElement.style.setProperty(k, vars[k])); }
  function shade(hex, amt) { const n = parseInt(hex.slice(1), 16); let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; r = Math.max(0, Math.min(255, Math.round(r + amt * 255))); g = Math.max(0, Math.min(255, Math.round(g + amt * 255))); b = Math.max(0, Math.min(255, Math.round(b + amt * 255))); return "#" + [r, g, b].map((x) => x.toString(16).padStart(2, "0")).join(""); }
  function customVars(c) { return { "--back": "linear-gradient(180deg," + shade(c.back, .08) + "," + shade(c.back, -.10) + ")", "--backpeople": "radial-gradient(circle at 20% 20%," + shade(c.treeBg, .14) + " 0%,transparent 45%),radial-gradient(circle at 80% 80%," + shade(c.treeBg, -.05) + " 0%,transparent 45%)," + c.treeBg, "--ink": c.text, "--text": c.text, "--male": c.male, "--female": c.female, "--buttonColor": c.accent, "--jadSpace": c.accent, "--tree-line": c.line, "--cardBack": c.card, "--topTab": shade(c.back, .72), "--topTabBorderC": c.accent, "--searchBack": c.accent, "--selectBack": shade(c.accent, .48), "--selectBorder": c.accent, "--familyHole": shade(c.accent, .55), "--familyHoleColor": shade(c.accent, -.35) }; }
  function markActive(k) { document.querySelectorAll(".theme-circle").forEach((c) => { c.classList.toggle("active", c.dataset.theme === k); }); }
  function build() { const wrap = document.getElementById("themeSwatches"); if (!wrap) return; wrap.innerHTML = ""; Object.keys(THEMES).forEach((k) => { const t = THEMES[k]; const b = document.createElement("button"); b.type = "button"; b.className = "theme-circle"; b.dataset.theme = k; b.title = t.label; b.style.background = t.swatch; b.style.setProperty("--ring", t.ring); b.addEventListener("click", () => { apply(t.vars); markActive(k); try { localStorage.setItem(KEY, JSON.stringify({ type: "preset", name: k })); } catch (_) { } }); wrap.appendChild(b); }); }
  function custom(save) { const colors = {}; IDS.forEach((id) => { const el = document.getElementById("tc-" + id); if (el) colors[id] = el.value; }); apply(customVars(colors)); markActive("custom"); if (save) try { localStorage.setItem(KEY, JSON.stringify({ type: "custom", colors })); } catch (_) { } }
  function load() { let raw; try { raw = localStorage.getItem(KEY); } catch (_) { } if (!raw) { markActive("classic"); return; } try { const d = JSON.parse(raw); if (d.type === "preset" && THEMES[d.name]) { apply(THEMES[d.name].vars); markActive(d.name); } else if (d.type === "custom" && d.colors) { apply(customVars(d.colors)); markActive("custom"); IDS.forEach((id) => { const el = document.getElementById("tc-" + id); if (el) el.value = d.colors[id]; }); } else markActive("classic"); } catch (_) { markActive("classic"); } }
  build(); load();
  const btn = document.getElementById("customThemeBtn"); const panel = document.getElementById("customThemePanel");
  if (btn && panel) { btn.addEventListener("click", () => { panel.hidden = !panel.hidden; }); const cc = document.getElementById("customThemeClose"); if (cc) cc.onclick = () => { panel.hidden = true; }; IDS.forEach((id) => { const el = document.getElementById("tc-" + id); if (el) el.addEventListener("input", () => custom(true)); }); const s = document.getElementById("customThemeSave"); if (s) s.onclick = () => { custom(true); s.textContent = "✓ ذخیره شد"; setTimeout(() => { s.textContent = "ذخیره"; }, 1200); }; const r = document.getElementById("customThemeReset"); if (r) r.onclick = () => { IDS.forEach((id) => { const el = document.getElementById("tc-" + id); if (el) el.value = DEF[id]; }); custom(true); }; }
})();






























































document.addEventListener('click', (e)=>{
  const node =e.target.closest('.ancestry-node');
  if(node&&node.dataset.id){
    handleNavigate(node.dataset.id);
  }
})
// ============================================================================
// 3. مدیریت تم‌ها (Theme Manager)
// ============================================================================
(function () {
  const KEY = "shajareh-theme-v2";
  const THEMES = {
    classic: { label: "کلاسیک", swatch: "linear-gradient(135deg,#5c3d17,#f88d00)", ring: "#f88d00", vars: { "--back": "linear-gradient(180deg,#5c3d17,#4a3010)", "--backpeople": "radial-gradient(circle at 20% 20%,#f6ecd2 0%,transparent 45%),radial-gradient(circle at 80% 80%,#fddd8a 0%,transparent 45%),repeating-linear-gradient(45deg,#ecdcb0 0 2px,#e9d7a9 2px 4px),#e9d7a9", "--ink": "#3c2a14", "--text": "#333", "--male": "#39a9bd", "--female": "#e4939a", "--buttonColor": "#f88d00", "--buttonHoverColor": "#d97000", "--jadSpace": "#f88d00", "--tree-line": "#030303", "--cardBack": "#fff", "--topTab": "#fff", "--topTabBorderC": "#5a4510", "--searchBack": "#b8912f", "--selectBack": "#ffd699", "--selectBorder": "#ffd000", "--familyHole": "#f0d98e", "--familyHoleColor": "#5a3a13", "--otherButtonColor": "#f1edac", "--otherButtonHoverColor": "#b6a288", "--otherColor": "#302622" } },
    forest: { label: "جنگل", swatch: "linear-gradient(135deg,#1e4d2b,#7cc576)", ring: "#2e8b57", vars: { "--back": "linear-gradient(180deg,#1e4d2b,#0d3b1e)", "--backpeople": "radial-gradient(circle at 20% 20%,#eafbe4 0%,transparent 45%),radial-gradient(circle at 80% 80%,#c8efb8 0%,transparent 45%),#cde9bf", "--ink": "#0e2c1a", "--text": "#1e3a2a", "--male": "#2e8b57", "--female": "#f8b6c4", "--buttonColor": "#2e8b57", "--buttonHoverColor": "#1f6b3f", "--jadSpace": "#2e8b57", "--tree-line": "#0d3b1e", "--cardBack": "#f4fff2", "--topTab": "#f7fff5", "--topTabBorderC": "#2e8b57", "--searchBack": "#7cc576", "--selectBack": "#c8efb8", "--selectBorder": "#7cc576", "--familyHole": "#d6f0c9", "--familyHoleColor": "#1e4d2b", "--otherButtonColor": "#e7ffb9", "--otherButtonHoverColor": "#83a57d", "--otherColor": "#072005" } },
    ocean: { label: "اقیانوس", swatch: "linear-gradient(135deg,#0b2545,#4a90d9)", ring: "#1e88e5", vars: { "--back": "linear-gradient(180deg,#0b2545,#061a33)", "--backpeople": "radial-gradient(circle at 20% 20%,#dceefc 0%,transparent 45%),radial-gradient(circle at 80% 80%,#b7d9f7 0%,transparent 45%),#bdd9f2", "--ink": "#0b2545", "--text": "#1b3a5c", "--male": "#1e88e5", "--female": "#ff80ab", "--buttonColor": "#1e88e5", "--buttonHoverColor": "#1360ad", "--jadSpace": "#1e88e5", "--tree-line": "#0b2545", "--cardBack": "#fff", "--topTab": "#f5fbff", "--topTabBorderC": "#1e88e5", "--searchBack": "#4a90d9", "--selectBack": "#c9e2f9", "--selectBorder": "#4a90d9", "--familyHole": "#c9e2f9", "--familyHoleColor": "#0b2545", "--otherButtonColor": "#b8edfa", "--otherButtonHoverColor": "#8fb3c2", "--otherColor": "#00232c" } },
    sunset: { label: "غروب", swatch: "linear-gradient(135deg,#7b1e1e,#ff8c42)", ring: "#ff6b35", vars: { "--back": "linear-gradient(180deg,#7b1e1e,#3d0d0d)", "--backpeople": "radial-gradient(circle at 20% 20%,#ffe8cc 0%,transparent 45%),radial-gradient(circle at 80% 80%,#ffcba4 0%,transparent 45%),#ffd0a8", "--ink": "#4a1a0a", "--text": "#4a2410", "--male": "#d35400", "--female": "#e84393", "--buttonColor": "#ff6b35", "--buttonHoverColor": "#d94d1c", "--jadSpace": "#ff6b35", "--tree-line": "#4a1a0a", "--cardBack": "#fff8f0", "--topTab": "#fff5eb", "--topTabBorderC": "#d35400", "--searchBack": "#ff8c42", "--selectBack": "#ffd9b8", "--selectBorder": "#ff8c42", "--familyHole": "#ffd9b8", "--familyHoleColor": "#4a1a0a", "--otherButtonColor": "#fcc8b5", "--otherButtonHoverColor": "#bd9b8f", "--otherColor": "#240a01" } },
    night: { label: "شب", swatch: "linear-gradient(135deg,#0a0e27,#7c9cff)", ring: "#7c9cff", vars: { "--back": "linear-gradient(180deg,#0a0e27,#1a1a2e)", "--backpeople": "radial-gradient(circle at 20% 20%,#2a2a3e 0%,transparent 45%),radial-gradient(circle at 80% 80%,#232337 0%,transparent 45%),#1a1a2e", "--ink": "#d8deff", "--text": "#c8cee0", "--male": "#4dc0dd", "--female": "#e97ba8", "--buttonColor": "#7c9cff", "--buttonHoverColor": "#5674e0", "--jadSpace": "#7c9cff", "--tree-line": "#6a7ab8", "--cardBack": "#232337", "--topTab": "#0f1328", "--topTabBorderC": "#7c9cff", "--searchBack": "#2a2a4a", "--selectBack": "#3a3a5a", "--selectBorder": "#7c9cff", "--familyHole": "#3a3a5a", "--familyHoleColor": "#d8deff", "--otherButtonColor": "#827eaf", "--otherButtonHoverColor": "#92a6b3", "--otherColor": "#302e41" } },
    rose: { label: "رز", swatch: "linear-gradient(135deg,#831843,#f472b6)", ring: "#ec4899", vars: { "--back": "linear-gradient(180deg,#831843,#5c0f2e)", "--backpeople": "radial-gradient(circle at 20% 20%,#ffe0ec 0%,transparent 45%),radial-gradient(circle at 80% 80%,#ffc9dd 0%,transparent 45%),#ffcbdd", "--ink": "#5c0f2e", "--text": "#5c0f2e", "--male": "#8e44ad", "--female": "#e91e63", "--buttonColor": "#ec4899", "--buttonHoverColor": "#c42d75", "--jadSpace": "#ec4899", "--tree-line": "#5c0f2e", "--cardBack": "#fff5f9", "--topTab": "#fce7f3", "--topTabBorderC": "#ec4899", "--searchBack": "#ec4899", "--selectBack": "#fbcfe8", "--selectBorder": "#ec4899", "--familyHole": "#ffd6e5", "--familyHoleColor": "#5c0f2e", "--otherButtonColor": "#ffe2f0", "--otherButtonHoverColor": "#c09fb0", "--otherColor": "#44323b" } },
    purple: { label: "بنفش", swatch: "linear-gradient(135deg,#2e1065,#a855f7)", ring: "#a855f7", vars: { "--back": "linear-gradient(180deg,#2e1065,#1a0a3d)", "--backpeople": "radial-gradient(circle at 20% 20%,#ede4ff 0%,transparent 45%),radial-gradient(circle at 80% 80%,#d8c8ff 0%,transparent 45%),#d8c8ff", "--ink": "#2e1065", "--text": "#2e1065", "--male": "#6366f1", "--female": "#d946ef", "--buttonColor": "#a855f7", "--buttonHoverColor": "#7c3aed", "--jadSpace": "#a855f7", "--tree-line": "#2e1065", "--cardBack": "#f9f5ff", "--topTab": "#f3e8ff", "--topTabBorderC": "#a855f7", "--searchBack": "#8b5cf6", "--selectBack": "#e9d5ff", "--selectBorder": "#a855f7", "--familyHole": "#e9d5ff", "--familyHoleColor": "#2e1065", "--otherButtonColor": "#e2caf8", "--otherButtonHoverColor": "#a28db6", "--otherColor": "#261c30" } },
    royal: { label: "مشکی طلایی", swatch: "linear-gradient(135deg,#000,#d4af37)", ring: "#d4af37", vars: { "--back": "linear-gradient(180deg,#1a1a1a,#000)", "--backpeople": "radial-gradient(circle at 20% 20%,#3a3320 0%,transparent 45%),radial-gradient(circle at 80% 80%,#2a2415 0%,transparent 45%),#1a1a1a", "--ink": "#f0e0a8", "--text": "#d4af37", "--male": "#4dc0dd", "--female": "#e8b4c8", "--buttonColor": "#d4af37", "--buttonHoverColor": "#b08f1f", "--jadSpace": "#d4af37", "--tree-line": "#d4af37", "--cardBack": "#1a1a1a", "--topTab": "#0a0a0a", "--topTabBorderC": "#d4af37", "--searchBack": "#2a2a2a", "--selectBack": "#3a3320", "--selectBorder": "#d4af37", "--familyHole": "#3a3320", "--familyHoleColor": "#f0e0a8", "--otherButtonColor": "#cfcfcf", "--otherButtonHoverColor": "#b8ac85", "--otherColor": "#27251c" } }
  };
  const DEF = { accent: "#f88d00", back: "#5c3d17", treeBg: "#e9d7a9", male: "#39a9bd", female: "#e4939a", line: "#030303", card: "#ffffff", text: "#333333" };
  const IDS = ["accent", "back", "treeBg", "male", "female", "line", "card", "text"];

  function apply(vars) { Object.keys(vars).forEach((k) => document.documentElement.style.setProperty(k, vars[k])); }
  function shade(hex, amt) { const n = parseInt(hex.slice(1), 16); let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; r = Math.max(0, Math.min(255, Math.round(r + amt * 255))); g = Math.max(0, Math.min(255, Math.round(g + amt * 255))); b = Math.max(0, Math.min(255, Math.round(b + amt * 255))); return "#" + [r, g, b].map((x) => x.toString(16).padStart(2, "0")).join(""); }
  function customVars(c) { return { "--back": "linear-gradient(180deg," + shade(c.back, .08) + "," + shade(c.back, -.10) + ")", "--backpeople": "radial-gradient(circle at 20% 20%," + shade(c.treeBg, .14) + " 0%,transparent 45%),radial-gradient(circle at 80% 80%," + shade(c.treeBg, -.05) + " 0%,transparent 45%)," + c.treeBg, "--ink": c.text, "--text": c.text, "--male": c.male, "--female": c.female, "--buttonColor": c.accent, "--jadSpace": c.accent, "--tree-line": c.line, "--cardBack": c.card, "--topTab": shade(c.back, .72), "--topTabBorderC": c.accent, "--searchBack": c.accent, "--selectBack": shade(c.accent, .48), "--selectBorder": c.accent, "--familyHole": shade(c.accent, .55), "--familyHoleColor": shade(c.accent, -.35) }; }
  function markActive(k) { document.querySelectorAll(".theme-circle").forEach((c) => { c.classList.toggle("active", c.dataset.theme === k); }); }
  function build() { const wrap = document.getElementById("themeSwatches"); if (!wrap) return; wrap.innerHTML = ""; Object.keys(THEMES).forEach((k) => { const t = THEMES[k]; const b = document.createElement("button"); b.type = "button"; b.className = "theme-circle"; b.dataset.theme = k; b.title = t.label; b.style.background = t.swatch; b.style.setProperty("--ring", t.ring); b.addEventListener("click", () => { apply(t.vars); markActive(k); try { localStorage.setItem(KEY, JSON.stringify({ type: "preset", name: k })); } catch (_) { } }); wrap.appendChild(b); }); }
  function custom(save) { const colors = {}; IDS.forEach((id) => { const el = document.getElementById("tc-" + id); if (el) colors[id] = el.value; }); apply(customVars(colors)); markActive("custom"); if (save) try { localStorage.setItem(KEY, JSON.stringify({ type: "custom", colors })); } catch (_) { } }
  function load() {
    let raw;
    try { raw = localStorage.getItem(KEY); } catch (_) { }
    if (!raw) { markActive("classic"); return; }
    try {
      const d = JSON.parse(raw);
      if (d.type === "preset" && THEMES[d.name]) {
        apply(THEMES[d.name].vars);
        markActive(d.name);
      } else if (d.type === "custom" && d.colors) {
        apply(customVars(d.colors));
        markActive("custom");
        IDS.forEach((id) => {
          const el = document.getElementById("tc-" + id);
          if (el && d.colors[id]) el.value = d.colors[id];
        });
      }
    } catch (e) { console.warn("Theme load failed:", e); }
  }

  // --- رابط کاربری مدرن دسکتاپ ---
  function buildModernThemeUI() {
    const bar = document.getElementById("themeBar");
    const swatchWrap = document.getElementById("themeSwatches");
    if (!bar || !swatchWrap) return;

    // دکمه بازکردن پنل تم مدرن
    const openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "theme-modern-trigger";
    openBtn.innerHTML = "🎨";
    openBtn.title = "تغییر تم";
    openBtn.setAttribute("aria-label", "تغییر تم");
    bar.appendChild(openBtn);

    // پنل مدرن
    const panel = document.createElement("div");
    panel.className = "theme-modern-panel";
    panel.hidden = true;
    panel.innerHTML = `
      <div class="tmp-header">
        <div class="tmp-title">
          <span class="tmp-title-icon">🎨</span>
          <span>انتخاب تم</span>
        </div>
        <button type="button" class="tmp-close" aria-label="بستن">×</button>
      </div>
      <div class="tmp-body">
        <div class="tmp-section-label">تم‌های آماده</div>
        <div class="tmp-presets"></div>
        <div class="tmp-section-label">تنظیمات سفارشی</div>
        <div class="tmp-custom-grid"></div>
      </div>
      <div class="tmp-footer">
        <button type="button" class="tmp-reset">بازنشانی</button>
        <button type="button" class="tmp-save">ذخیره</button>
      </div>
    `;
    document.body.appendChild(panel);

    // پر کردن تم‌های آماده
    const presetsWrap = panel.querySelector(".tmp-presets");
    Object.keys(THEMES).forEach((k) => {
      const t = THEMES[k];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tmp-preset-btn";
      btn.dataset.theme = k;
      btn.title = t.label;
      btn.innerHTML = `
        <span class="tmp-preset-swatch" style="background:${t.swatch}"></span>
        <span class="tmp-preset-label">${t.label}</span>
      `;
      btn.addEventListener("click", () => {
        apply(t.vars);
        panel.querySelectorAll(".tmp-preset-btn").forEach((b) =>
          b.classList.toggle("active", b.dataset.theme === k)
        );
        markActive(k);
        try { localStorage.setItem(KEY, JSON.stringify({ type: "preset", name: k })); } catch (_) { }
      });
      presetsWrap.appendChild(btn);
    });

    // پر کردن رنگ‌های سفارشی
    const customLabels = {
      accent: "رنگ تاکید",
      back: "پس‌زمینه",
      treeBg: "پس‌زمینه درخت",
      male: "آبی مرد",
      female: "صورتی زن",
      line: "خطوط درخت",
      card: "کارت",
      text: "متن",
    };
    const customWrap = panel.querySelector(".tmp-custom-grid");
    IDS.forEach((id) => {
      const label = document.createElement("label");
      label.className = "tmp-color-row";
      label.innerHTML = `
        <span class="tmp-color-name">${customLabels[id]}</span>
        <input type="color" id="tmp-tc-${id}" value="${DEF[id]}" />
      `;
      customWrap.appendChild(label);
    });

    // همگام‌سازی با پنل قدیمی
    IDS.forEach((id) => {
      const newInput = panel.querySelector(`#tmp-tc-${id}`);
      const oldInput = document.getElementById("tc-" + id);
      if (newInput && oldInput) {
        newInput.addEventListener("input", () => {
          oldInput.value = newInput.value;
          apply(customVars(readCustomColors(panel)));
          markActive("custom");
        });
      }
    });

    // باز/بسته کردن
    openBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      panel.hidden = !panel.hidden;
      if (!panel.hidden) {
        // همگام‌سازی مقادیر فعلی
        IDS.forEach((id) => {
          const oldInput = document.getElementById("tc-" + id);
          const newInput = panel.querySelector(`#tmp-tc-${id}`);
          if (oldInput && newInput) newInput.value = oldInput.value;
        });
      }
    });
    panel.querySelector(".tmp-close").addEventListener("click", () => { panel.hidden = true; });

    // بستن با کلیک بیرون
    document.addEventListener("click", (e) => {
      if (!panel.hidden && !panel.contains(e.target) && e.target !== openBtn) {
        panel.hidden = true;
      }
    });

    // دکمه‌ها
    panel.querySelector(".tmp-reset").addEventListener("click", () => {
      IDS.forEach((id) => {
        const el = panel.querySelector(`#tmp-tc-${id}`);
        if (el) el.value = DEF[id];
        const old = document.getElementById("tc-" + id);
        if (old) old.value = DEF[id];
      });
      apply(THEMES.classic.vars);
      markActive("classic");
      try { localStorage.setItem(KEY, JSON.stringify({ type: "preset", name: "classic" })); } catch (_) { }
    });

    panel.querySelector(".tmp-save").addEventListener("click", () => {
      const colors = readCustomColors(panel);
      IDS.forEach((id) => {
        const old = document.getElementById("tc-" + id);
        if (old) old.value = colors[id];
      });
      apply(customVars(colors));
      markActive("custom");
      try { localStorage.setItem(KEY, JSON.stringify({ type: "custom", colors })); } catch (_) { }
      panel.hidden = true;
    });

    // فعال‌سازی اولیه
    const current = (() => {
      try {
        const raw = localStorage.getItem(KEY);
        if (!raw) return "classic";
        const d = JSON.parse(raw);
        return d.type === "preset" ? d.name : "custom";
      } catch (_) { return "classic"; }
    })();
    panel.querySelectorAll(".tmp-preset-btn").forEach((b) =>
      b.classList.toggle("active", b.dataset.theme === current)
    );
  }

  function readCustomColors(scope) {
    const colors = {};
    IDS.forEach((id) => {
      const el = scope.querySelector(`#tmp-tc-${id}`) || document.getElementById("tc-" + id);
      if (el) colors[id] = el.value;
    });
    return colors;
  }

  // --- رابط کاربری موبایل (کشویی از پایین) ---
  function buildMobileThemeSheet() {
    // فقط در موبایل فعال باشد - پنل دسکتاپ را مخفی نمی‌کنیم، CSS این کار را می‌کند
    const bar = document.getElementById("themeBar");
    if (!bar) return;

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "theme-mobile-trigger";
    trigger.innerHTML = "🎨 تم";
    trigger.setAttribute("aria-label", "تغییر تم");
    bar.appendChild(trigger);

    const backdrop = document.createElement("div");
    backdrop.className = "theme-sheet-backdrop";
    backdrop.hidden = true;

    const sheet = document.createElement("div");
    sheet.className = "theme-sheet";
    sheet.hidden = true;
    sheet.innerHTML = `
      <div class="theme-sheet-handle"></div>
      <div class="theme-sheet-header">
        <h3>انتخاب تم</h3>
        <button type="button" class="theme-sheet-close" aria-label="بستن">×</button>
      </div>
      <div class="theme-sheet-body">
        <div class="theme-sheet-section-label">تم‌های آماده</div>
        <div class="theme-sheet-presets"></div>
        <div class="theme-sheet-section-label">رنگ‌های سفارشی</div>
        <div class="theme-sheet-custom"></div>
      </div>
      <div class="theme-sheet-footer">
        <button type="button" class="theme-sheet-reset">بازنشانی</button>
        <button type="button" class="theme-sheet-save">ذخیره</button>
      </div>
    `;

    document.body.appendChild(backdrop);
    document.body.appendChild(sheet);

    // پر کردن تم‌ها
    const presetsWrap = sheet.querySelector(".theme-sheet-presets");
    Object.keys(THEMES).forEach((k) => {
      const t = THEMES[k];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "theme-sheet-preset";
      btn.dataset.theme = k;
      btn.innerHTML = `
        <span class="theme-sheet-preset-swatch" style="background:${t.swatch}"></span>
        <span>${t.label}</span>
      `;
      btn.addEventListener("click", () => {
        apply(t.vars);
        sheet.querySelectorAll(".theme-sheet-preset").forEach((b) =>
          b.classList.toggle("active", b.dataset.theme === k)
        );
        markActive(k);
        try { localStorage.setItem(KEY, JSON.stringify({ type: "preset", name: k })); } catch (_) { }
        syncCustomInputs();
      });
      presetsWrap.appendChild(btn);
    });

    // رنگ‌های سفارشی موبایل
    const customLabels = {
      accent: "تاکید", back: "پس‌زمینه", treeBg: "درخت",
      male: "آبی مرد", female: "صورتی زن", line: "خطوط",
      card: "کارت", text: "متن",
    };
    const customWrap = sheet.querySelector(".theme-sheet-custom");
    IDS.forEach((id) => {
      const label = document.createElement("label");
      label.className = "theme-sheet-color-row";
      label.innerHTML = `
        <span>${customLabels[id]}</span>
        <input type="color" id="sheet-tc-${id}" value="${DEF[id]}" />
      `;
      customWrap.appendChild(label);
      const inp = label.querySelector("input");
      inp.addEventListener("input", () => {
        const colors = readSheetColors();
        apply(customVars(colors));
        markActive("custom");
        sheet.querySelectorAll(".theme-sheet-preset").forEach((b) => b.classList.remove("active"));
      });
    });

    function readSheetColors() {
      const colors = {};
      IDS.forEach((id) => {
        const el = sheet.querySelector(`#sheet-tc-${id}`);
        if (el) colors[id] = el.value;
      });
      return colors;
    }
    function syncCustomInputs() {
      IDS.forEach((id) => {
        const el = sheet.querySelector(`#sheet-tc-${id}`);
        const old = document.getElementById("tc-" + id);
        if (el && old) el.value = old.value;
      });
    }

    // باز کردن
    function openSheet() {
      syncCustomInputs();
      backdrop.hidden = false;
      sheet.hidden = false;
      requestAnimationFrame(() => {
        backdrop.classList.add("open");
        sheet.classList.add("open");
      });
      document.body.style.overflow = "hidden";
    }
    function closeSheet() {
      sheet.classList.remove("open");
      backdrop.classList.remove("open");
      document.body.style.overflow = "";
      setTimeout(() => { sheet.hidden = true; backdrop.hidden = true; }, 300);
    }
    trigger.addEventListener("click", openSheet);
    sheet.querySelector(".theme-sheet-close").addEventListener("click", closeSheet);
    backdrop.addEventListener("click", closeSheet);

    // دکمه‌ها
    sheet.querySelector(".theme-sheet-reset").addEventListener("click", () => {
      apply(THEMES.classic.vars);
      markActive("classic");
      IDS.forEach((id) => {
        const el = sheet.querySelector(`#sheet-tc-${id}`);
        if (el) el.value = DEF[id];
        const old = document.getElementById("tc-" + id);
        if (old) old.value = DEF[id];
      });
      sheet.querySelectorAll(".theme-sheet-preset").forEach((b) =>
        b.classList.toggle("active", b.dataset.theme === "classic")
      );
      try { localStorage.setItem(KEY, JSON.stringify({ type: "preset", name: "classic" })); } catch (_) { }
    });
    sheet.querySelector(".theme-sheet-save").addEventListener("click", () => {
      const colors = readSheetColors();
      IDS.forEach((id) => {
        const old = document.getElementById("tc-" + id);
        if (old) old.value = colors[id];
      });
      apply(customVars(colors));
      markActive("custom");
      try { localStorage.setItem(KEY, JSON.stringify({ type: "custom", colors })); } catch (_) { }
      closeSheet();
    });
  }

   // --- شروع ---
  renderTree();
  applyZoom();
  if (rootPersonIds[0]) showAncestry(rootPersonIds[0]);

  setTimeout(() => {
    injectToolbarButtons();
    handleDeepLink();
  }, 100);

  window.addEventListener("hashchange", handleDeepLink);
  window.addEventListener("resize", () => requestAnimationFrame(drawConnectors));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => drawConnectors());

  // --- API عمومی ---
  window.TreeApp = {
    people, marriages, rootPersonIds, personKey, keyPaths, expanded,
    _newId, _normalize, saveState, invalidateCache,
    exportData, importData, pickImportFile,
    getPerson, parentsOf, childrenOf, unionsOf, otherSpouse,
    renderTree, applyZoom, drawConnectors,
    handleNavigate, scrollToPerson, openPerson, closePerson,
    allLocationsOf, resolveRoleLabel,
    fitToScreen, expandAll, collapseAll, showShortcutsHelp,
    ROLE_LABELS, toFa, escapeHTML,
    getSourceHash: () => _sourceHash,
    getStorageKey: () => STORAGE_KEY,
  };

    if (vp) {
    // یک تابع برای اسکرول به مرکز
    const centerTree = () => {
      vp.scrollLeft = Math.max(0, (vp.scrollWidth - vp.clientWidth) / 2);
      vp.scrollTop = 0; // اگر می‌خواهید از نظر عمودی هم بالای صفحه باشد
    };

    window.addEventListener("load", () => {
      centerTree();
      requestAnimationFrame(drawConnectors);
    });

    // حل مشکل بسته شدن و باز شدن راهنما: وقتی ارتفاع صفحه تغییر کرد یا راهنما بسته شد، دوباره مرکزچین کن
    window.addEventListener("resize", centerTree);
    
    // بعد از اینکه انیمیشن ورود تمام شد (حدود ۳ ثانیه بعد)، یک بار دیگر مرکزچین کن
    setTimeout(centerTree, 1000);
    setTimeout(centerTree, 3000);
  }
})();