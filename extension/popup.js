const STORAGE_KEY = "registrationHelperConfig";
const CATALOG_KEY = "registrationHelperCatalog";

const DEFAULT_CATALOG_URL =
  "https://connect-cdn.itzmrz.xyz/backups/spring2026.json";

const DEFAULTS = {
  targets: "",
  queue: [],
  catalogUrl: DEFAULT_CATALOG_URL,
  rowSelector: "",
  addSelector: "",
  confirmSelector: "",
  delay: 150,
};

const els = {
  search: document.getElementById("search"),
  sectionsList: document.getElementById("sectionsList"),
  queue: document.getElementById("queue"),
  targets: document.getElementById("targets"),
  catalogUrl: document.getElementById("catalogUrl"),
  rowSelector: document.getElementById("rowSelector"),
  addSelector: document.getElementById("addSelector"),
  confirmSelector: document.getElementById("confirmSelector"),
  delay: document.getElementById("delay"),
  save: document.getElementById("save"),
  start: document.getElementById("start"),
  refresh: document.getElementById("refreshCatalog"),
  catalogStatus: document.getElementById("catalogStatus"),
  statusLine: document.getElementById("statusLine"),
  log: document.getElementById("log"),
};

let state = {
  queue: [],
  catalog: [],
  index: new Map(),
};

// ---- catalog ----

function normalizeSection(raw) {
  const sectionId =
    raw.sectionId ?? raw.section_id ?? raw.id ?? raw.sectionID ?? null;
  const courseCode =
    raw.courseCode ?? raw.course_code ?? raw.code ?? raw.course ?? "";
  const sectionName =
    raw.sectionName ?? raw.section ?? raw.sectionNo ?? raw.section_no ?? "";
  const faculties = raw.faculties ?? raw.faculty ?? raw.empName ?? "";
  const capacity = raw.capacity ?? raw.totalCapacity ?? null;
  const consumed =
    raw.consumedSeat ?? raw.consumed_seat ?? raw.enrolled ?? null;

  if (!sectionId) return null;
  return {
    sectionId: String(sectionId),
    courseCode: String(courseCode).toUpperCase(),
    sectionName: String(sectionName),
    faculties: String(faculties),
    capacity,
    consumed,
  };
}

function labelFor(sec) {
  const seats =
    sec.capacity != null && sec.consumed != null
      ? ` · ${sec.consumed}/${sec.capacity}`
      : "";
  const fac = sec.faculties ? ` · ${sec.faculties}` : "";
  return `${sec.courseCode}-${sec.sectionName} [${sec.sectionId}]${fac}${seats}`;
}

function buildIndex(sections) {
  const idx = new Map();
  for (const s of sections) {
    idx.set(s.sectionId, s);
    const key = `${s.courseCode}-${s.sectionName}`.toUpperCase();
    if (!idx.has(key)) idx.set(key, s);
  }
  return idx;
}

function populateDatalist(sections) {
  els.sectionsList.innerHTML = "";
  const frag = document.createDocumentFragment();
  for (const s of sections.slice(0, 3000)) {
    const opt = document.createElement("option");
    opt.value = labelFor(s);
    frag.appendChild(opt);
  }
  els.sectionsList.appendChild(frag);
}

async function loadCatalog({ force = false } = {}) {
  const url = els.catalogUrl.value.trim() || DEFAULT_CATALOG_URL;
  els.catalogStatus.textContent = "Loading catalog…";

  if (!force) {
    const cached = (await chrome.storage.local.get(CATALOG_KEY))[CATALOG_KEY];
    if (cached?.url === url && Date.now() - cached.fetchedAt < 12 * 3600_000) {
      state.catalog = cached.sections;
      state.index = buildIndex(state.catalog);
      populateDatalist(state.catalog);
      els.catalogStatus.textContent = `Loaded ${state.catalog.length} sections (cached)`;
      return;
    }
  }

  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const raw = await res.json();
    const list = Array.isArray(raw)
      ? raw
      : raw.data ?? raw.sections ?? raw.courses ?? [];
    const sections = list.map(normalizeSection).filter(Boolean);

    state.catalog = sections;
    state.index = buildIndex(sections);
    populateDatalist(sections);
    await chrome.storage.local.set({
      [CATALOG_KEY]: { url, fetchedAt: Date.now(), sections },
    });
    els.catalogStatus.textContent = `Loaded ${sections.length} sections`;
  } catch (err) {
    els.catalogStatus.textContent = `Catalog unavailable: ${err.message}. Use manual entry.`;
  }
}

// ---- queue ----

function renderQueue() {
  els.queue.innerHTML = "";
  for (const item of state.queue) {
    const li = document.createElement("li");
    li.className = "chip";
    li.textContent = `${item.courseCode || "?"}-${item.sectionName || "?"} [${item.sectionId}]`;
    li.title = "Click to remove";
    li.addEventListener("click", () => {
      state.queue = state.queue.filter((q) => q.sectionId !== item.sectionId);
      renderQueue();
    });
    els.queue.appendChild(li);
  }
}

function resolveQuery(query) {
  if (!query) return null;
  const trimmed = query.trim();
  if (!trimmed) return null;

  const idMatch = trimmed.match(/\[(\d+)\]/) || trimmed.match(/^(\d+)$/);
  if (idMatch) {
    const id = idMatch[1];
    return state.index.get(id) || { sectionId: id, courseCode: "", sectionName: "" };
  }

  const codeMatch = trimmed.toUpperCase().match(/[A-Z]{2,}\s*\d+[A-Z]?\s*-\s*\d+/);
  if (codeMatch) {
    const key = codeMatch[0].replace(/\s+/g, "");
    return state.index.get(key) || null;
  }
  return null;
}

function addToQueue(section) {
  if (!section || !section.sectionId) return;
  if (state.queue.some((q) => q.sectionId === section.sectionId)) return;
  state.queue.push(section);
  renderQueue();
}

// ---- persistence ----

function readForm() {
  return {
    targets: els.targets.value,
    queue: state.queue,
    catalogUrl: els.catalogUrl.value.trim() || DEFAULT_CATALOG_URL,
    rowSelector: els.rowSelector.value.trim(),
    addSelector: els.addSelector.value.trim(),
    confirmSelector: els.confirmSelector.value.trim(),
    delay: Number(els.delay.value) || DEFAULTS.delay,
  };
}

function writeForm(cfg) {
  els.targets.value = cfg.targets ?? "";
  els.catalogUrl.value = cfg.catalogUrl ?? DEFAULT_CATALOG_URL;
  els.rowSelector.value = cfg.rowSelector ?? "";
  els.addSelector.value = cfg.addSelector ?? "";
  els.confirmSelector.value = cfg.confirmSelector ?? "";
  els.delay.value = cfg.delay ?? DEFAULTS.delay;
  state.queue = Array.isArray(cfg.queue) ? cfg.queue : [];
  renderQueue();
}

async function loadConfig() {
  const stored = (await chrome.storage.local.get(STORAGE_KEY))[STORAGE_KEY] || {};
  writeForm({ ...DEFAULTS, ...stored });
}

async function saveConfig() {
  await chrome.storage.local.set({ [STORAGE_KEY]: readForm() });
  setStatus("Saved.", "ok");
}

// ---- status ----

function setStatus(msg, kind = "") {
  els.statusLine.textContent = msg;
  els.statusLine.className = "status-line" + (kind ? " " + kind : "");
}

function appendLog(msg, kind = "") {
  const li = document.createElement("li");
  li.textContent = msg;
  if (kind) li.className = kind;
  els.log.prepend(li);
}

// ---- targets assembly ----

function assembleTargets() {
  const byId = new Map();
  for (const q of state.queue) byId.set(q.sectionId, q);

  for (const line of els.targets.value.split(/\n+/)) {
    const resolved = resolveQuery(line);
    if (resolved && !byId.has(resolved.sectionId)) {
      byId.set(resolved.sectionId, resolved);
    }
  }

  return Array.from(byId.values());
}

// ---- start ----

async function start() {
  const cfg = readForm();
  const targets = assembleTargets();

  if (!targets.length) {
    setStatus("Queue is empty. Add sections first.", "err");
    return;
  }

  await chrome.storage.local.set({ [STORAGE_KEY]: cfg });

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    setStatus("No active tab.", "err");
    return;
  }

  setStatus(`Registering ${targets.length} section(s)…`);
  els.log.innerHTML = "";

  try {
    const response = await chrome.tabs.sendMessage(tab.id, {
      type: "REGISTER",
      payload: {
        targets,
        rowSelector: cfg.rowSelector,
        addSelector: cfg.addSelector,
        confirmSelector: cfg.confirmSelector,
        delay: cfg.delay,
      },
    });

    if (!response) {
      setStatus("No response from page. Open the registration tab and retry.", "err");
      return;
    }
    for (const entry of response.log || []) appendLog(entry.message, entry.kind);

    const failed = (response.log || []).filter((e) => e.kind === "err").length;
    if (response.ok && failed === 0) {
      setStatus(`Done. Registered ${response.registered}/${targets.length}.`, "ok");
    } else {
      setStatus(
        `Finished with issues: ${response.registered}/${targets.length} registered.`,
        "err"
      );
    }
  } catch (err) {
    setStatus("Couldn't reach the page. Reload the registration tab and retry.", "err");
    appendLog(String(err?.message || err), "err");
  }
}

// ---- wiring ----

els.save.addEventListener("click", saveConfig);
els.start.addEventListener("click", start);
els.refresh.addEventListener("click", () => loadCatalog({ force: true }));

els.search.addEventListener("change", () => {
  const section = resolveQuery(els.search.value);
  if (section) {
    addToQueue(section);
    els.search.value = "";
  }
});
els.search.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    const section = resolveQuery(els.search.value);
    if (section) {
      addToQueue(section);
      els.search.value = "";
    }
  }
});

(async () => {
  await loadConfig();
  await loadCatalog();
})();
