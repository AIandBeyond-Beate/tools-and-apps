// Chat-Blur – automatischer Test
// Lädt die Extension in Chromium und prüft sie auf Nachbau-Seiten der drei Tools.
// Die echten Websites werden NICHT aufgerufen: Alle Anfragen an claude.ai,
// chatgpt.com und m365.cloud.microsoft werden lokal mit den Dateien aus
// test/fixtures beantwortet.
//
// Start:  node chat-blur/test/run-tests.js [screenshot-ordner]

const path = require("path");
const fs = require("fs");
const os = require("os");
const { chromium } = require("playwright");

const EXT = path.resolve(__dirname, "..");
const FIX = path.join(__dirname, "fixtures");
const SHOTS = process.argv[2];

const SITES = [
  {
    name: "Claude",
    url: "https://claude.ai/recents",
    file: "claude.html",
    neutral: "Claude\u200B",
    blurred: ["chat1", "chat4", "project", "search1", "design", "session", "artifact"],
    visible: ["demo", "demo2", "search2", "new", "navprojects", "navdesign", "heading", "extlink"]
  },
  {
    name: "ChatGPT",
    url: "https://chatgpt.com/",
    file: "chatgpt.html",
    neutral: "ChatGPT\u200B",
    blurred: ["chat1", "project", "projchat", "search1"],
    visible: ["demo", "new", "extlink"]
  },
  {
    name: "Copilot",
    url: "https://m365.cloud.microsoft/chat",
    file: "copilot.html",
    neutral: "Microsoft 365 Copilot\u200B",
    blurred: ["chat1", "conv", "cpproject", "cpitem"],
    visible: ["demo", "answer", "navagents"]
  },
  {
    name: "Gemini",
    url: "https://gemini.google.com/app",
    file: "gemini.html",
    neutral: "Gemini\u200B",
    blurred: ["chat1", "chat2", "gem"],
    visible: ["demo", "new", "answer"]
  }
];

let failures = 0;
function check(ok, msg) {
  console.log(`${ok ? "✅" : "❌"} ${msg}`);
  if (!ok) failures++;
}

async function filterOf(page, id) {
  return page.$eval(`#${id}`, (el) => getComputedStyle(el).filter);
}

(async () => {
  const userDir = fs.mkdtempSync(path.join(os.tmpdir(), "chatblur-"));
  const ctx = await chromium.launchPersistentContext(userDir, {
    headless: true,
    channel: "chromium",
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`]
  });

  await ctx.route(/^https:\/\/(claude\.ai|chatgpt\.com|m365\.cloud\.microsoft|gemini\.google\.com)\//, (route) => {
    const u = new URL(route.request().url());
    const site = SITES.find((s) => new URL(s.url).host === u.host);
    const file = u.pathname.endsWith("_style.css") ? "_style.css" : site.file;
    route.fulfill({
      status: 200,
      contentType: file.endsWith(".css") ? "text/css" : "text/html; charset=utf-8",
      body: fs.readFileSync(path.join(FIX, file))
    });
  });

  let [sw] = ctx.serviceWorkers();
  if (!sw) sw = await ctx.waitForEvent("serviceworker");
  const setStore = (obj) => sw.evaluate((o) => chrome.storage.local.set(o), obj);
  const badge = () => sw.evaluate(() => chrome.action.getBadgeText({}));

  await sw.evaluate(() => new Promise((r) => setTimeout(r, 300)));
  check((await badge()) === "", "Start: Schutz ist aus, kein Abzeichen");

  for (const site of SITES) {
    console.log(`\n— ${site.name} —`);
    await setStore({ enabled: false });
    const page = await ctx.newPage();
    await page.setViewportSize({ width: 900, height: 520 });
    await page.goto(site.url);
    await page.waitForTimeout(300);

    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${site.name}-aus.png`) });
    for (const id of site.blurred) {
      check((await filterOf(page, id)) === "none", `AUS: #${id} normal sichtbar`);
    }
    const originalTitle = await page.title();

    // Einschalten
    await setStore({ enabled: true });
    await page.waitForTimeout(400);
    check((await badge()) === "AN", "AN: Abzeichen zeigt „AN“");
    for (const id of site.blurred) {
      check((await filterOf(page, id)).includes("blur"), `AN: #${id} unscharf`);
    }
    for (const id of site.visible) {
      check((await filterOf(page, id)) === "none", `AN: #${id} bleibt lesbar`);
    }
    check((await page.title()) === site.neutral, `AN: Tab-Titel neutral („${site.neutral.trim()}“)`);
    await page.mouse.move(0, 0);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${site.name}-an.png`) });

    // Hover deckt auf
    await page.hover(`#${site.blurred[0]}`);
    await page.waitForTimeout(300);
    check((await filterOf(page, site.blurred[0])) === "none", `AN: Maus drüber deckt #${site.blurred[0]} auf`);
    await page.mouse.move(0, 0);

    // Neuer Eintrag erscheint (z. B. neuer Chat) → sofort unscharf
    const newFilter = await page.evaluate(() => {
      const a = document.createElement("a");
      a.href = location.host === "claude.ai" ? "/chat/neu" : location.host === "chatgpt.com" ? "/c/neu" : location.host === "gemini.google.com" ? "/app/neu" : "/chat/conversation/neu";
      a.textContent = "Neuer Kunde Geheim";
      (document.querySelector("nav, [role=navigation]")).appendChild(a);
      return getComputedStyle(a).filter;
    });
    check(newFilter.includes("blur"), "AN: neu erscheinender Chat ist sofort unscharf");

    // Umbenennen in DEMO → wird lesbar
    await page.evaluate((id) => {
      const el = document.getElementById(id);
      const target = el.querySelector("span") || el;
      target.textContent = "DEMO umbenannt";
    }, site.blurred[0]);
    await page.waitForTimeout(100);
    check((await filterOf(page, site.blurred[0])) === "none", "AN: in „DEMO …“ umbenannter Chat wird lesbar");

    // Neu laden: kein Aufblitzen (Schalter steht schon beim Seitenaufbau auf „on“)
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        window.__stateAtDomReady = document.documentElement.getAttribute("data-chatblur");
      });
    });
    await page.reload();
    await page.waitForTimeout(300);
    check((await page.evaluate(() => window.__stateAtDomReady)) === "on", "Neu laden: Schutz greift schon beim Seitenaufbau");

    // Tab-Titel-Schutz abschaltbar
    await setStore({ protectTitle: false });
    await page.waitForTimeout(200);
    check((await page.title()) === originalTitle, "Tab-Titel-Schutz aus: Originaltitel zurück");
    await setStore({ protectTitle: true });

    // Ausschalten
    await setStore({ enabled: false });
    await page.waitForTimeout(300);
    for (const id of site.blurred.slice(1)) {
      check((await filterOf(page, id)) === "none", `AUS: #${id} wieder sichtbar`);
    }
    check((await page.title()) === originalTitle, "AUS: Originaltitel zurück");
    check((await badge()) === "", "AUS: Abzeichen weg");
    await page.close();
  }

  // Update/Installation bei offenem Tab: Skripte werden nachgeladen,
  // ohne Doppelung oder Konflikt mit dem bereits laufenden Skript
  await setStore({ enabled: false, strength: 8 });
  const up = await ctx.newPage();
  await up.goto(SITES[0].url);
  await up.waitForTimeout(300);
  const injected = await sw.evaluate(() => injectIntoOpenTabs().then(() => true, (e) => String(e)));
  check(injected === true, "\nUpdate: Nachladen in offene Tabs läuft fehlerfrei");
  await setStore({ enabled: true });
  await up.waitForTimeout(400);
  check((await filterOf(up, "chat1")).includes("blur"), "Update: Tab reagiert danach weiter auf AN");
  await setStore({ enabled: false });
  await up.waitForTimeout(400);
  check((await filterOf(up, "chat1")) === "none", "Update: Tab reagiert danach weiter auf AUS");
  await up.close();

  // Blur-Stärke
  await setStore({ enabled: true, strength: 12 });
  const p = await ctx.newPage();
  await p.goto(SITES[0].url);
  await p.waitForTimeout(300);
  check((await filterOf(p, "chat1")) === "blur(12px)", "\nEinstellung: Blur-Stärke 12 px wird übernommen");
  await p.close();

  await ctx.close();
  fs.rmSync(userDir, { recursive: true, force: true });
  console.log(failures ? `\n${failures} Prüfung(en) fehlgeschlagen.` : "\nAlle Prüfungen bestanden.");
  process.exit(failures ? 1 : 0);
})();
