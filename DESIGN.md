# DESIGN.md — Training App (Editorial Dual-Accent · Atmospheric Depth)

Präzises, modernes Sport-Design — tiefengestaffelte Graphit-Ebenen (`#0B0B0D` Canvas), großzügige Editorial-Blöcke (`20px` Radius, `18px` Padding), offene Top Stage und kontrastreiche Schwarz↔Weiß-Inversion.

## Dual-Accent-System (`data-accent="orange" | "neon"`)
Es ist immer genau **eine** Akzentfarbe aktiv (umschaltbar unter *Profil & Einstellungen → Erscheinungsbild → Akzentfarbe*, gespeichert in `prefs.uiConfig.accentTheme`):
- **Strava Orange (Standard):**
  - Dark Mode: `--acc: #FC4C02`, `--acc-btn: #FC4C02`, `--acc-ink: #FFFFFF`, `--acc-bg: rgba(252,76,2,0.14)`, `--acc-brd: rgba(252,76,2,0.36)`.
  - Light Mode: `--acc: #D93D00`, `--acc-btn: #D93D00`, `--acc-ink: #FFFFFF`, `--acc-bg: rgba(217,61,0,0.10)`, `--acc-brd: rgba(217,61,0,0.30)`.
- **Neon-Grün:**
  - Dark Mode: `--acc: #C8F53B`, `--acc-btn: #C8F53B`, `--acc-ink: #0A0A0C`, `--acc-bg: rgba(200,245,59,0.13)`, `--acc-brd: rgba(200,245,59,0.38)`.
  - Light Mode: `--acc: #5F8A00` (hoher Kontrast für Text/Icons), `--acc-btn: #C8F53B`, `--acc-ink: #0A0A0C`, `--acc-bg: rgba(154,210,16,0.16)`, `--acc-brd: rgba(95,138,0,0.34)`.
- **Kontrastregel:** Auf gefüllten Akzentflächen (`--acc-btn` / `--grad-cta`) steht ausschließlich `var(--acc-ink)` — niemals hartcodiertes `#FFFFFF` auf Neon-Grün.

## Open Top Stage & Atmosphärische Hintergrundbeleuchtung
- `#app::before` projiziert einen subtilen radialen Lichtkegel (`--stage-glow-1` / `--stage-glow-2`), der nahtlos in `--s-0` (`#0B0B0D` Dark / `#F2F2F4` Light) ausläuft.
- `.top-stage` ist bewusst **rahmenlos und transparent** (ohne Kartenbox): Halbkreis-Gauge (Readiness / Wochenziel) links, Studio-3D-Athlet rechts und offener 7-Tage-Streifen (`.open-week-strip`) darunter.
- **Layered Open Top Stage (`.stage-layered`):** Kinetische SVG-Linien (`.stage-kinetic-ribbon`), radial maskierte Hintergrund-Athletenfigur (`.stage-bg-figure` / `.stage-bg-rim` / `.stage-bg-img`) und vorgezogener Gauge-Overlay (`.stage-arc-overlay`) mit dezentem translucentem Halo hinter dem Score (`.stage-arc-readout`). Im Light Mode wird die Figur dezent entsättigt (`grayscale`, `opacity: 0.22`) eingeblendet.

## Makro-Semantik-Tokens (`Nutrition.jsx`)
Zentrale Tokens pro Modus/Akzent steuern Donut-Segmente (`.nut-donut-seg`), Icon-Badges (`.nut-macro-ico`), Werte und Fortschrittsbalken (`.nut-macro-bar`):
- **Dark + Orange (`:root`):** `--macro-prot: #FC4C02`, `--macro-carb: #F2F3EE`, `--macro-fat: #9898A2`
- **Dark + Neon (`[data-accent="neon"]`):** `--macro-prot: #C8F53B`, `--macro-carb: #FF7A3D`, `--macro-fat: #A78BFA`
- **Light + Orange (`[data-theme="light"]`):** `--macro-prot: #D93D00`, `--macro-carb: #1A1A1F`, `--macro-fat: #63636B`
- **Light + Neon (`[data-theme="light"][data-accent="neon"]`):** `--macro-prot: #5F8A00`, `--macro-carb: #D93D00`, `--macro-fat: #6D28D9`

## Ernährung, Training & Kalender-Ebenen
- **Ernährung (`.nut-ring-layout`, Erfassen):** 148px-Makro-Donut neben gestapelten Makrozeilen; Slot-Auswahl (`.nut-slot-bar`), schlanke Suche (`.nut-search-bar`), zweistufige Erfassungs-Karten (`.nut-cap-card` mit `.featured`-Top-Sheen sowie kompakte `.nut-cap-mini`).
- **Krafttraining (`.train-hero-card`, `.train-timeline`):** Tages-Pills (`.train-day-pills`), Obsidian-Hero-Bühne (`.train-hero-media`, `#0B0B0D` in beiden Themes) mit Scrim, Glass-Controls (`.train-glass-btn`), 3-Spalten-Metrikstreifen mit RPE-Punkten und vertikale Übungs-Timeline mit 48×48-Thumbnails (`.ex-thumb`) und Status-Pills (`.ex-status-pill`).
- **Mein Kalender (`.cal-modern`):** Kompakte Filterleiste (`.cal-filter-bar`) mit Monatsstep und Aktivitätsfiltern, 7-Spalten-Kachelraster (`.cal-tile-grid` mit `.cal-dot-str` / `.cal-dot-run` / `.cal-dot-hab`) und Tages-Agenda (`.cal-agenda-card`). Eingebettet in `.cal-embed` ohne doppelten Kartenrahmen.

## Schwarz ↔ Weiß-Inversion (`.card-invert`) & Offene Blöcke (`.block-transparent`)
- **Dark Mode `.card-invert`:** Helle Elfenbein-Fläche (`#F2F3EE`), tiefe Schrift (`#0B0B0D` / `#4A4A50`), dunkle Fortschrittsbalken und schwarzer `.circle-arrow-btn` (`40×40`).
- **Light Mode `.card-invert`:** Tiefes Obsidian (`#111114`), helle Schrift (`#F5F5F7` / `#B4B4BC`), Akzent-Fortschrittsbalken und weißer `.circle-arrow-btn`.
- `.block-transparent` hält sekundäre Bereiche luftig ohne Rahmen/Schatten.

## 3D-Figuren-Blendregeln
- Studio-3D-Renderings (dunkles Graphit auf tiefschwarzem Grund) nutzen im Dark Mode `mix-blend-mode: lighten` kombiniert mit radialem/linearem CSS-Mask-Fade, sodass keine harten Bildkanten sichtbar sind.
- Im Light Mode erhalten `.stage-figure-wrap` und `.ex-demo-stage` eine bewusste Obsidian-Vignette (`#0C0C0E`–`#1E1F22`), um Lichtkanten und Tiefenwirkung kontrastreich einzurahmen.

## Typografie, Icons & Stil
- Keine Emojis in UI-Komponenten — ausschließlich schlanke SVG-Icons aus `Icons.jsx`.
- Systemschrift (`SF Pro`), tabellarische Zahlen (`tabular-nums`).
- Radien: `--r-card: 20px`, `--r-2: 12px`, `--r-1: 8px`, taktiles Press-Feedback, Hover-Lift ausschließlich unter `@media (hover: hover) and (pointer: fine)`.
- Flache 5-Tab-Navigationsleiste auf einer Ebene ohne schwebende Kugel.
