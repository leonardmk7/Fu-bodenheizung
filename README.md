# Heizschleifen-Schätzer (Prototyp, Fall 4 Fussbodenheizung)

React-Prototyp: Teilflächen erfassen → Fläche über die REST-API berechnen → Anzahl Heizschleifen
(1 Schleife ≤ 12 m², Summe der Teilflächen, aufgerundet; Knappzone ±0.6 m²) → Offertanfrage.

## Starten

```
npm install
npm run dev      # Entwicklungsserver
npm test         # prüft die Pflichtfälle gegen die Fachregel
npm run build    # erzeugt dist/index.html (eine Datei)
```

## Echte REST-API anbinden

Alles API-Spezifische liegt in `src/api.js`:

1. In `liveBerechnen` Endpoint, Methode und Request-Body an die API-Doku anpassen.
2. In `mapAntwort` die Antwortfelder auf `{ teilflaechen: [m²…], gesamt: m² }` abbilden.
3. Im Prototyp unten auf «Testmodus» klicken, «Echte REST-API» wählen und die URL eintragen.

Die API muss CORS für die Prototyp-Adresse erlauben, sonst blockiert der Browser die Anfrage.

## Dateien

- `src/regel.js`: Fachregel, Knappzone, Rundung, Eingabeprüfung (ohne UI, testbar)
- `src/api.js`: Demo-API und echte API, Timeout 10 s, Fehlerarten
- `src/App.jsx`: Oberfläche (3 Schritte, Testmodus mit allen Pflichtfällen)

## Pflichtfälle im Testmodus

Normalfall 18.5 m² · Exakter Grenzwert 12.0 m² · Knapp darüber 12.3 m² · Knapp darunter 11.6 m² ·
Rundung 11.988 / 12.04 m² · Ungültige Eingabe · API-Fehler (Schalter «API-Fehler simulieren»)
