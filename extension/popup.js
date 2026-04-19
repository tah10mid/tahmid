const STORAGE_KEY = "registrationHelperConfig";

const DEFAULTS = {
  targets: "",
  rowSelector: "",
  addSelector: "",
  confirmSelector: "",
  delay: 150,
};

const els = {
  targets: document.getElementById("targets"),
  rowSelector: document.getElementById("rowSelector"),
  addSelector: document.getElementById("addSelector"),
  confirmSelector: document.getElementById("confirmSelector"),
  delay: document.getElementById("delay"),
  save: document.getElementById("save"),
  start: document.getElementById("start"),
  statusLine: document.getElementById("statusLine"),
  log: document.getElementById("log"),
};

function parseTargets(raw) {
  return raw
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function readForm() {
  return {
    targets: els.targets.value,
    rowSelector: els.rowSelector.value.trim(),
    addSelector: els.addSelector.value.trim(),
    confirmSelector: els.confirmSelector.value.trim(),
    delay: Number(els.delay.value) || DEFAULTS.delay,
  };
}

function writeForm(cfg) {
  els.targets.value = cfg.targets ?? "";
  els.rowSelector.value = cfg.rowSelector ?? "";
  els.addSelector.value = cfg.addSelector ?? "";
  els.confirmSelector.value = cfg.confirmSelector ?? "";
  els.delay.value = cfg.delay ?? DEFAULTS.delay;
}

async function loadConfig() {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  writeForm({ ...DEFAULTS, ...(stored[STORAGE_KEY] || {}) });
}

async function saveConfig() {
  const cfg = readForm();
  await chrome.storage.local.set({ [STORAGE_KEY]: cfg });
  setStatus("Saved.", "ok");
}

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

async function start() {
  const cfg = readForm();
  const targets = parseTargets(cfg.targets);

  if (!targets.length) {
    setStatus("Add at least one section ID first.", "err");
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

    for (const entry of response.log || []) {
      appendLog(entry.message, entry.kind);
    }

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
    setStatus(
      "Couldn't reach the page. Reload the registration tab and retry.",
      "err"
    );
    appendLog(String(err?.message || err), "err");
  }
}

els.save.addEventListener("click", saveConfig);
els.start.addEventListener("click", start);

loadConfig();
