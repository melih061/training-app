# Training App

Trainings-, Ernährungs- und Fortschritts-Tracker als Full-Stack-App (Backend + Frontend), portiert aus `MELIH-v18.html`. Mehrere Profile ohne Login (Melih & Sylav vorinstalliert), Daten liegen zentral im Backend statt im Browser-localStorage.

## Stack

- **Backend:** Node.js + Express + SQLite (`node:sqlite`, kein natives Modul nötig — Node ≥ 22.5 erforderlich)
- **Frontend:** React + Vite

## Setup

```bash
cd training-app
npm install
npm run dev
```

Startet Backend (`http://localhost:3001`) und Frontend (`http://localhost:5173`) parallel. Die SQLite-Datenbank wird beim ersten Start automatisch unter `server/data/training.db` angelegt und mit den Standardplänen für „Melih“ und „Sylav“ befüllt.

Für Produktion:

```bash
npm run build   # baut das Frontend nach client/dist
npm run start   # startet nur den Server, der client/dist mitausliefert
```

## Auf dem Handy nutzen

```bash
npm run build     # einmalig nach jeder Änderung
npm run start     # Server liefert API + gebaute App aus
```

Der Server bindet auf allen Interfaces und gibt beim Start die Adresse aus, die
im WLAN funktioniert (z. B. `http://192.168.2.72:3001`). Diese Adresse am Handy
im Browser öffnen — **Mac und Handy müssen im selben WLAN sein.**

**Zum Homescreen hinzufügen:** iOS Safari → Teilen → „Zum Home-Bildschirm";
Android Chrome → Menü → „App installieren". Danach startet sie ohne Browser-
Leiste im Vollbild, mit eigenem Icon.

### Offline

Ein Service Worker cacht die App-Hülle, sie startet also auch ohne Empfang.
Sätze, Gewichte, Habits und abgeschlossene Workouts, die ohne Verbindung
eingetragen werden, landen in einer Warteschlange im Browser-Speicher
(`localStorage`) und werden automatisch übertragen, sobald wieder Netz da ist —
auch nach einem Neustart der App. Oben im Header steht dann, wie viele Einträge
noch offen sind. Jeder Eintrag trägt sein eigenes Datum, ein spät übertragener
Satz landet also am richtigen Tag.

Nicht in die Warteschlange gehen Rückgängig-Aktionen und Plan-Änderungen: bei
denen ist die Reihenfolge entscheidend, ein verzögertes Abspielen könnte den
falschen Eintrag treffen. Die brauchen Verbindung.

## Anmeldung

Jedes Profil hat ein **eigenes** Passwort; angemeldet wird sich mit dem Namen
(Groß-/Kleinschreibung egal). Nach der Anmeldung ist nur das eigene Profil
sichtbar — ein Wechsel zwischen Profilen ohne erneute Anmeldung gibt es nicht.

Beim allerersten Aufruf einer noch ungeschützten Installation erscheint eine
Einrichtungsseite, auf der für jedes vorhandene Profil ein Passwort vergeben
wird. Danach ist dieser Weg dauerhaft geschlossen — er funktioniert nur,
solange noch kein einziges Passwort existiert.

Passwort vergessen? Auf dem Server `node server/scripts/reset-passwords.mjs`
ausführen; das löscht nur die Passwörter und Sitzungen, keine Trainingsdaten,
und öffnet die Einrichtung erneut.

Technisch: Passwörter werden mit scrypt und einem Zufalls-Salt gehasht, die
Sitzung liegt in einem `httpOnly`-Cookie (für Skripte im Browser unlesbar) und
in der Datenbank, sodass ein Neustart niemanden abmeldet. Nach 10 Fehlversuchen
pro IP ist 15 Minuten Pause. Jede Route unter `/api/users/:id` prüft zusätzlich,
ob das Profil der Sitzung gehört.

## Deployment (Fly.io)

Erst `app` in `fly.toml` auf einen freien Namen ändern, dann:

```bash
fly auth login                                    # im Terminal selbst ausführen
fly launch --no-deploy --copy-config
fly volumes create training_data --size 1 --region fra
fly deploy
```

Das **Volume ist zwingend** — ohne es liegt die Datenbank im Image und ist nach
jedem Deploy leer. `DATA_DIR=/data` zeigt darauf.

Nach dem ersten Deploy die URL öffnen und **sofort** die Passwörter vergeben:
solange keins gesetzt ist, kann jede Person mit der URL die Einrichtung
abschließen und die Profile übernehmen. Also Deploy und Einrichtung direkt
hintereinander, und die URL vorher nicht teilen.

Bestehende Daten vom Mac mitnehmen: in der App unter *Fortschritt → Daten →
Export* sichern und nach dem Deploy dort importieren.

> SQLite verträgt genau einen Schreiber — die App darf nie auf mehrere
> Maschinen skaliert werden. `fly.toml` ist entsprechend konfiguriert.

## Tests

```bash
npm run start   # Server muss laufen
npm run test    # API-Regressionstests gegen http://localhost:3001
```

```bash
npm run start                                     # Server muss laufen
TEST_LOGIN_NAME=Melih TEST_LOGIN_PASSWORD=… npm test
```

Vier Suites (214 Prüfungen):

- `server/test/analytics.test.mjs` — Unit-Tests der Mathematik (e1RM, Regression, ACWR,
  Rekorderkennung, Muskelzuordnung). Braucht keinen Server: `npm run test:unit -w server`
- `server/test/auth.test.mjs` — Anmeldung, Sitzungen, Rate-Limit und vor allem die
  **Profil-Isolation**: dass eine gültige Sitzung nicht an fremde Daten kommt
- `server/test/api.test.mjs` — Happy Paths und Validierung der Schreib-Endpunkte
- `server/test/analytics-api.test.mjs` — legt 12 Wochen bewusst geformter Trainingshistorie an
  (steigende, stagnierende, fallende und Eigengewichtsübungen) und prüft, ob die Auswertung
  sie korrekt zurückliest

Die API-Suites melden sich mit den Zugangsdaten aus der Umgebung an, legen ein eigenes
Wegwerf-Profil an und löschen es am Ende wieder. Bestehende Profile bleiben unberührt.
Ohne gesetzte Zugangsdaten überspringen sie sich mit einem Hinweis statt fehlzuschlagen.

## Features

- Home: Tagesplan-Hero, Streak, Daily-Readiness-Habits, Wochen-Ringe, editierbarer Wochenplan, Zitat
- Workout: Tagesauswahl, Satz-Logger mit Stepper, Rest-Timer, Verlauf mit Sparkline & PRs, Plan-Editor (Übungen hinzufügen/bearbeiten/verschieben/löschen/zurücksetzen)
- Fortschritt: dreigeteilte Auswertung — **Kraft** (Kraft-Index, e1RM-Verlauf & Trend je Übung, Steigerungs-Ranking, Plateau-Warnungen), **Analyse** (Volumen je Muskelgruppe, Wiederholungsbereiche, Trainingslast, Konsistenz, Relativkraft), **Verlauf** (Rekord-Timeline, jedes einzelne Workout satzgenau) plus Gewichtsverlauf und Backup-Export/-Import (erkennt auch alte v18-`localStorage`-Backups)
- Stats *(neu)*: Wochen-Volumen & Sätze als Balkendiagramm, Konsistenz-Kennzahl, Kalender-Ansicht mit Tagesdetails
- Ernährung: Makro-Ring pro Profil, rotierende Rezeptvorschläge, Proteinquellen-Referenz
- Analyse: Wissenschaftlicher Hintergrund zu Volumen, Recovery und Trainingsprinzipien

## Profile

Beim Start ist kein Login nötig — oben rechts im Header lässt sich per Profil-Pill zwischen bestehenden Profilen wechseln oder ein neues anlegen (startet mit dem Melih-Standardplan als Vorlage, danach frei editierbar).

Ein Tipp auf den Namen im Header (oder „Profil bearbeiten" im Profil-Menü) öffnet den Profil-Editor: Name, Untertitel, Akzentfarbe, Start-/Zielgewicht und Tages-Makros. Der Editor rechnet die Makros gegen das Kalorienziel und meldet Abweichungen. Profile lassen sich dort auch löschen — das letzte bleibt bestehen.

## Datenstruktur

`server/db.js` definiert das SQLite-Schema (users, plans, plan_defaults, week_schedule, set_logs, exercise_notes, weights, habits, workout_sessions). `server/seed-data.js` enthält die aus den HTML-Prototypen übernommenen Trainingspläne.

## Auswertung (Fortschritt)

Jeder geloggte Satz landet dauerhaft in `set_logs`. Sämtliche Kennzahlen werden bei jedem
Abruf daraus **neu berechnet** (`server/analytics.js`, Endpunkte `/analytics` und `/workouts`) —
nichts wird als Momentaufnahme abgelegt. Dadurch gelten Formeländerungen rückwirkend auch für
alte Trainings, und `workout_sessions` (existiert nur, wenn „Workout beenden" getippt wurde)
verfälscht die Statistik nicht.

Berechnet werden:

| Kennzahl | Verfahren |
|---|---|
| Geschätztes 1RM (e1RM) | Epley `w × (1 + r/30)`, Einzelwiederholung = gemessenes Maximum. Über 15 Wdh gilt die Schätzung als unzuverlässig — dann zählt das höchste bewegte Gewicht |
| Eigengewichtsübungen | kein 1RM möglich, Fortschritt = beste Wiederholungszahl |
| Trend | lineare Regression des e1RM über die Zeit, Ausgabe in kg/Woche mit Bestimmtheitsmaß R² |
| Kraft-Index | jede Übung auf ihren eigenen Startwert normiert (= 100) und gemittelt: 112 = im Schnitt 12 % stärker als am Anfang |
| Plateau | kein neuer Bestwert seit ≥ 6 Wochen bei nicht steigendem Trend |
| Rekorde | chronologisch jeder überbotene Bestwert, nicht nur der aktuelle |
| Volumen je Muskelgruppe | Ø Sätze/Woche gegen die 10–20-Spanne; Zuordnung über `server/muscles.js` (Stichwortlogik, im Plan-Editor je Übung überschreibbar) |
| Trainingslast | Acute:Chronic Workload Ratio — Volumen der letzten 7 Tage gegen den 28-Tage-Wochenschnitt |
| Wiederholungsbereiche | Verteilung der Sätze auf 1–5 / 6–12 / 13+ |

`server/validate.js` normalisiert jede schreibende Anfrage. Das Backend akzeptiert nur Pläne mit eindeutigen IDs, Wochenpläne mit genau einem Eintrag je Wochentag (0–6) und Sätze für Übungen, die im Plan existieren; abgeleitete Werte wie `day.sets` und `day.mins` berechnet der Server selbst.
