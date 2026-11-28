# Chat-Blur – Schutz beim Bildschirmteilen

Macht in **Claude** (inkl. Claude Code), **ChatGPT**, **Microsoft 365 Copilot** und **Gemini** per Knopfdruck unscharf:

- 👉 Chat-Liste in der Seitenleiste, inkl. Angepinnt
- 👉 Projekte, Designs, Artefakte, eigene GPTs und Gems
- 👉 Claude Code: Sitzungsliste
- 👉 Startseiten-Vorschläge wie „Neueste Artefakte“
- 👉 Suchergebnisse
- 👉 Verlauf-Seiten („Chats“, Projekt-Übersichten)
- 👉 Tab-Titel im Browser (zeigt nur noch „Claude“, „ChatGPT“, „Microsoft 365 Copilot“ bzw. „Gemini“)

Demo-Chats bleiben lesbar: Alles, was im Titel mit **DEMO** beginnt.

---

## Installation (einmalig, ca. 3 Minuten)

### Chrome

1. Dieses Repository herunterladen: auf GitHub **Code → Download ZIP**, entpacken. Den Ordner `chat-blur` an einen festen Platz kopieren (z. B. `Dokumente/Chat-Blur`) und dort lassen.
2. In Chrome in die Adresszeile eingeben: `chrome://extensions`
3. Oben rechts **Entwicklermodus** einschalten
4. **Entpackte Erweiterung laden** klicken
5. Den Ordner `chat-blur` auswählen (den Ordner, in dem `manifest.json` liegt)
6. Puzzle-Symbol oben rechts → bei **Chat-Blur** die Pinnadel klicken. Dann ist der Knopf immer sichtbar.

### Edge

1. Wie oben herunterladen und entpacken
2. In Edge eingeben: `edge://extensions`
3. Links unten **Entwicklermodus** einschalten
4. **Entpackt laden** klicken
5. Den Ordner `chat-blur` auswählen
6. Puzzle-Symbol → **Chat-Blur** → „In Symbolleiste anzeigen“

### Update auf eine neue Version

1. Neue Version herunterladen und den alten Ordner ersetzen
2. In `chrome://extensions` bzw. `edge://extensions` bei Chat-Blur auf den **Neu laden**-Pfeil klicken
3. Fertig. Offene Tabs übernehmen die neue Version automatisch (ab Version 1.1).

---

## Nutzung

- ✅ **Einschalten / Ausschalten:** Klick aufs Chat-Blur-Symbol oder `Alt+Shift+B`
- ✅ **Kontrolle:** Rotes Abzeichen **AN** am Symbol = Schutz aktiv
- ✅ **Einzelnen Eintrag ansehen:** Maus drüber. Achtung: Das sehen deine Zuschauer auch.
- ✅ **Demo-Chat vorbereiten:** Chat umbenennen in z. B. „DEMO Angebotsmail“. Bleibt auch bei aktivem Schutz lesbar.
- ✅ **Einstellungen:** Rechtsklick aufs Symbol → **Optionen**
  - Demo-Marker-Wort ändern
  - Stärke der Unschärfe (2-16 px, Standard 8 px)
  - Tab-Titel-Schutz an/aus
  - Tastenkürzel ändern

Der Zustand bleibt gespeichert, auch nach Neustart des Browsers. Er gilt für alle Tabs gleichzeitig.

### Ablauf vor einem Termin

1. `Alt+Shift+B` drücken → Abzeichen **AN** prüfen
2. Bildschirm teilen
3. Nach dem Termin: `Alt+Shift+B` → Abzeichen weg

---

## Datenschutz

- ✅ Die Extension sendet **keine Daten** ins Internet
- ✅ Gespeichert werden nur An/Aus und deine Einstellungen, lokal im Browser
- ✅ Berechtigungen: „Speicher“ (Einstellungen), „Skripte“ (nach einem Update offene Tabs sofort schützen) plus Zugriff auf claude.ai, chatgpt.com, Microsoft 365 Copilot und gemini.google.com
- ✅ Kein Zugriff auf andere Websites, keine Tab-Liste, kein Verlauf
- ✅ Der gesamte Code liegt offen in diesem Ordner

---

## Grenzen – bitte kennen

- ➡️ **Nur im Browser.** Desktop-Apps (Claude-App, ChatGPT-App, Copilot in Teams/Outlook) werden nicht erfasst.
- ➡️ **Maus drüber deckt auf** – auch für alle, die zusehen.
- ➡️ **Adresszeile und Browser-Verlauf** zeigen beim Tippen alte Chat-Titel als Vorschlag. Das kann eine Extension nicht verhindern. Tipp: Vor dem Teilen nicht in die Adresszeile tippen, oder ein eigenes Browser-Profil für Präsentationen nutzen.
- ➡️ **Der geöffnete Chat selbst** wird nicht unscharf (Überschrift und Inhalt). Öffne beim Teilen nur Demo-Chats.
- ➡️ **Die Tools ändern ihre Seiten regelmäßig.** Taucht plötzlich etwas Lesbares auf: Screenshot machen (vorher selbst schwärzen) und Claude bitten, die Datei unter `src/sites/` anzupassen.
- ➡️ **Microsoft 365 Copilot und Gemini:** Die Regeln sind bewusst breit und noch nicht vollständig mit echten Accounts geprüft. Lieber zu viel unscharf als zu wenig.
- ➡️ **Innerhalb eines geöffneten Chats** können Verweise auf andere Chats oder Artefakte ebenfalls unscharf werden. Das ist gewollt.

---

## Technik (für später)

| Datei | Zweck |
|---|---|
| `manifest.json` | Name, Rechte, Websites, Tastenkürzel |
| `src/background.js` | An/Aus, Abzeichen, Tastenkürzel |
| `src/content.js` | Läuft auf den Websites: Schalter, Demo-Erkennung, Tab-Titel |
| `src/blur.css` | Allgemeine ID-Regel und Demo-Ausnahme |
| `src/sites/*.css` | Zusätzliche Regeln pro Tool (hier anpassen, wenn ein Tool sein Layout ändert) |
| `options/` | Einstellungsseite |
| `test/` | Automatischer Test mit Nachbau-Seiten |

Allgemeine ID-Regel: Jeder Link auf derselben Website, dessen Adresse eine ID enthält (z. B. `/chat/9f1c…`, `/code/session_01…`), gilt als Einzel-Element und wird unscharf. Menüpunkte wie `/projects` haben keine ID und bleiben lesbar. Damit sind auch neue Element-Typen automatisch abgedeckt.

Sicher beim Laden: Die Seite startet unscharf, bis feststeht, dass der Schutz aus ist. So blitzt nichts auf.

Test ausführen (braucht Node.js und Playwright):

```bash
node chat-blur/test/run-tests.js
```

## Versionen

- **1.1.0** (November 2026): Gemini neu. Allgemeine ID-Regel für Designs, Artefakte, Claude-Code-Sitzungen und Copilot-Projekte. Offene Tabs übernehmen Updates ohne Neuladen.
- **1.0.0** (November 2026): Erste Version für Claude, ChatGPT, Microsoft 365 Copilot
