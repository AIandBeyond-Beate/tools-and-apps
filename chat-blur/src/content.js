// Chat-Blur – läuft direkt auf claude.ai, chatgpt.com, Microsoft 365 Copilot und Gemini.
// Aufgaben:
// 1. Schalter am Seitenanfang setzen (html[data-chatblur="on"|"off"]).
//    Die eigentliche Unschärfe steht in den CSS-Dateien.
// 2. Einzel-Elemente erkennen: Jeder Link auf derselben Website, dessen Adresse
//    eine ID enthält (Chat, Projekt, Design, Artefakt, Code-Sitzung …), wird
//    markiert und damit unscharf. Menüpunkte ohne ID bleiben lesbar.
// 3. Demo-Chats markieren: Titel beginnt mit dem Marker → bleibt lesbar.
// 4. Tab-Titel neutral halten, solange der Schutz an ist.
// Es werden keine Daten gesendet. Gelesen werden nur die lokalen Einstellungen.

(() => {
  // Nach einem Update der Extension läuft in offenen Tabs evtl. noch das alte
  // Skript. Es wird hier sauber beendet, damit sich beide nicht stören.
  const previous = window.__chatBlur;
  if (previous) {
    if (previous.alive()) return;
    previous.stop();
  }

  function alive() {
    try {
      return Boolean(chrome.runtime && chrome.runtime.id);
    } catch (e) {
      return false;
    }
  }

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
  // Das unsichtbare Zeichen am Ende (\u200B) unterscheidet unseren Titel
  // vom Original, falls die Seite selbst z. B. nur „Claude“ setzt.
  const host = location.hostname;
  const NEUTRAL_TITLE =
    (host.endsWith("claude.ai")
      ? "Claude"
      : host.endsWith("chatgpt.com") || host.endsWith("openai.com")
        ? "ChatGPT"
        : host.endsWith("gemini.google.com")
          ? "Gemini"
          : "Microsoft 365 Copilot") + "\u200B";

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

  // ---------- Einzel-Elemente (Links mit ID) ----------
  // Eine ID ist ein Adressteil mit mind. 12 Zeichen aus Buchstaben, Ziffern,
  // _ oder - und mindestens einer Ziffer. Beispiele:
  //   /chat/9f1c2a7e-3b4d-…   /code/session_013YM2Jj…   /g/g-p-67a1b2…
  // Menüpunkte wie /projects, /design, /recents haben keine ID.
  const ID_PART = /^[A-Za-z0-9_-]{12,}$/;
  const HAS_DIGIT = /\d/;

  function looksLikeId(part) {
    return ID_PART.test(part) && HAS_DIGIT.test(part);
  }

  function isItemLink(a) {
    const raw = a.getAttribute("href");
    if (!raw || raw.startsWith("#") || raw.startsWith("javascript:")) return false;
    let url;
    try {
      url = new URL(raw, location.href);
    } catch (e) {
      return false;
    }
    if (url.hostname !== location.hostname) return false;
    if (url.pathname.split("/").some(looksLikeId)) return true;
    for (const value of url.searchParams.values()) {
      if (looksLikeId(value)) return true;
    }
    return false;
  }

  function markItem(a) {
    if (isItemLink(a)) {
      if (!a.hasAttribute("data-chatblur-item")) a.setAttribute("data-chatblur-item", "");
    } else if (a.hasAttribute("data-chatblur-item")) {
      a.removeAttribute("data-chatblur-item");
    }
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
    "[data-testid^='history-item']",
    "[data-test-id='conversation']",
    "[role='button']"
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
    if (el.tagName === "A") markItem(el);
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
    scanAll();
    if (titleProtectionActive()) {
      enforceTitle();
    } else {
      restoreTitle();
    }
  }

  // ---------- Beobachter ----------
  // Läuft immer (auch bei „aus“), damit beim Einschalten sofort alles
  // markiert ist. Die Unschärfe selbst wirkt nur bei „an“.
  const observer = new MutationObserver((records) => {
    if (!alive()) return stop();
    for (const r of records) {
      evaluateAncestors(r.target);
      if (r.type === "childList") {
        r.addedNodes.forEach((n) => {
          if (n.nodeType === Node.ELEMENT_NODE) evaluateSubtree(n);
        });
      } else if (r.type === "attributes" && r.target.tagName === "A") {
        markItem(r.target);
      }
    }
    enforceTitle();
  });

  observer.observe(root, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["href"]
  });

  // Die Seite könnte unser Attribut am <html> beim Neuaufbau entfernen → neu setzen.
  const rootObserver = new MutationObserver(() => {
    if (!alive()) return stop();
    if (ready) applyRootState();
  });

  rootObserver.observe(root, {
    attributes: true,
    attributeFilter: ["data-chatblur", "style"]
  });

  function stop() {
    observer.disconnect();
    rootObserver.disconnect();
  }

  window.__chatBlur = { alive, stop };

  // ---------- Einstellungen laden und auf Änderungen hören ----------
  try {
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
  } catch (e) {
    // Extension wurde neu geladen/aktualisiert: Dieses Skript ist nicht mehr
    // verbunden. Die neue Version übernimmt.
    stop();
  }

  // Erste Markierung sofort, falls die Seite schon geladen ist
  // (z. B. nach einem Update in einem offenen Tab).
  if (document.body) scanAll();
})();
