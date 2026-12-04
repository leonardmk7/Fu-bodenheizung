# Übergabe an lokale Session: REST-API anbinden

Stand: 29.11.2026. Gesamtkontext zum Projekt: `docs/KONTEXT_heizschleifen.md` (zuerst lesen).
Sprache: Deutsch, Schweizer Rechtschreibung (kein ß).

## Ziel

Den Prototyp (React + Vite, Repo-Wurzel) an die bereitgestellte REST-API zur Flächenberechnung anbinden.
Ohne echte Anbindung ist die Abgabe unvollständig. Fachregel (12 m² pro Schleife, Summe, aufrunden,
Knappzone ±0.6 m²) bleibt unverändert, die Entscheidung läuft immer auf dem exakten API-Wert.

## Was über die API bekannt ist

- Image: `container-registry.gugel.dev/group12/math-formulas:v1.2` (auf dem Mac bereits gepullt, Login erfolgt)
- Exponierte Ports: `8080/tcp`, `8082/tcp`, `8443/tcp`
- Entrypoint: keiner, Cmd: `/usr/local/s2i/run` → vermutlich Red-Hat-Java-Image (Quarkus oder Spring Boot)
- Image ist `linux/amd64`, Mac ist arm64 → läuft emuliert, Start kann 30–60 s dauern
- Container läuft bereits: `docker run -d --name mathapi -p 8080:8080 …`
- Erste Abfrage direkt nach dem Start (`/openapi.json`, `/v3/api-docs`, `/swagger.json`, `/api-docs`, `/docs`, `/`)
  lieferte nur leere Antworten – wahrscheinlich war der Dienst noch nicht bereit.

## Nächste Schritte

1. `docker logs mathapi` prüfen (Framework, Bereitschaft, evtl. Fehler).
2. API-Beschreibung suchen: `/q/openapi`, `/q/swagger-ui/`, `/q/health` (Quarkus), `/v3/api-docs`,
   `/swagger-ui/index.html`, `/actuator` (Spring). Falls nichts: Port 8082 ebenfalls mappen und testen.
3. Endpunkt für Rechteckfläche finden (evtl. auch Summen-Endpunkt) und mit den Beispielwerten aus dem
   Fallsteckbrief testen (4.5×3.0 + 4.0×1.25 = 18.5 m² usw.).
4. In `src/api.js` nur anpassen:
   - `liveBerechnen` → echter Request (ggf. ein Aufruf pro Teilfläche, Summe dann ebenfalls über die API, falls vorhanden;
     sonst Summe der API-Werte im Client – in der Doku begründen)
   - `mapAntwort` → Antwort in `{ teilflaechen: [m²…], gesamt: m² }` umwandeln
   - Standard-URL im Testmodus auf die echte API setzen; Timeout 10 s und Fehlerarten beibehalten.
5. CORS prüfen. Falls die API kein CORS erlaubt: Proxy in `vite.config.js` (`server.proxy`, z. B. `/api` → `http://localhost:8080`)
   und im Code relative URL verwenden.
6. `npm test`, dann `npm run dev` und im Browser durchspielen: Normalfall, Grenzwert 12.0, 11.4/12.6, ungültige Eingabe,
   API-Fehler (Container stoppen → verständliche Meldung, Eingaben bleiben), Rundung (11.988, 12.04).
7. Committen und auf `main` pushen. In `README.md` Startbefehl der API dokumentieren.

## Danach festhalten (für die Doku, Kapitel 5 und 9)

- Tatsächliche Endpunkte, Request/Response-Beispiele, Fehlercodes der API
- Wie mit Gleitkomma-Rauschen umgegangen wird (`bereinigen()` rundet auf 1e-6)
- KI-Vermerk für Schritt 3: was Claude bei der Anbindung gemacht hat und wie es geprüft wurde
