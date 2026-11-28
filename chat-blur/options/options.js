// Chat-Blur – Einstellungsseite

const DEFAULTS = {
  enabled: false,
  marker: "DEMO",
  strength: 8,
  protectTitle: true
};

const $ = (id) => document.getElementById(id);

let savedTimer = null;
function showSaved() {
  $("saved").textContent = "Gespeichert ✓";
  clearTimeout(savedTimer);
  savedTimer = setTimeout(() => ($("saved").textContent = ""), 1500);
}

function renderStatus(enabled) {
  $("status-text").textContent = enabled
    ? "AN – Chat-Titel sind unscharf."
    : "AUS – alles ist normal sichtbar.";
  $("status-text").classList.toggle("on", enabled);
  $("toggle").textContent = enabled ? "Ausschalten" : "Einschalten";
}

function renderStrength(value) {
  $("strength-value").textContent = `${value} px`;
  $("preview").style.filter = `blur(${value}px)`;
}

async function init() {
  const s = { ...DEFAULTS, ...(await chrome.storage.local.get(DEFAULTS)) };

  renderStatus(s.enabled);
  $("marker").value = s.marker;
  $("strength").value = s.strength;
  renderStrength(s.strength);
  $("protectTitle").checked = s.protectTitle;

  $("toggle").addEventListener("click", async () => {
    const { enabled } = await chrome.storage.local.get({ enabled: false });
    await chrome.storage.local.set({ enabled: !enabled });
  });

  $("marker").addEventListener("input", async (e) => {
    await chrome.storage.local.set({ marker: e.target.value.trim() });
    showSaved();
  });

  $("strength").addEventListener("input", async (e) => {
    const value = Number(e.target.value);
    renderStrength(value);
    await chrome.storage.local.set({ strength: value });
    showSaved();
  });

  $("protectTitle").addEventListener("change", async (e) => {
    await chrome.storage.local.set({ protectTitle: e.target.checked });
    showSaved();
  });

  $("shortcuts").addEventListener("click", () => {
    // Edge leitet chrome:// automatisch auf edge:// um.
    chrome.tabs.create({ url: "chrome://extensions/shortcuts" });
  });

  try {
    const commands = await chrome.commands.getAll();
    const cmd = commands.find((c) => c.name === "toggle-blur");
    $("shortcut").textContent = cmd && cmd.shortcut ? cmd.shortcut : "nicht gesetzt";
  } catch (e) {
    // Anzeige bleibt beim Standard.
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.enabled) {
      renderStatus(Boolean(changes.enabled.newValue));
    }
  });
}

init();
