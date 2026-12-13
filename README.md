# Heizschleifen-Schätzer (Prototyp, Fall 4 Fussbodenheizung)

React-Prototyp: Teilflächen erfassen → Fläche über die REST-API berechnen → Anzahl Heizschleifen
(1 Schleife ≤ 12 m², Summe der Teilflächen, aufgerundet; Knappzone ±0.6 m²) → Ergebnis als PDF (herunterladen, drucken, per E-Mail).

## Starten

```
# 1. Rechen-API (bereitgestellt, Quarkus) starten – hört im Container auf Port 8888
docker run -d --name mathapi -p 8888:8888 container-registry.gugel.dev/group12/math-formulas:v1.2
curl localhost:8888/q/health        # wartet, bis "status": "UP" (auf Apple Silicon emuliert, ca. 30–60 s)

# 2. Prototyp
npm install
npm run dev      # Entwicklungsserver, nutzt die echte API über den Proxy /mathapi
npm test         # Fachregel-Pflichtfälle + API-Mapping + (falls API läuft) Pflichtfälle live gegen die API
npm run build    # erzeugt dist/index.html (eine Datei; braucht für die Berechnung einen Proxy auf die API)
```

Andere API-Adresse: `MATHAPI_URL=http://host:port npm run dev` (gilt auch für `npm run test:api`).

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
npm test           # Fachregel + Antwort-Mapping + alle Rechenfälle live gegen die API
npm run test:api   # nur die API-Tests (src/api.test.js)
```

Jede Zeile beginnt mit `OK` oder `FEHLER`; Exit-Code 0 heisst: alles bestanden. Steht am Ende
«Live-Prüfung übersprungen», lief die API nicht – dann sind nur die Offline-Tests gelaufen.

### 2. Direkt gegen die API (ohne App)

Ein Aufruf pro Teilfläche, die Summe bildet der Client:

```
curl -s -u restUser:changeit -H 'Content-Type: application/json' \
  -d '{"a":4.5,"b":3.0}' localhost:8888/v1/rectangle/area
```

| Pflichtfall | Aufrufe (a × b) | Erwartete Antworten | Summe → Ergebnis |
| --- | --- | --- | --- |
| Normalfall | 4.5 × 3.0, 4.0 × 1.25 | `13.5`, `5` | 18.5 m² → 2, nicht knapp |
| Exakter Grenzwert | 4.0 × 2.5, 2.0 × 1.0 | `10`, `2` | 12.0 m² → 1, knapp |
| Knapp darüber | 4.0 × 2.5, 2.0 × 1.15 | `10`, `2.3` | 12.3 m² → 2, knapp |
| Knapp darunter | 4.0 × 2.5, 2.0 × 0.8 | `10`, `1.6` | 11.6 m² → 1, knapp |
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
- `src/api.test.js`: Antwort-Mapping und Pflichtfälle gegen die laufende API
- `src/App.jsx`: Oberfläche (3 Schritte, Testmodus mit allen Pflichtfällen)

