(() => {
  const DEFAULT_ROW_SELECTORS = [
    "tr",
    ".section-row",
    ".course-row",
    "[data-section]",
    "[data-section-id]",
    "[data-course]",
    "li",
  ];

  const DEFAULT_ADD_SELECTORS = [
    "button.add",
    "button.btn-add",
    "button[name='add']",
    "button[data-action='add']",
    "input[type='button'][value*='Add' i]",
    "input[type='submit'][value*='Add' i]",
    "a.add",
    "a.btn-add",
    "button[title*='add' i]",
    "button",
  ];

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function textOf(node) {
    return (node.textContent || "").replace(/\s+/g, " ").trim();
  }

  function matchesText(text, needle) {
    if (!text || !needle) return false;
    const hay = text.toLowerCase().replace(/\s+/g, "");
    const n = needle.toLowerCase().replace(/\s+/g, "");
    return hay.includes(n);
  }

  function findRowBySectionId(sectionId) {
    const attrSelectors = [
      `[data-section-id="${sectionId}"]`,
      `[data-sectionid="${sectionId}"]`,
      `[data-id="${sectionId}"]`,
      `[data-section="${sectionId}"]`,
      `[id*="${sectionId}"]`,
    ];
    for (const sel of attrSelectors) {
      try {
        const hit = document.querySelector(sel);
        if (hit) return hit.closest("tr, li, .row, .section-row, .course-row") || hit;
      } catch (_) {}
    }
    return null;
  }

  function findRowByText(needles, rowSelector) {
    const selectors = rowSelector ? [rowSelector] : DEFAULT_ROW_SELECTORS;
    const candidates = new Set();
    for (const sel of selectors) {
      try {
        document.querySelectorAll(sel).forEach((el) => candidates.add(el));
      } catch (_) {}
    }

    let best = null;
    let bestSize = Infinity;
    for (const el of candidates) {
      const txt = textOf(el);
      const hit = needles.every((n) => matchesText(txt, n));
      if (!hit) continue;
      if (txt.length < bestSize) {
        best = el;
        bestSize = txt.length;
      }
    }
    return best;
  }

  function findRowForTarget(target, rowSelector) {
    if (target.sectionId) {
      const row = findRowBySectionId(target.sectionId);
      if (row) return row;
    }
    const needles = [];
    if (target.courseCode) needles.push(target.courseCode);
    if (target.sectionName) needles.push(target.sectionName);
    if (!needles.length && target.sectionId) needles.push(target.sectionId);
    return findRowByText(needles, rowSelector);
  }

  function findAddButton(row, addSelector) {
    const selectors = addSelector ? [addSelector] : DEFAULT_ADD_SELECTORS;
    for (const sel of selectors) {
      try {
        const candidates = row.querySelectorAll(sel);
        for (const btn of candidates) {
          if (btn.disabled) continue;
          const label = (
            btn.value ||
            btn.textContent ||
            btn.getAttribute("aria-label") ||
            btn.getAttribute("title") ||
            ""
          ).toLowerCase();
          if (
            /add|register|enroll|select|\+/.test(label) ||
            btn.classList.contains("add") ||
            btn.classList.contains("btn-add")
          ) {
            return btn;
          }
        }
        if (candidates.length === 1) return candidates[0];
      } catch (_) {}
    }
    return null;
  }

  function clickEl(el) {
    el.scrollIntoView({ block: "center", behavior: "instant" });
    el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    el.click();
  }

  function describe(target) {
    if (target.courseCode && target.sectionName)
      return `${target.courseCode}-${target.sectionName} [${target.sectionId}]`;
    return target.sectionId || JSON.stringify(target);
  }

  async function registerAll(payload) {
    const { targets, rowSelector, addSelector, confirmSelector, delay } =
      payload;
    const log = [];
    let registered = 0;

    for (const target of targets) {
      const row = findRowForTarget(target, rowSelector);
      if (!row) {
        log.push({ kind: "err", message: `✗ ${describe(target)}: row not found` });
        continue;
      }
      const btn = findAddButton(row, addSelector);
      if (!btn) {
        log.push({
          kind: "err",
          message: `✗ ${describe(target)}: add button not found in row`,
        });
        continue;
      }
      try {
        clickEl(btn);
        registered += 1;
        log.push({ kind: "ok", message: `✓ ${describe(target)}: add clicked` });
      } catch (err) {
        log.push({
          kind: "err",
          message: `✗ ${describe(target)}: click failed – ${err.message}`,
        });
        continue;
      }
      if (delay > 0) await sleep(delay);
    }

    if (confirmSelector) {
      try {
        const confirm = document.querySelector(confirmSelector);
        if (confirm) {
          clickEl(confirm);
          log.push({ kind: "ok", message: "✓ confirm button clicked" });
        } else {
          log.push({ kind: "err", message: "✗ confirm button not found" });
        }
      } catch (err) {
        log.push({ kind: "err", message: `✗ confirm failed – ${err.message}` });
      }
    }

    return { ok: true, registered, log };
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type !== "REGISTER") return;
    registerAll(msg.payload).then(sendResponse).catch((err) => {
      sendResponse({
        ok: false,
        registered: 0,
        log: [{ kind: "err", message: String(err?.message || err) }],
      });
    });
    return true;
  });
})();
