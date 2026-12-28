# Kelly-Wissensbasis & Hermes-Hosting

Dieses Verzeichnis enthält die kuratierte Markdown-Wissensbasis für Kelly.
Alle Dateien außer dieser `README.md` werden für die lokale Antwortlogik und den Hermes-Systemkontext automatisch geladen. Die Datei `00-persona.md` wird immer als Basis-Persona vorangestellt.

## Dateikonvention
- Nur `.md`-Dateien mit Dateinamen nach dem Muster `name.md` (Buchstaben, Ziffern, `_`, `-`), maximal 32 KB UTF-8.
- Die erste `# Überschrift` wird als Anzeigename in der App verwendet.
- Nummerierte Präfixe (`00-`, `01-`, ...) sorgen für eine klare Reihenfolge.

## Hosting auf Hermes mit eigener Domain
1. Persistentes Verzeichnis auf dem Server anlegen (z. B. `/data/kelly-context`) und die Standarddateien dort ablegen oder über die App bearbeiten.
2. Umgebungsvariablen setzen:
   - `DATA_DIR=/data` — SQLite-Datenbank und Chatverlauf (`kelly_messages`)
   - `KELLY_CONTEXT_DIR=/data/kelly-context` — persistente Wissensbasis außerhalb des Images
   - `HERMES_URL=https://dein-hermes-endpunkt.example` — Basis-URL für `/v1/chat/completions`
   - `HERMES_API_KEY=...` — Server-Token für Hermes (niemals im Client ausliefern)
   - `HERMES_MODEL=kelly-mac` — gewünschtes Modell auf dem Hermes-Server
   - `APP_DOMAIN=https://training.deine-domain.de` — eigene App-Domain (erlaubt automatisch als CORS-Origin und sichtbar in `/api/health`)
   - `CORS_ORIGIN=` — optional kommagetrennte Liste weiterer erlaubter Origins
3. Reverse Proxy (z. B. Caddy, Traefik oder Nginx) mit TLS vor Port `8080` schalten und `APP_DOMAIN` darauf zeigen lassen.

## Verhalten ohne Hermes
Wenn `HERMES_URL` oder `HERMES_API_KEY` nicht gesetzt sind oder Hermes nicht erreichbar ist, antwortet Kelly automatisch lokal anhand dieser Wissensdateien und deiner aktuellen Trainingsdaten.
