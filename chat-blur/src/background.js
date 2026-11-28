// Chat-Blur – Hintergrund-Skript
// Aufgaben: An/Aus umschalten (Klick aufs Symbol oder Tastenkürzel)
// und das Abzeichen „AN“ am Symbol anzeigen.
// Die Websites lesen den Zustand selbst aus dem lokalen Speicher,
// daher braucht die Extension keine Rechte auf deine Tabs.

const DEFAULTS = {
  enabled: false,
  marker: "DEMO",
  strength: 8,
  protectTitle: true
};

async function getSettings() {
  const stored = await chrome.storage.local.get(DEFAULTS);
  return { ...DEFAULTS, ...stored };
}

async function updateBadge(enabled) {
  await chrome.action.setBadgeText({ text: enabled ? "AN" : "" });
  await chrome.action.setBadgeBackgroundColor({ color: "#D93025" });
  if (chrome.action.setBadgeTextColor) {
    await chrome.action.setBadgeTextColor({ color: "#FFFFFF" });
  }
  await chrome.action.setTitle({
    title: enabled
      ? "Chat-Blur: AN – klicken zum Ausschalten (Alt+Shift+B)"
      : "Chat-Blur: AUS – klicken zum Einschalten (Alt+Shift+B)"
  });
}

async function toggle() {
  const { enabled } = await getSettings();
  await chrome.storage.local.set({ enabled: !enabled });
  // Das Abzeichen wird über storage.onChanged aktualisiert.
}

chrome.action.onClicked.addListener(() => {
  toggle();
});

chrome.commands.onCommand.addListener((command) => {
  if (command === "toggle-blur") {
    toggle();
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.enabled) {
    updateBadge(Boolean(changes.enabled.newValue));
  }
});

async function init() {
  const settings = await getSettings();
  // Fehlende Standardwerte einmalig speichern.
  await chrome.storage.local.set(settings);
  await updateBadge(settings.enabled);
}

// Nach Installation oder Update: Chat-Blur sofort in alle bereits offenen
// Tabs der drei Tools laden. So muss niemand die Tabs neu laden.
async function injectIntoOpenTabs() {
  const groups = chrome.runtime.getManifest().content_scripts || [];
  for (const group of groups) {
    let tabs = [];
    try {
      tabs = await chrome.tabs.query({ url: group.matches });
    } catch (e) {
      continue;
    }
    for (const tab of tabs) {
      try {
        await chrome.scripting.insertCSS({ target: { tabId: tab.id }, files: group.css });
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: group.js });
      } catch (e) {
        // Tab nicht erreichbar (z. B. gerade am Laden) – beim nächsten Laden greift es ohnehin.
      }
    }
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  await init();
  await injectIntoOpenTabs();
});
chrome.runtime.onStartup.addListener(init);
// Auch beim Aufwachen des Service Workers das Abzeichen sicher setzen.
getSettings().then((s) => updateBadge(s.enabled));
