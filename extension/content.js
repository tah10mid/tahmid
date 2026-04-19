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

  function matchesTarget(text, target) {
    if (!text || !target) return false;
    const hay = text.toLowerCase();
    const needle = target.toLowerCase();
    if (hay.includes(needle)) return true;
    const normHay = hay.replace(/\s+/g, "");
    const normNeedle = needle.replace(/\s+/g, "");
    return normHay.includes(normNeedle);
  }

  function findRowForTarget(target, rowSelector) {
    const selectors = rowSelector
      ? [rowSelector]
      : DEFAULT_ROW_SELECTORS;

    const candidates = new Set();
    for (const sel of selectors) {
      try {
        document.querySelectorAll(sel).forEach((el) => candidates.add(el));
      } catch (_) {
        // invalid selector, skip
      }
    }

    let best = null;
    let bestSize = Infinity;
    for (const el of candidates) {
      const txt = textOf(el);
      if (!matchesTarget(txt, target)) continue;
      if (txt.length < bestSize) {
        best = el;
        bestSize = txt.length;
      }
    }
    return best;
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
      } catch (_) {
        // invalid selector, skip
      }
    }
    return null;
  }

  function clickEl(el) {
    el.scrollIntoView({ block: "center", behavior: "instant" });
    el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    el.click();
  }

  async function registerAll(payload) {
    const { targets, rowSelector, addSelector, confirmSelector, delay } =
      payload;
    const log = [];
    let registered = 0;

    for (const target of targets) {
      const row = findRowForTarget(target, rowSelector);
      if (!row) {
        log.push({ kind: "err", message: `✗ ${target}: section not found on page` });
        continue;
      }
      const btn = findAddButton(row, addSelector);
      if (!btn) {
        log.push({
          kind: "err",
          message: `✗ ${target}: add button not found in row`,
        });
        continue;
      }
      try {
        clickEl(btn);
        registered += 1;
        log.push({ kind: "ok", message: `✓ ${target}: add clicked` });
      } catch (err) {
        log.push({
          kind: "err",
          message: `✗ ${target}: click failed – ${err.message}`,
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
          log.push({
            kind: "err",
            message: "✗ confirm button not found",
          });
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
