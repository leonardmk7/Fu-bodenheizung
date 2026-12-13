# Heizschleifen-Schätzer (Prototyp, Fall 4 Fussbodenheizung)

React-Prototyp: Teilflächen erfassen → Fläche über die REST-API berechnen → Anzahl Heizschleifen
(1 Schleife ≤ 12 m², Summe der Teilflächen, aufgerundet; Knappzone ±0.6 m²) → Ergebnis als PDF (herunterladen, drucken, per E-Mail).

## Starten (Schritt für Schritt)

**Voraussetzungen:** Docker Desktop ist installiert und **gestartet** (sonst ist die API nicht erreichbar),
Node.js ab Version 18 ist installiert. Alle Befehle im Projektordner ausführen.

**1. Image der API laden** (einmalig). Das Image ist zu gross für die Abgabe (ca. 200 MB) und liegt
deshalb auf OneDrive:

**Download (OneDrive-Ordner):** <https://1drv.ms/f/c/23f47f65402034de/IgDK1N79dZWCRbeSGzDeVmH3AU6cciBUjlx8AEJg5v39U9k?e=9Q4M8u>

`mathapi.tar.gz` aus dem Ordner herunterladen, im Projektordner den Ordner `docker-image` anlegen, die Datei
hineinlegen und laden:

```
docker load -i docker-image/mathapi.tar.gz
```

Alternativ mit Zugang zur Kurs-Registry: `docker login container-registry.gugel.dev`, dann direkt
Schritt 2 – Docker lädt das Image selbst.

**2. API starten:**

```
docker compose up -d
```

**3. Warten, bis die API bereit ist** – so oft wiederholen, bis `"status": "UP"` erscheint
(auf Apple Silicon läuft das Image emuliert, das dauert 30–60 s):

```
curl localhost:8888/q/health
```

**4. Prototyp installieren und testen:**

```
npm install
npm test
```

Alle Zeilen müssen mit `OK` beginnen, auch die unter «Live gegen http://localhost:8888». Was getestet
wird und wie man die Pflichtfälle von Hand prüft, steht unten unter «API testen».

**5. Prototyp starten:**

```
npm run dev
```

Dann im Browser `http://localhost:5173` öffnen. Die Seite muss über `npm run dev` laufen: Die API sendet
keine CORS-Header, der Dev-Server leitet die Aufrufe über `/mathapi` an sie weiter. Ein Doppelklick auf
eine HTML-Datei reicht nicht.

**6. Beenden:** `Ctrl+C` im Terminal von `npm run dev`, dann `docker compose down`.

**Probleme:**
- `Conflict. The container name "/mathapi" is already in use`: Ein alter Container läuft noch →
  `docker rm -f mathapi`, dann Schritt 2 wiederholen.
- `curl` liefert nichts: Docker Desktop läuft nicht, oder die API startet noch (Schritt 3 wiederholen).
- `npm test` meldet «Live-Prüfung übersprungen»: Die API ist noch nicht bereit (Schritt 3).
- Andere API-Adresse: `MATHAPI_URL=http://host:port npm run dev` (gilt auch für `npm test`).

## REST-API

- `POST /v1/rectangle/area`, Body `{"a": 4.5, "b": 3.0}` (Länge, Breite in m) → `{"area": 13.5}` (m²)
- Basic-Auth `restUser` / `changeit` (so in der API beschrieben)
- Fachliche Fehler kommen mit HTTP 200 zurück:
  `{"messageOutputList":[{"message":"RectangleInput.a.isNegativeOrZero","messageType":"ERROR"}]}`
  (weitere: `…isNull` als `MANDATORY`). Kaputtes JSON oder Text statt Zahl → HTTP 500.
- Kein Summen-Endpunkt: Der Prototyp ruft die API pro Teilfläche auf (parallel) und summiert die
  exakten API-Werte im Client. Die Entscheidung läuft auf dieser ungerundeten Summe.
- Die API liefert Gleitkomma-Rauschen (3.33 × 3.6 → `11.988000000000001`); `bereinigen()` in
  `src/regel.js` rundet vor der Entscheidung auf 1e-6.
- Kein CORS: Der Browser darf die API nicht direkt aufrufen. `vite.config.js` leitet `/mathapi/…`
  an `http://localhost:8888` weiter.
- Die App berechnet keine Fläche selbst (keine Demo-API). Im Ergebnis zeigt «✓ Berechnet über REST-API»
  Anzahl Aufrufe, Dauer, Zeitpunkt und die unveränderten API-Antworten.

## API testen

Getestet werden alle Pflichtfälle aus den Vorgaben: Normalfall, exakter Grenzwert, knapp darunter/darüber,
ungültige Eingabe, API-Fehler und Rundung. Voraussetzung: Die API läuft (siehe «Starten»), und
`curl localhost:8888/q/health` meldet `"status": "UP"`.

### 1. Automatisch

```
npm test           # Fachregel + Antwort-Mapping + alle Rechenfälle und ungültigen Eingaben live gegen die API
npm run test:api   # nur die API-Tests (src/api.test.js)
```

Jede Zeile beginnt mit `OK` oder `FEHLER`; Exit-Code 0 heisst: alles bestanden. Live geprüft werden
alle Zeilen der Tabelle in Abschnitt 2, auch die drei ungültigen Eingaben (negativ, fehlend, kein JSON). Steht am Ende
«Live-Prüfung übersprungen», lief die API nicht – dann sind nur die Offline-Tests gelaufen.

### 2. Direkt gegen die API (ohne App)

Ein Aufruf pro Teilfläche, die Summe bildet der Client:

```
curl -s -u restUser:changeit -H 'Content-Type: application/json' \
  -d '{"a":4.5,"b":3.0}' localhost:8888/v1/rectangle/area
```

| Pflichtfall | Aufrufe (a × b) | Erwartete Antworten | Summe → Ergebnis |
| --- | --- | --- | --- |
| Normalfall | 4.5 × 3.0, 4.0 × 1.25 | `13.5`, `5.0` | 18.5 m² → 2, nicht knapp |
| Exakter Grenzwert | 4.0 × 2.5, 2.0 × 1.0 | `10.0`, `2.0` | 12.0 m² → 1, knapp |
| Knapp darüber | 4.0 × 2.5, 2.0 × 1.15 | `10.0`, `2.3` | 12.3 m² → 2, knapp |
| Knapp darunter | 4.0 × 2.5, 2.0 × 0.8 | `10.0`, `1.6` | 11.6 m² → 1, knapp |
| Rundung | 3.33 × 3.6 | `11.988000000000001` | angezeigt 11.99, entschieden auf 11.988 → 1, knapp |
| Rundung | 4.3 × 2.8 | `12.04` | 12.04 m² → 2, knapp |
| Ungültig: negativ | `{"a":4.0,"b":-1.25}` | HTTP 200, `messageOutputList` mit `RectangleInput.b.isNegativeOrZero` (ERROR) | keine Zahl |
| Ungültig: fehlt | `{"b":4.0}` | HTTP 200, `messageOutputList` mit `RectangleInput.a.isNull` (MANDATORY) | keine Zahl |
| Ungültig: kein JSON | `{kaputt` | HTTP 500 | keine Zahl |

Anzahl = Summe ÷ 12, aufgerundet. Knapp heisst: höchstens 0.6 m² von einem Vielfachen von 12 m² entfernt
(Grenzen inklusive).

### 3. In der App

`npm run dev`, unten auf der Seite «Testmodus» öffnen, Testfall anklicken, dann «Weiter: Räume anordnen →»
und «Heizschleifen berechnen →».

| Testfall | Erwartet |
| --- | --- |
| Normalfall (18.5 m²) | «2 Heizschleifen», Gesamtfläche 18.50 m², kein Knapp-Hinweis |
| Exakter Grenzwert (12.0 m²) | «1 Heizschleife», Knapp-Hinweis «genau auf der Grenze von 12 m²» |
| Knapp darüber (12.3 m²) | «2 Heizschleifen», Knapp-Hinweis «0.30 m² über der Grenze» |
| Knapp darunter (11.6 m²) | «1 Heizschleife», Knapp-Hinweis «0.40 m² unter der Grenze» |
| Rundung (11.988 m²) | «1 Heizschleife», «11.99 m² (genau 11.988 m²)», knapp |
| Rundung (12.04 m²) | «2 Heizschleifen», Knapp-Hinweis «0.04 m² über der Grenze» |
| Ungültige Eingabe | Bleibt in Schritt 1, Breite −1.25 am Feld markiert, keine Berechnung |
| API nicht erreichbar | Vor dem Berechnen `docker stop mathapi` → «Der Berechnungsdienst ist nicht erreichbar.» mit «Erneut versuchen», Eingaben bleiben. `docker start mathapi`, dann «Erneut versuchen» → Ergebnis |
| API antwortet nicht | Vor dem Berechnen `docker pause mathapi` → nach 10 s «… hat nicht rechtzeitig geantwortet.» Danach `docker unpause mathapi` |

## Dateien

- `src/regel.js`: Fachregel, Knappzone, Rundung, Eingabeprüfung (ohne UI, testbar)
- `src/api.js`: Anbindung der REST-API, Timeout 10 s, Fehlerarten, Nachweis der API-Werte
- `src/api.test.js`: Antwort-Mapping, Pflichtfälle und ungültige Eingaben gegen die laufende API
- `docker-compose.yml`: startet die Rechen-API (`group12/math-formulas:v1.2`) auf Port 8888
- `src/App.jsx`: Oberfläche (3 Schritte, Testmodus mit allen Pflichtfällen)
- `Abgabe Dokumentation/`: Dokumentation als PDF
