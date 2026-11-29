# Kontext: Heizschleifen-Schätzer (Gruppe D, SWE) – Übergabe an Claude Code

Stand: 29.11.2026. Dieses Dokument fasst alles zusammen, was bisher erarbeitet und entschieden wurde.
Sprache im Projekt: Deutsch, **Schweizer Rechtschreibung (kein ß: «gross», «Fussbodenheizung»)**.

---

## 1. Auftrag (Modul «Advanced Software Engineering», UX/HCD-Teil)

- Prüfungsform: Entwurf + Fachgespräch (50 Min. pro Gruppe; UX/HCD-Teil ca. 11–13 Min.).
  Fragetypen: Begründung, Alternative, Pro/Contra, dazu Nachfrage zum KI-Einsatz.
- Briefing für alle Gruppen: nutzerzentrierte Anwendung für eine räumliche Planungsentscheidung zu Hause.
  **Muss die bereitgestellte REST-API zur Flächen-/Volumenberechnung verwenden.** Ergebnis → Entscheidung → Folgehandlung.
- Ablauf: Situation → Eingaben → REST-API → vorgegebene Entscheidungsregel → Nutzerentscheidung → Folgehandlung.
- **Fachregeln und Zahlenwerte aus dem Fallsteckbrief sind verbindlich und dürfen nicht verändert werden** (nur kritisch diskutieren).
- Pflichtfälle im Prototyp: Normalfall, exakter Grenzwert, knapp darunter/darüber, ungültige Eingabe, API-Fehler, Rundung
  (berechneter ≠ angezeigter Wert). Ausserdem verbindlich: mehrteilige Eingabe + nachvollziehbare Zusammenführung,
  verständliche Kommunikation der Knappzone, passende Folgehandlung. **Entscheidung immer auf dem exakten API-Wert.**
- Fünf HCD-Schritte (HCD = Human-Centered Design): 1. Anforderungen (Persona, Journey, Scenarios, Anforderungen),
  2. UX-Konzept, 3. API/Fehler/Systemverhalten, 4. Interaktiver Prototyp, 5. Evaluieren & iterieren
  (Cognitive Walkthrough eigener + fremder Prototyp, Nielsen-Heuristiken, Usability-Tests mit anderen Gruppen).
- Abgabe (3 Tage vor Fachgespräch): Anforderungsdoku (je 2–3 FA/NFA), Prototyp mit funktionierender API-Anbindung,
  Evaluationsdoku (3–5 Vorher-Nachher-Beispiele), **KI-Vermerk pro Schritt** (wo eingesetzt, übernommen, verworfen, wie geprüft),
  Rollenzuordnung (wer ist für welchen HCD-Schritt federführend). Umfang ca. 11–17 Seiten.
- Abzüge bis 10 Punkte für Unvollständiges/Schlampiges (z. B. KI-Vermerk als Floskel, Platzhaltertexte, fehlende Einheiten,
  Widersprüche zum Fallsteckbrief).

## 2. Fallsteckbrief 4: Fussbodenheizung

- Business Case: Handwerksbetrieb bietet ein Vorab-Schätztool vor der Offertanfrage.
- Persona: **Herr Frei, 58**, renoviert sein Einfamilienhaus, will Fussbodenheizung in **Wohnzimmer und Flur**.
- Nutzerziel: wissen, wie viele Heizschleifen insgesamt nötig sind.
- Eingaben: Länge und Breite jedes Raums bzw. Teilbereichs (Rechtecke; Kreise o. Ä. sind nicht gefordert).
- **Fachregel: 1 Heizschleife deckt höchstens 12 m². Massgeblich ist die SUMME der Teilflächen. Anzahl wird aufgerundet.**
  (Nicht pro Raum rechnen! Die Beispielwerte gehen nur mit der Summe auf.)
- **Knappzone: ±0.6 m² um jedes Vielfache von 12 m²** (11.4–12.6, 23.4–24.6, …), Grenzen inklusive angenommen.
- Folgehandlung: Offertanfrage mit Räumen und Schleifenzahl an den Betrieb.
- Beispielwerte: 4.5×3.0 + 4.0×1.25 = 18.5 m² → 2 · 4.0×2.5 + 2.0×1.0 = 12.0 → 1, knapp · 10.0 + 2.0×1.15 = 12.3 → 2, knapp.
- Eigene Testwerte (als solche markiert): 11.6 m² → 1 knapp · 3.33×3.6 = 11.988 → 1 knapp (Rundung) ·
  4.3×2.8 = 12.04 → 2 knapp (Rundung) · 15×7 = 105 → 9.

Formel: `n = ceil(A / 12)`, knapp wenn `|A − 12k| ≤ 0.6` für ein k ≥ 1 (A = exakter API-Wert).

## 3. Dokumentation «Dokumentation_Gruppe_D_SWE» (Claude-Doc)

Link: https://claude.ai/artifact/4z1fAWjsJuqQwscZxhqaaQ (Dateititel muss noch manuell umbenannt werden).
Gliederung nach der vorgegebenen Seitenverteilung:

1. Business Case, Persona und Nutzerbedürfnisse – **fertig** (Annahmen A1–A6, Bedürfnisse N1–N7)
2. User Journey – **fertig** (7 Phasen, Tabelle)
3. User Scenarios und abgeleitete Anforderungen – **fertig** (S1–S7; FA1–FA3, NFA1–NFA3; Rückverfolgbarkeit)
4. UX-Konzept und Designentscheidungen – *offen*
5. API, Fehlerfälle, Grenzwerte, Knappzonen – *offen*, nur 5.1 «Grenzen der Fachregel und offene Fragen»
6. Cognitive Walkthrough und Nielsen-Evaluation – 6.1 Feedback Design 0.1, 6.2 Feedback Design 0.2; Walkthrough *offen*
7. Usability-Tests – *offen*
8. Vorher-Nachher-Beispiele – *offen* (Design 0.1 → 0.2 → 0.3 liefert Material)
9. Reflexion, KI-Einsatz, Rollenzuordnung – 9.1 KI-Vermerk Schritt 1 (Entwurf, von Gruppe zu ergänzen); Rest *offen*

Nachzuziehen in der Doku: S5 (Fehlermeldung jetzt «mindestens 0.25 m»), FA1 um Bereich 0.25–20 m ergänzen.

Kernanforderungen:
- FA1 Mehrteilige Erfassung + feldgenaue Validierung · FA2 Berechnung via API, ceil(A/12), Aufschlüsselung ·
  FA3 Knappzone kennzeichnen + erklären, in Offertanfrage übernehmen
- NFA1 Verständlichkeit (≥ 4/5 Testpersonen geben Ergebnis + «knapp» korrekt wieder) · NFA2 Fehlertoleranz
  (Meldung ≤ 10 s, Eingaben bleiben) · NFA3 Anzeige 2 Nachkommastellen, Hinweis auf exakten Wert, Lesbarkeit (≥ 16 px, WCAG AA)

## 4. Prototyp (React + Vite)

Veröffentlichte Demo: https://claude.ai/artifact/P7iBu68abjVqn9NXghYkgJ (nur Demo-API; die Seite darf keine fremden Server aufrufen,
Downloads/mailto sind dort blockiert).

```
heizschleifen/
  index.html            Einstieg, Google Font Archivo
  vite.config.js        react + vite-plugin-singlefile (Build = eine HTML-Datei)
  package.json          scripts: dev, build, preview, test
  src/main.jsx          Mount
  src/App.jsx           gesamte UI (Schritte, Komponenten)
  src/regel.js          Fachregel, Knappzone, Rundung, Eingabeprüfung – ohne UI, testbar
  src/regel.test.js     node-Test aller Pflichtfälle + Bereichsgrenzen (npm test)
  src/api.js            Demo-API + echte API (Adapter), Timeout 10 s, Fehlerarten
  src/styles.css        Styles, light/dark über light-dark()
  README.md
```

Befehle: `npm install` · `npm run dev` · `npm test` · `npm run build` (→ `dist/index.html`).

### Ablauf in der App
1. **Räume erfassen:** Erklärung «Was ist eine Heizschleife?» + Pflicht-Häkchen «Ich habe die Erklärung gelesen»
   (ohne Häkchen keine Berechnung). Zeilen mit Raum (Dropdown: Wohnzimmer, Flur, Essbereich, Küche, Bad, Schlafzimmer,
   «Andere Bezeichnung eingeben …» → Textfeld), Länge, Breite (m, Komma oder Punkt). Entfernen mit Rückgängig-Toast.
   Live-Grundriss massstäblich mit 1-m-Raster. Enter startet Berechnung.
2. **Ergebnis:** grosse Zahl, «Bis X m² reichen n Schleifen», Knapp-Box mit «Was heisst das für Sie?»
   (eine Schleife mehr = mehr Rohr/Arbeitszeit/höhere Offerte; weniger als nötig = Boden stellenweise kühl; bewusst ohne Preise),
   Kapazitätsbalken **nur Ausschnitt: Schleife n−1, n, n+1** mit Knappzonen-Schraffur, Grundriss, Aufstellung
   (Raum, Abmessungen, Fläche, Summe, Regel), Rundungshinweis «genau x m²».
3. **Offertanfrage:** zuerst **PDF-Vorschau** (Grundriss, Tabelle, Summe, Schleifen, Knapp-Hinweis) → Wahl
   «PDF per E-Mail senden» oder «PDF herunterladen». **Download ohne Kontaktangaben**; nur E-Mail-Versand verlangt Name + E-Mail
   (Telefon, Nachricht freiwillig). Abschluss: simulierte Meldung («Prototyp: … nichts erstellt oder versendet»).
   **PDF/E-Mail sind absichtlich nur simuliert** (Vorgabe der Gruppe: «nur so tun als ob»).
- Schrittanzeige oben ist sticky. Header ohne Grafik. Fiktiver Betrieb: «Haustechnik Muster AG», offerte@haustechnik-muster.ch.
- **Testmodus** (Link im Footer): Testfälle per Klick (alle Pflichtfälle + «Grosse Fläche 105 m²» + «Ausserhalb 0.25–20 m»),
  Schalter «API-Fehler simulieren», Umschalten Demo-API ↔ echte REST-API mit URL-Feld.
- localStorage speichert Zeilen, Häkchen, API-Konfig **und Kontaktdaten** (offener Punkt, siehe unten).

### Validierung (src/regel.js)
- leer → «Bitte die Länge eingeben.» · keine Zahl → «Bitte eine Zahl in Metern eingeben, z. B. 4.5.»
- **< 0.25 m** → «… muss mindestens 0.25 m betragen.» · **> 20 m** → «… darf höchstens 20 m betragen. Haben Sie vielleicht in
  Zentimetern gemessen?» (Vorgabe der Gruppe, pro Seite, nicht m²)
- `bereinigen()`: API-Wert auf 1e-6 runden, damit Gleitkomma-Rauschen (24.000000000000004) nicht falsch aufrundet → in Schritt 3 begründen.

### API (src/api.js) – WICHTIGSTER OFFENER PUNKT
Die Spezifikation der bereitgestellten REST-API liegt noch nicht vor. Platzhalter: `POST http://localhost:8080/api/flaeche`
mit `{ flaechen: [{ laenge, breite }] }`. Anzupassen sind nur `liveBerechnen` (Request) und `mapAntwort`
(Antwort → `{ teilflaechen: [m²…], gesamt: m² }`). API muss CORS erlauben. Ohne echte Anbindung ist die Abgabe unvollständig.

## 5. Iterationen / Feedback (Material für Kapitel 6 und 8)

**Design 0.1 → 0.2** (Feedback der Gruppe):
- Bug: Bezeichnung nicht änderbar (nicht reproduzierbar; vermutete Ursache datalist-Filter) → Vorschläge statt datalist
- «Masse» → «Abmessungen» · Heizschleife am Anfang erklären + Bestätigung · Header-Grafik entfernt
- Schrittanzeige sticky (Gruppe ordnete es Heuristik 7 zu; Claude-Einschätzung: passt eher zu Heuristik 1)
- Folgen bei knappem Ergebnis in Nutzersprache (Heuristik 2) · Räume als Grundriss visualisieren (Heuristik 5)

**Design 0.2 → 0.3** (Feedback der Gruppe):
- Mindestmass 0.25 m, Höchstmass 20 m · Raumbezeichnung per Dropdown oder Freitext statt Buttons
- Kapazitätsbalken nur Ausschnitt um das Ergebnis · Offertanfrage als PDF (Download + E-Mail, simuliert)
- Danach: Räume/Grundriss ins PDF, PDF-Inhalt zuerst zeigen, Kontaktangaben erst danach; Download ohne Kontaktangaben

KI-Hinweis, den die Gruppe bei Feedback-Abschnitten verwendet: «Dieses Feedback haben wir selbst erarbeitet. Claude (KI) hat es
nur sprachlich überarbeitet, inhaltlich wurde nichts ergänzt oder verändert.»

## 6. Offene Punkte / Empfehlungen

1. **Echte REST-API anbinden** (Doku der API besorgen → `src/api.js`).
2. Kontaktdaten nicht mehr in localStorage speichern (Datenschutz, geteilte Computer) – empfohlen, noch nicht entschieden.
3. Doku: S5 und FA1 an 0.25–20 m anpassen; Kapitel 4, 5, 7, 8, 9 füllen; KI-Vermerke Schritte 2–5; Rollenzuordnung.
4. Screenshots von Design 0.1/0.2/0.3 für Vorher-Nachher sichern.
5. Begründbare verworfene Alternativen fürs Fachgespräch: Kreisflächen (nicht im Steckbrief), Einzelrechnung pro Raum
   (widerspricht Fachregel), mailto mit Anhang (technisch nicht möglich, RFC 6068 kennt keine Anhänge), echter Versand
   (bräuchte Server), Web Share API mit Dateien (möglich in Chrome/Edge/Safari, nicht Firefox; HTTPS nötig).

## 7. Arbeitsweise mit der Gruppe

- Antworten auf Deutsch, kurz und direkt; eigene Position vertreten, nur bei echten Argumenten ändern.
- Fachregel nie stillschweigend ändern; Widersprüche zum Fallsteckbrief offen ansprechen.
- Erfundene Werte/Namen klar als solche kennzeichnen; keine erfundenen Preise.
- Nach Änderungen: `npm test` und Ablauf im Browser prüfen.
