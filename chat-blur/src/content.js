// Chat-Blur – läuft direkt auf claude.ai, chatgpt.com und Microsoft 365 Copilot.
// Aufgaben:
// 1. Schalter am Seitenanfang setzen (html[data-chatblur="on"|"off"]).
//    Die eigentliche Unschärfe steht in den CSS-Dateien.
// 2. Demo-Chats markieren: Titel beginnt mit dem Marker → bleibt lesbar.
// 3. Tab-Titel neutral halten, solange der Schutz an ist.
// Es werden keine Daten gesendet. Gelesen werden nur die lokalen Einstellungen.

(() => {
  if (window.__chatBlurLoaded) return;
  window.__chatBlurLoaded = true;

  const DEFAULTS = {
    enabled: false,
    marker: "DEMO",
    strength: 8,
    protectTitle: true
  };

  const root = document.documentElement;

  // Fail-safe: Bis die Einstellungen gelesen sind, ist alles unscharf.
  // So blitzt beim Laden nichts auf.
  root.setAttribute("data-chatblur", "on");

  let settings = { ...DEFAULTS, enabled: true };
  let ready = false;

  // ---------- Tab-Titel ----------
  // Das unsichtbare Zeichen am Ende (​) unterscheidet unseren Titel
  // vom Original, falls die Seite selbst z. B. nur „Claude“ setzt.
  const host = location.hostname;
  const NEUTRAL_TITLE =
    (host.endsWith("claude.ai")
      ? "Claude"
      : host.endsWith("chatgpt.com") || host.endsWith("openai.com")
        ? "ChatGPT"
        : "Microsoft 365 Copilot") + "​";

  let realTitle = null;

  function titleProtectionActive() {
    return settings.enabled && settings.protectTitle;
  }

  function enforceTitle() {
    if (!titleProtectionActive()) return;
    const current = document.title;
    if (current !== NEUTRAL_TITLE) {
      realTitle = current;
      document.title = NEUTRAL_TITLE;
    }
  }

  function restoreTitle() {
    if (realTitle !== null && document.title === NEUTRAL_TITLE) {
      document.title = realTitle;
    }
    realTitle = null;
  }

  // ---------- Demo-Chats ----------
  const CANDIDATES = [
    "a",
    "li",
    "[role='option']",
    "[role='treeitem']",
    "[role='listitem']",
    "[role='menuitem']",
    "[cmdk-item]",
    "[data-testid^='history-item']"
  ].join(",");

  function normalize(text) {
    // Führende Zeichen wie [, (, #, Emoji oder Leerzeichen ignorieren.
    return (text || "").replace(/^[^\p{L}\p{N}]+/u, "").toLocaleUpperCase("de-DE");
  }

  function isDemo(el) {
    const marker = normalize(settings.marker).trim();
    if (!marker) return false;
    // Container mit mehreren Links (z. B. ganze Listen) nie freigeben.
    const links = el.querySelectorAll("a").length + (el.matches("a") ? 1 : 0);
    if (links > 1) return false;
    return normalize(el.textContent).startsWith(marker);
  }

  function evaluate(el) {
    if (isDemo(el)) {
      if (!el.hasAttribute("data-chatblur-demo")) el.setAttribute("data-chatblur-demo", "");
    } else if (el.hasAttribute("data-chatblur-demo")) {
      el.removeAttribute("data-chatblur-demo");
    }
  }

  function scanAll() {
    document.querySelectorAll(CANDIDATES).forEach(evaluate);
  }

  function evaluateAncestors(node) {
    // Titel wurde umbenannt oder Inhalt geändert → umgebende Einträge prüfen.
    const start = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    for (let cur = start; cur && cur !== root; cur = cur.parentElement) {
      if (cur.matches(CANDIDATES)) evaluate(cur);
    }
  }

  function evaluateSubtree(el) {
    // Neu eingefügter Bereich → er selbst und alle Einträge darin.
    if (el.matches(CANDIDATES)) evaluate(el);
    el.querySelectorAll(CANDIDATES).forEach(evaluate);
  }

  // ---------- Schalter ----------
  function applyRootState() {
    const want = settings.enabled ? "on" : "off";
    if (root.getAttribute("data-chatblur") !== want) {
      root.setAttribute("data-chatblur", want);
    }
    const strength = `${Number(settings.strength) || DEFAULTS.strength}px`;
    if (root.style.getPropertyValue("--chatblur-strength") !== strength) {
      root.style.setProperty("--chatblur-strength", strength);
    }
  }

  function apply() {
    applyRootState();
    if (settings.enabled) {
      scanAll();
    }
    if (titleProtectionActive()) {
      enforceTitle();
    } else {
      restoreTitle();
    }
  }

  // ---------- Beobachter ----------
  const observer = new MutationObserver((records) => {
    if (!settings.enabled) return;
    if (ready) {
      for (const r of records) {
        evaluateAncestors(r.target);
        if (r.type === "childList") {
          r.addedNodes.forEach((n) => {
            if (n.nodeType === Node.ELEMENT_NODE) evaluateSubtree(n);
          });
        }
      }
    }
    enforceTitle();
  });

  observer.observe(root, {
    subtree: true,
    childList: true,
    characterData: true
  });

  // Die Seite könnte unser Attribut am <html> beim Neuaufbau entfernen → neu setzen.
  const rootObserver = new MutationObserver(() => {
    if (ready) applyRootState();
  });

  rootObserver.observe(root, {
    attributes: true,
    attributeFilter: ["data-chatblur", "style"]
  });

  // ---------- Einstellungen laden und auf Änderungen hören ----------
  function safe(fn) {
    try {
      fn();
    } catch (e) {
      // Extension wurde neu geladen/aktualisiert: Dieses alte Skript ist
      // nicht mehr verbunden. Nichts tun, der Zustand bleibt wie er ist.
    }
  }

  safe(() => {
    chrome.storage.local.get(DEFAULTS).then((stored) => {
      settings = { ...DEFAULTS, ...stored };
      ready = true;
      apply();
    });

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local") return;
      for (const [key, { newValue }] of Object.entries(changes)) {
        if (key in DEFAULTS) settings[key] = newValue;
      }
      ready = true;
      apply();
    });
  });
})();
