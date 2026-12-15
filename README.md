# Portemonnaie

Persönliche Web-App fürs iPhone: Bargeld im Portemonnaie nachbilden und Ausgaben notieren.

- `docs/`: die fertige App, ohne Build-Schritt (Ordnername passend für GitHub Pages)
- `tests/`: `node --test tests/*.test.mjs`

Alle Daten liegen nur im Speicher der App auf dem Gerät (`localStorage`). Backups gibt es über das Symbol oben rechts.
Neue Dateien in `docs/` müssen in die Liste `FILES` in `docs/sw.js`, sonst fehlen sie offline.
