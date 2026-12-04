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

## Dateien

- `src/regel.js`: Fachregel, Knappzone, Rundung, Eingabeprüfung (ohne UI, testbar)
- `src/api.js`: Anbindung der REST-API, Timeout 10 s, Fehlerarten, Nachweis der API-Werte
- `src/api.test.js`: Antwort-Mapping und Pflichtfälle gegen die laufende API
- `src/App.jsx`: Oberfläche (3 Schritte, Testmodus mit allen Pflichtfällen)

## Pflichtfälle im Testmodus

Normalfall 18.5 m² · Exakter Grenzwert 12.0 m² · Knapp darüber 12.3 m² · Knapp darunter 11.6 m² ·
Rundung 11.988 / 12.04 m² · Ungültige Eingabe · API-Fehler (`docker stop mathapi`)
