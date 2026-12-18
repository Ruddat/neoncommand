# 🌍 GEOPOLITIK — Neon Command

> *Ein strategisches Echtzeit-Strategiespiel über Diplomatie, Krieg und nukleare Abschreckung.*

Geopolitik ist ein im Browser spielbares Echtzeit-Strategiespiel mit Retro-Neon-Ästhetik. Wähle eine Nation, baue deine Wirtschaft auf, schließe Bündnisse, führe Spionagemissionen durch — und entscheide, ob du die Welt durch Diplomatie rettest oder in den Nuklearwinter stürzt.

![Vite](https://img.shields.io/badge/Vite-5.x-646CFF?logo=vite&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES_Modules-F7DF1E?logo=javascript&logoColor=black)
![Canvas](https://img.shields.io/badge/HTML5_Canvas-2D-E34F26?logo=html5&logoColor=white)

---

## 🎮 So spielst du

### Installation & Start

```bash
# Repository klonen
git clone https://github.com/Ruddat/neoncommand.git
cd neoncommand

# Abhängigkeiten installieren
npm install

# Entwicklungsserver starten
npm run dev
# → http://localhost:3000

# Produktions-Build erstellen
npm run build
# → Ausgabe in dist/
```

### Für die Web-Spielhalle (Finsterkaff) packen

```bash
npm run pack:spielhalle
# → neoncommand-spielhalle.zip (nur Geopolitik, mit cover.png)
```

Installieren im Projekt `unterwelt-backend`:

```bash
php artisan spielhalle:install neon-command C:\laragon\www\neoncommand\neoncommand-spielhalle.zip --title="Neon Command" --activate
```

Eingebettet meldet das Spiel per `postMessage` den Start (Nation gewählt) und am Ende die Punkte (Sieg, Untergang oder Neustart mitten im Spiel), siehe `src/geo/arcade.js`.
**Punkte:** 1.000 je Runde · 2.000 je Verbündetem · +10.000 Sieg · −3.000 je eigenem Atomschlag.

Das Spiel läuft unter Vite, Laragon (`neoncommand.test`) und als gebauter Ordner: Bild und Musik werden über `asset()` in `src/geo/helpers.js` gefunden.

### Voraussetzungen

- Moderner Browser (Chrome, Firefox, Edge, Safari)
- Web Audio API Unterstützung (für Sound & Musik)
- Canvas 2D Unterstützung
- MP3-Audiodateien im Ordner `public/audio/`

---

## ⌨️ Steuerung

### Tastaturbefehle

| Taste | Aktion |
|-------|--------|
| `1` | **Fabrik** bauen (60$) — generiert Einkommen |
| `2` | **Militärbasis** bauen (80$) — steigert Militärstärke |
| `3` | **Forschungslab** bauen (70$) — steigert Technologie |
| `4` | **Abwehrsystem** bauen (100$) — erhöht Verteidigung |
| `5` | **Raketensilo** bauen (150$) — ermöglicht Angriffe |
| `6` | **Spionage-HQ** bauen (120$) — ermöglicht Spionage |
| `D` | **Diplomatie-Modus** (20$ pro Aktion) — Beziehungen verbessern |
| `K` | **Angriffs-Modus** — konventionelle Raketen auf feindliche Nation abschießen |
| `N` | **Atomschlag** — Ziel wählen, dann im Dialog mit `Enter` bestätigen oder mit `Esc` abbrechen |
| `X` | **Spionage-Modus** — Spionagemission gegen eine Nation starten |
| `U` | **Upgrade-Modus** — Gebäude auf Level 3 verbessern |
| `M` | **Musik** an/aus schalten |
| `F` | **Vollbild** an/aus (auch per Button oben in der Mitte, auch in der Spielhalle) |
| `P` / `Esc` | **Pause** an/aus (Klick setzt fort; `Esc` bricht zuerst einen offenen Modus ab; pausiert automatisch beim Tab-Wechsel) |
| `Esc` / Klick | **Kamerafahrt überspringen** (Atomschlag, Sieg, Untergang) |
| `R` | **Neustart** — Zurück zur Nationenauswahl (im laufenden Spiel 2× drücken; auf dem Endbildschirm reicht ein Klick) |
| `1` `2` `3` | Antwort in einem **Entscheidungsdialog** (Ereignis oder Forschung) |
| `T` | **Tutorial** erneut anzeigen |

**Touch / Handy:** Alles geht per Tippen. Neben dem Vollbild-Knopf gibt es Knöpfe für Pause, Musik, Tutorial und Neustart (zweimal tippen). Im Hochformat werden HUD und Panels kompakter, am besten spielt es sich quer.

### Maussteuerung

- **Linksklick** auf der Karte: Ausgewähltes Gebäude platzieren (im Baumanus)
- **Linksklick** auf Nation: Im D/K/X-Modus mit der Nation interagieren
- **Startbildschirm**: Nation durch Klick auswählen

### Bauleiste

Am unteren Bildschirmrand gibt es zusätzlich klickbare Buttons für alle Gebäude und Aktionen (D, K, N, X, U).

---

## 🏗️ Gebäude

Alle Gebäude können auf **maximal Level 3** aufgerüstet werden.

**Steigende Kosten:** Jedes weitere Gebäude derselben Art kostet **35 % mehr** (`Grundpreis × (1 + 0,35 × Anzahl)`). Upgrade-Kosten: `aktueller Baupreis × Level × 1,2`. Die Bauleiste zeigt immer den aktuellen Preis.

| Gebäude | Symbol | Farbe | Kosten | Effekt |
|---------|--------|-------|--------|--------|
| **Fabrik** | `$` | Gold | 60$ | +6$/s Einkommen pro Level |
| **Militärbasis** | `M` | Rot | 80$ | +0.5 Mil/s Wachstum und +8 Militär-Obergrenze pro Level, +3 Mil beim Bau |
| **Forschungslab** | `T` | Blau | 70$ | +2 Tech/s pro Level |
| **Abwehrsystem** | `D` | Grün | 100$ | +5 Verteidigung pro Level, +5 beim Bau |
| **Raketensilo** | `R` | Lila | 150$ | +15 Offensivkraft pro Level, +15 beim Bau |
| **Spionage-HQ** | `S` | Pink | 120$ | +1 Spion pro Level, aktiviert X-Modus |

**Bauregeln:**
- Gebäude müssen innerhalb von **180px** des eigenen Nationszentrums platziert werden
- Mindestabstand **25px** zwischen Gebäuden
- Geister-Vorschau am Mauszeiger (grün = gültig, rot = ungültig)

---

## 🌐 Nationen

| Nation | Flagge | Persönlichkeit | Stärken | Start-Alliierte |
|--------|--------|---------------|---------|-----------------|
| **USA** | 🇺🇸 | Aggressiv | Militär, High-Tech (Mil 9, Eco 8, Tech 9) | EU, Ukraine |
| **Europa** | 🇪🇺 | Diplomatisch | Wirtschaft, Diplomatie (Mil 6, Eco 9, Tech 8) | USA, Ukraine |
| **Russland** | 🇷🇺 | Aggressiv | Atomwaffen, rohe Gewalt (Mil 8, Eco 4, Tech 5) | China |
| **China** | 🇨🇳 | Expansiv | Produktion, Cyber-Krieg (Mil 7, Eco 8, Tech 7) | Russland |
| **Ukraine** | 🇺🇦 | Defensiv | Widerstand, Verteidigung (Mil 5, Eco 3, Tech 5) | EU, USA |

Jede Nation hat unterschiedliche Startwerte für Militär, Wirtschaft und Technologie, sowie eine einzigartige KI-Persönlichkeit, die ihre Bau- und Verhaltensstrategie bestimmt.

---

## ⚔️ Kampfsystem

Alle Stellschrauben für Militär und Schaden stehen in `src/geo/balance.js` (`BAL`).

### Militär und KI
- Militär wächst nur bis zu einer **Obergrenze**: `20 + 8 × Militärbasis-Level` (gilt für Spieler und KI)
- Die KI baut höchstens **18 Gebäude**, danach rüstet sie nur noch auf

### Angriffe der KI auf den Spieler

- Ausgelöst wenn Feindseligkeit > 60 (Wahrscheinlichkeit = Feindseligkeit/200) oder > 80 (30% Chance)
- Angriffsstärke = `KI-Militär × (1 + Runde×0.015) + Zufall(5,15)`
- Animierter Raketenstart mit bis zu 8 Raketen
- **Abwehrkraft:** `Verteidigung × 3 + eigenes Militär × 0.6` — Abwehrsysteme und Militärbasen schützen beide
- **Schadensberechnung:** Schaden = max(0, Stärke − Abwehrkraft)
  - Schaden > 0: Geldverlust = `min(Schaden × 6, 80 + 8 Sekunden Einkommen)`, Militärverlust = `min(Schaden × 0.3, 40 % des Militärs)`
  - Schaden > 20: Zufälliges Gebäude wird zerstört
  - Schaden > 30: Bildschirm-Riss-Effekt
- **Atomschlag:** Nur bei Feindseligkeit ≥ 85 setzt die KI Atomwaffen ein (Pilzwolken, +1 Nuklearzähler pro Angriff)
  - Schaden = 0: Angriff abgewehrt, Feindseligkeit -5

### Konventioneller Angriff (K-Taste)

- Mindestens 1 Raketensilo erforderlich (Offensivkraft > 0)
- **5 Sekunden Abklingzeit** zwischen Angriffen
- Startet `min(6, Offensivkraft/15 + 1)` Raketen
- +15 Feindseligkeit beim Ziel beim Start, +20 beim Einschlag
- Zerstört ein zufälliges KI-Gebäude bei Treffer
- **Kettenreaktion:** Ziele-Alliierte werden wütend (+10), eigene Alliierte profitieren (-5)
- Zählt **nicht** zum Nuklearzähler

### Atomschlag (N-Taste)

1. `N` drücken (oder ☢-Button in der Bauleiste): Ziele werden orange markiert
2. Feindliche Nation anklicken
3. **Bestätigungsdialog** — das Spiel pausiert, bis du entscheidest:
   - Zeigt alle Folgen, warnt, wenn der Schlag den **Nuklearwinter** auslöst oder ein **Verbündeter das Bündnis brechen** würde
   - `Enter` / **ABFEUERN** feuert, `Esc` / **Abbrechen** bricht ab

Wirkung:
- Zerstört bis zu **3 Gebäude** des Ziels und **halbiert** dessen Militär
- Ziel: +55 Feindseligkeit · **alle anderen Nationen +12** (auch Verbündete)
- Erhöht den Nuklearzähler um **1**
- **30 Sekunden Abklingzeit**, Silo erforderlich, Verbündete können nicht angegriffen werden

### Automatischer Gegenangriff

Wenn der Spieler Offensivkraft > 0 hat und Schaden nimmt, wird automatisch ein Gegenangriff mit Stärke = Offensivkraft × 0.8 gestartet.

### KI gegen KI

- 15% + Runde×1% Wahrscheinlichkeit pro Zug
- Nur zwischen nicht-alliierten KI-Nationen
- Kann KI-Gebäude zerstören

---

## 🤝 Diplomatie & Beziehungen

### Feindseligkeits-System

Jede Nation hat einen Feindseligkeitswert (0–100) gegenüber dem Spieler:

| Wert | Status | Farbe |
|------|--------|-------|
| 0–8 | Freundlich / Alliiert | Grün |
| 8–30 | Neutral | Gelb |
| 30–60 | Spannung | Orange |
| 60+ | Feindselig | Rot |

**Feindseligkeit verändert sich durch:**
- **Grundwert je Charakter:** Nicht-Verbündete pendeln sich bei einem Grundwert ein – aggressiv 58, expansiv 50, defensiv 40, diplomatisch 32 (nach oben +0,6/s, nach unten −0,2/s). Sie steigt also nicht mehr endlos.
- Verbündete: +0,1/s, Bündnis-Pflege −2,5/s
- Diplomatie (D): −18 bei Nicht-Verbündeten, −8 bei Verbündeten, jeweils schwächer bei wiederholter Diplomatie mit demselben Land
- **Diplomatie-Ermüdung erholt sich:** alle 2 Runden ein Schritt zurück. Misstrauen (+2 × Anzahl) gibt es nur, wenn du dasselbe Land innerhalb von 20 s erneut bearbeitest.
- Angriffe: +15 pro Angriff
- Spionage: Je nach Missionsergebnis (siehe unten)
- Nuklearwinter: Grundwerte +15, Verbündete +0,5/s

Alle Werte stehen in `src/geo/balance.js`, die Logik in `src/geo/diplomacy.js`.

### Bündnisse

- Wenn Feindseligkeit unter **8** sinkt, wird die Nation automatisch ein **Alliiert**
- Wenn Alliierten-Feindseligkeit über **75** steigt, brechen sie das Bündnis (mit Sirene und EMP-Blitz)
- Alliierte gewähren **Handelsbonusse** und **Passiveinkommen**
- **Handelsrouten** werden als animierte grüne gepunktete Linien mit fließenden Punkten dargestellt

---

## 🕵️ Spionage-System

Das Spionage-System wird durch den Bau von Spionage-HQs freigeschaltet (Taste `6`). Mit der Taste `X` wird der Spionage-Modus aktiviert. Klicke auf eine Nation, um eine Mission zu starten.

**8 Sekunden Abklingzeit** zwischen Missionen. Spionpower = Anzahl der Spionage-HQs (inklusive Level).

| Wahrscheinlichkeit | Ergebnis | Effekt |
|-------------------|----------|--------|
| 0–35% | **Sabotage** | Zerstört zufälliges KI-Gebäude; +10 Feindseligkeit; KI verliert Stats |
| 35–60% | **Intel sammeln** | Zeigt KI-Stats (Mil, Def, Off, Geld, Tech, Gebäude); -(6 + 2×Spionpower) Feindseligkeit, max. -16 |
| 60–80% | **Geld stehlen** | Erhalte 30 + Spionpower×20 + Zufall(0,40)$; -5 Feindseligkeit |
| 80–100% | **Erwischt!** | +15 Feindseligkeit; "SPION ERWISCHT!" Banner; Sirenen-Sound |

---

## ☢️ Nuklearwinter

Wenn **3 Atomschläge** weltweit ausgeführt wurden (eigene Atomschläge per `N` oder KI-Atomangriffe bei Feindseligkeit ≥ 85), bricht der Nuklearwinter aus. Dies ist **irreversibel** und dauert bis zum Spielende an.

### Auswirkungen

- Einkommen wird um **30% reduziert** (Multiplikator 0.7)
- Alle Feindseligkeiten steigen um **+1/s**
- DEFCON ist permanent auf **1** (ATOMKRIEG) eingefroren
- Visuell: Schneesturm (250 Partikel), blauer Nebel, Frost-Vignette
- Musik wechselt zu "Fallout Protocol"

### Sieg trotz Nuklearwinter

Es ist möglich, bei aktivem Nuklearwinter zu gewinnen — aber der Siegesbildschirm erinnert dich: *"Aber zu welchem Preise... Nuklearwinter!"*

---

## 🚨 DEFCON-System

Das DEFCON-System spiegelt die globale Bedrohungslage wider und beeinflusst Musik, Wetter und visuelle Effekte:

| DEFCON | Status | Bedingung | Wetter | Musik |
|--------|--------|-----------|--------|-------|
| **5** | FRIEDEN | Max. Feindseligkeit ≤ 35 | Warme Partikel (15) | Defcon Ice Room |
| **4** | WACHSAM | Max. Feindseligkeit > 35 | Leichte Partikel (20) | Defcon Ice Room |
| **3** | ERHÖHT | Max. Feindseligkeit > 60 | Leichter Regen (40) | Red Alert at Dawn |
| **2** | KRITISCH | Max. Feindseligkeit > 80 | Starker Regen (120) | Fallout Protocol |
| **1** | ATOMKRIEG | Aktiver Angriff oder >1 Bedrohungen | Starker Regen (120) | Fallout Protocol |

Bei DEFCON 1–2 erscheint ein pulsierender roter Overlay und die DEFCON-Anzeige leuchtet rot.

---

## 📢 Ereignisse

Jede Runde (12 Sekunden) können zufällige Ereignisse eintreten:

| Wahrscheinlichkeit | Ereignis | Effekt |
|-------------------|----------|--------|
| 6% | **Spionageskandal** | Feindseligkeit +15 (Nicht-Alliierte) oder +8 (Alliierte) |
| 6% | **Friedensangebot** | Zufälliger Feind bietet Frieden: -25 Feindseligkeit |
| 6% | **Grenzstreitigkeit** | Zufällige Nation: +15 Feindseligkeit |
| 6% | **Kulturaustausch** | Zufällige Nation: -10 Feindseligkeit |
| 3% | **Bündniszweifel** | Alliierter mit hoher Feindseligkeit: +5, Warnung |
| 5% | **Handelsabkommen** | Alliierter: Bonus = 30 + Tech$ |
| 4% | **Wettrüsten** | Zufällige KI-Nation: +5 Militär |
| 5% | **Ultimatum** (Entscheidung) | Zahlen (−12) · Ablehnen (+20) · Drohen, braucht Silo (50 %: −15, sonst +25) |
| 10% ab Runde 3 | **Hilfsgesuch** oder **Waffengeschäft** (Entscheidung) | Hilfe schicken: Geld gegen −20/−22 Feindseligkeit · Waffen verkaufen: Geld, Käufer −8, Rivale +14 |

Bei Entscheidungen hält das Spiel an, bis du mit `1`/`2`/`3` oder per Klick wählst.

### Forschung

Labore bringen Tech. Bei **Tech 150, 600 und 1.800** wählst du je eine von zwei Entwicklungen (die andere verfällt):

| Stufe | Wahl A | Wahl B |
|-------|--------|--------|
| 1 (150) | 🛡 Raketenschild: Abwehrkraft +30 % | 🏭 Industrie 4.0: Fabriken +25 % |
| 2 (600) | 🕵 Schläferzellen: Spione 5 s, Intel stärker | 🤝 Diplomatisches Korps: Diplomatie +40 %, Abklingzeit 6 s |
| 3 (1.800) | 🎯 Präzisionswaffen: Raketen laden in 3 s, Atomschlag +2 Gebäude | 🏦 Weltbank: Handel doppelt, +10 % Einkommen |

Handel mit Verbündeten wächst mit Tech, aber nur bis Tech 300.

Zusätzlich gibt es jede Runde:
- **30% Chance** auf Intel-Bericht (enthüllt KI-Gebäude und Geld)
- KI-Angriffe basierend auf Feindseligkeitsschwellen
- KI-gegen-KI-Konflikte (15% + Runde×1%)

---

## 🎵 Audio & Musik

### Hintergrundmusik (MP3)

Drei Soundtracks, die je nach DEFCON-Level automatisch überblenden:

| Track | Datei | DEFCON | Stimmung |
|-------|-------|--------|----------|
| Frieden | `defcon-ice-room.mp3` | 4–5 | Atmosphärisch, kalt |
| Spannung | `red-alert-at-dawn.mp3` | 3 | Aufbauende Spannung |
| Krieg | `fallout-protocol.mp3` | 1–2 | Voller Schrecken |

- **Ein Player je Track:** Beim Wechsel wird übergeblendet (ca. 1 s aus, 1,5 s ein), und ein Track macht beim Zurückwechseln dort weiter, wo er war
- **Kein Hin-und-her-Springen:** Spannender wird es erst nach 3 s auf dem neuen DEFCON-Level, ruhiger erst nach 12 s (kurze Angriffe wechseln die Musik nicht mehr)
- **Dynamische Lautstärke:** Lauter bei höherem DEFCON-Level
- Musik läuft bei einem Neustart weiter
- Mit `M`-Taste stumm schalten

### Samples

Drei Atom-Sounds kommen als Datei aus `public/audio/sfx/`. Lädt eine Datei nicht, spielt automatisch der Synth-Sound:

| Datei | Wann |
|-------|------|
| `siren.mp3` (5 s) | Atom-Alarm: eigener Atomschlag abgefeuert oder KI setzt Atomwaffen ein |
| `nuke.mp3` (6 s) | Einschlag eines Atomschlags |
| `bassdrop.mp3` (5,5 s) | Einschlag eines Atomschlags: der Drop aus „Massive Bass Drop“ (ab 1:13). Die Musik wird dafür kurz leiser, läuft aber weiter |

### Synthetische Soundeffekte

Alle anderen Soundeffekte werden in Echtzeit mit der Web Audio API erzeugt:

| Effekt | Beschreibung |
|--------|-------------|
| Explosion | Sägezahn 150→30Hz + Rauschburst |
| Atombombe (Ersatz) | Tiefer Sägezahn-Rumble 60→15Hz + Quadr-Crunch + Rausch-Schwanz |
| Sirene | Sinus 400→900→400Hz Sweep |
| Atomrakete scharf | Funkrauschen, 6 schneller werdende Pieptöne, Zwei-Ton-Signal 880→1320Hz (Bestätigungsdialog) |
| Gebäude gebaut | Sinus 300→600Hz aufsteigend |
| EMP | Sinus 2000→80Hz Sweep |
| Spionage | Sinus 800→1200→600Hz Schnellsweep |
| Nuklearwinter | Sägezahn 40→80→30Hz + Sinus 1200→600Hz |
| Sieg | C5-E5-G5-C6 Arpeggio |

---

## 🏆 Sieg & Niederlage

### Sieg – vier Wege, einer reicht

| Weg | Bedingung |
|-----|-----------|
| 🤝 Bündnisse | Runde 30 und mindestens 3 Verbündete (von 4) |
| 💰 Wirtschaftswunder | Einkommen ≥ 350 $/s, ab Runde 15 |
| 🔬 Technologischer Durchbruch | Tech 14.000 |
| ⚔ Militärische Überlegenheit | Ab Runde 15: alle Nicht-Verbündeten haben höchstens 1 Gebäude, 2 Runden am Stück |

Der Fortschritt steht im HUD unter **SIEGWEGE**. Werte in `src/geo/goals.js`.

**Spätestens in Runde 50 ist Schluss:** Dann gibt es eine Wertung ohne Sieg – *Kalter Frieden* (2+ Verbündete), *Überlebt* (allein) oder *Nukleare Dämmerung* (Nuklearwinter).

**Balance per Bot-Simulation geprüft** (alle Nationen, eine Aktion alle 2 s): Bündnis-Spieler gewinnen in Runde 30, Wirtschafts-Spieler in Runde 26–30, passive Spieler per Wirtschaft in Runde 30–38, Kriegs-Spieler militärisch in Runde 27–38.

### Niederlage
Wenn dein Geld unter **-100$** fällt, ist deine Nation gefallen. Game Over.

---

## 🤖 KI-Verhalten

Jede Nation hat eine einzigartige Persönlichkeit, die ihre Strategie bestimmt:

### Aggressiv (USA, Russland)
1. Zuerst 1 Fabrik bauen
2. Bis zu 2 Militärbasen bauen
3. Fabriken und Militär ausbalancieren
4. 1 Raketensilo errichten
5. Auf 4 Militärbasen erweitern
6. 1 Abwehrsystem, 1 Spionage-HQ, 1 Lab bauen

### Diplomatisch (Europa)
1. Bis zu 3 Fabriken bauen
2. Bis zu 2 Labs bauen
3. Bis zu 2 Spionage-HQs bauen
4. Abwehr und Militär ergänzen
5. Auf 5 Fabriken erweitern

### Expansiv (China)
1. Fabriken bauen bis Anzahl > Militär + 2
2. Bis zu 2 Militärbasen bauen
3. Labs passend zum Militär bauen
4. Abwehrsysteme und Silos ergänzen

### Defensiv (Ukraine)
1. Bis zu 2 Fabriken bauen
2. Bis zu 2 Abwehrsysteme bauen
3. 1 Militärbasis, 1 Lab errichten
4. Auf 4 Fabriken und 3 Abwehrsysteme erweitern
5. Zuletzt 1 Raketensilo bauen

---

## 🎨 Visuelle Effekte

- **Pilzwolken:** Animierter Stamm + Kappe mit Gradient, glühende Partikel
- **Schockwellen:** Expandierende farbige Ringe
- **EMP-Blitze:** 3 verzweigte Blitzbolzen + Weißblitz
- **Bildschirm-Riss:** 8 verzweigte Risse vom Zentrum aus (bei schwerem Schaden)
- **CRT-Scanlines:** Subtile horizontale Linien + Vignette (immer aktiv)
- **Bildschirm-Shake:** Proportional zur Explosionsintensität
- **Zeitlupe:** Große Explosionen lösen 0.8s Zeitlupe bei 0.3× Geschwindigkeit aus
- **Rote/Blau-Puls:** Bei DEFCON 1–2 / Nuklearwinter
- **Geister-Vorschau:** Halbtransparentes Gebäude am Mauszeiger
- **Schwebetext:** Schadenszahlen und Statusnachrichten
- **Glitch:** Bild zerreißt kurz bei EMP und Sabotage
- **Krater:** Jeder Atomschlag hinterlässt einen glühenden, rauchenden Krater
- **Rauchsäulen:** Über zerstörten Gebäuden steigt eine Weile Rauch auf
- **Asche:** Im Nuklearwinter rieseln Asche und Glut über die Karte
- **Abfangraketen:** Abwehrsysteme schießen anfliegende Raketen sichtbar in der Luft ab (rein optisch, der Schaden folgt der Kampfformel)
- **Nachrichtenticker:** Unten laufen Schlagzeilen zu Angriffen, Bündnissen, Spionage und der Weltlage

### Kamera und Kinomomente

Die Kamera zoomt und schwenkt nur die Karte; HUD, Log und Bauleiste bleiben stehen. Klicks werden auf die Kamera umgerechnet.

| Moment | Ablauf |
|--------|--------|
| Atomschlag (eigener oder KI) | Kinobalken, Untertitel, Kamera fährt zum Abschuss, folgt der Rakete in Zeitlupe, Farben verblassen kurz vor dem Einschlag, weißer Blitz, harter Zoom, Druckwelle über die ganze Karte lässt die Nationen aufleuchten, orange Tönung, Kamera zieht zurück |
| Normaler Angriff | Kamera fährt kurz mit der Rakete mit (KI-Angriffe nur ab Stärke 40) |
| Sieg | Kamera fliegt über dich und alle Verbündeten, dann der Siegbildschirm |
| Untergang | Zoom auf dein Land, die Gebäude gehen nacheinander aus |
| DEFCON 1 | Kamera „atmet“ langsam, rote Ränder pulsieren |

Code: `src/geo/camera.js` (Kamera, Kino, Sieg- und Untergangsfahrt), `src/geo/fx.js` (Krater, Rauch, Asche, Abfangraketen, Glitch, Kinobalken), `src/geo/news.js` (Ticker).
Zum Testen im Browser: `?debug` an die Adresse hängen, dann gibt es `window.__neon` (Spielstand, Angriffe auslösen).

---

## 📁 Projektstruktur

```
neoncommand/
├── index.html              # Geopolitik Hauptseite
├── old-index.html          # Tower Defense (Zweitprojekt)
├── vite.config.js          # Vite Build-Konfiguration
├── package.json
├── public/
│   ├── audio/              # Musik (defcon-ice-room, red-alert-at-dawn, fallout-protocol)
│   └── img/startscreen.png # Titelbild
└── src/
    ├── style.css
    ├── geo/                # ── Geopolitik ──
    │   ├── game.js         # Hauptspielloop, Spieler-Aktionen, Ereignisse, Eingabe
    │   ├── data.js         # Nationen, Gebäude, Kartenpositionen, Siegbedingung
    │   ├── state.js        # Spielzustand & Nationenauswahl
    │   ├── ai.js           # KI-Verhalten, Baustrategie, KI-Zustand
    │   ├── combat.js       # Angriffe, Atomschläge, Nuklearwinter
    │   ├── effects.js      # Pilzwolken, Schockwellen, EMP, Banner, DEFCON
    │   ├── camera.js       # Kamera (Zoom/Schwenk), Kinomomente, Sieg- und Untergangsfahrt
    │   ├── fx.js           # Krater, Rauchsäulen, Asche, Abfangraketen, Glitch, Kinobalken
    │   ├── news.js         # Nachrichtenticker
    │   ├── diplomacy.js    # Diplomatie, Feindseligkeits-Grundwerte
    │   ├── goals.js        # Siegwege, Spielende Runde 50, HUD-Fortschritt
    │   ├── research.js     # Forschung und Entscheidungsdialog
    │   ├── events.js       # Ereignisse mit Auswahl
    │   ├── tutorial.js     # Tutorial (erste Partie oder Taste T)
    │   ├── balance.js      # Kampf- und Militärwerte
    │   ├── arcade.js       # Anbindung an die Web-Spielhalle
    │   ├── renderer.js     # Canvas: Titel, Auswahl, Weltkarte, Wetter
    │   ├── ui.js           # HUD, Intel-Panel, Bauleiste
    │   ├── audio.js        # Web Audio API + MP3-Musiksystem
    │   └── helpers.js      # Partikel, Log, geplante Ereignisse
    │                       # ── Tower Defense (old-index.html) ──
    ├── main.js             # Einstieg Tower Defense
    ├── core/               # Game-Loop & Renderer
    ├── systems/            # Wellen, Kampf, Bosse, Synergien, Audio …
    ├── ui/                 # HUD
    ├── config/             # Turm-Definitionen
    └── maps/               # Entwicklungs-Roadmap
```

---

## 💡 Tipps für Anfänger

1. **Baue zuerst Fabriken** — Einkommen ist das Wichtigste am Anfang
2. **Diplomatie lohnt sich** — 20$ pro Aktion ist billig verglichen mit Krieg
3. **Halte Alliierte** — Handelsrouten bringen passives Einkommen
4. **Spionage-HQs sind mächtig** — Intel und Sabotage können Krieg vermeiden
5. **Vorsicht mit Atomwaffen** — 3 Nukes = Nuklearwinter, und der ist irreversibel
6. **Beobachte die DEFCON-Anzeige** — Die Musik warnt dich vor eskalierenden Spannungen
7. **Upgrades sind effizient** — Ein Level-3-Gebilde ist stärker als drei Level-1-Gebäude
8. **Die KI baut auch** — Beobachte das Intel-Panel, um die Stärke der Gegner einzuschätzen

---

## 🛠️ Technologie

- **Vite 5** — Build-Tool und Dev-Server
- **ES Modules** — Modulare JavaScript-Architektur
- **Canvas 2D** — Rendering-Engine
- **Web Audio API** — Synthetische Soundeffekte + MP3-Musikwiedergabe
- **Keine Frameworks** — Reines Vanilla JavaScript

---

## 📜 Lizenz

Dieses Projekt ist Teil des [neoncommand](https://github.com/Ruddat/neoncommand) Repositories.
