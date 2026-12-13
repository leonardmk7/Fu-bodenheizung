# Dokumentation\_Gruppe\_D\_SWE

Dec 13, 2026 · @leo

## 1. Business Case, Persona und Nutzerbedürfnisse

### 1.1 Business Case

| Element | Inhalt (gemäss Fallsteckbrief) |
| --- | --- |
| Business Case | Ein Handwerksbetrieb bietet vor der Offertanfrage ein Schätztool an und erhält so Anfragen mit Maßen. |
| Ausgangslage | Herr Frei will in Wohnzimmer und Flur eine Fussbodenheizung einbauen lassen. |
| Nutzerziel | Wissen, wie viele Heizschleifen insgesamt nötig sind. |
| Eingaben | Länge und Breite jedes Raums bzw. Teilbereichs in m. |
| Fachregel | 1 Heizschleife deckt höchstens 12 m². Anzahl = Summe der Teilflächen ÷ 12 m², aufgerundet; entschieden wird auf dem exakten API-Wert. Beispiel: 18.5 ÷ 12 = 1.54 → 2. |
| Knappzone | ±0.6 m² um jedes Vielfache von 12 m² (11.4–12.6, 23.4–24.6 …), Grenzen inklusive. |
| Folgehandlung | Offertanfrage mit Räumen und Schleifenzahl an den Betrieb. |

### 1.2 Persona und Nutzerbedürfnisse

**Vorgegeben:** Herr Frei, 58, renoviert sein Einfamilienhaus und will vorab wissen, was auf ihn zukommt. **Annahmen** (im Usability-Test zu prüfen):

| Nr. | Annahme | Folge fürs Design |
| --- | --- | --- |
| A1 | Kein Fachmann, kennt «Heizschleife» kaum. | Begriff erklären, Alltagssprache. |
| A2 | Misst mit dem Meterband, Abweichung ± wenige cm. | Meter mit Dezimalen, knappe Ergebnisse erklären. |
| A3 | Wohnzimmer ist evtl. L-förmig. | Raum aus mehreren Teilbereichen. |
| A4 | Wenig Zeit, will rasch Klarheit. | Wenige Schritte, keine Eingaben verlieren. |
| A5 | Will verstehen, nicht nur glauben. | Rechenweg zeigen. |
| A6 | Liest evtl. mit Lesebrille. | Grosse Schrift, guter Kontrast. |
| A7 | Plant evtl. ein weiteres Stockwerk. | Mehrere Stockwerke erfassbar. |

| ID | Bedürfnis | Herkunft |
| --- | --- | --- |
| N1 | Eine eindeutige Zahl Heizschleifen. | Nutzerziel |
| N2 | Nachvollziehen, wie die Zahl entsteht. | A5 |
| N3 | Mehrere Räume und Teilbereiche erfassen und korrigieren. | A3 |
| N4 | Verstehen, wenn das Ergebnis knapp ist, und was das heisst. | Knappzone, A2 |
| N5 | Fehler bemerken, ohne alles neu einzugeben. | A4 |
| N6 | Ergebnis ohne Abschreiben an den Betrieb schicken. | Folgehandlung |
| N7 | Wissen, dass es eine Schätzung ist und keine Offerte. | Business Case |
| N8 | Ein weiteres Stockwerk mitberechnen. | A7 |
| N9 | In wenigen Schritten zum Ergebnis kommen. | A4 |
| N10 | Die Räume massstäblich sehen und Grössen prüfen. | A2, A3 |

## 2. User Journey

| Phase | Was Herr Frei tut | Pain Point | Bedürfnis |
| --- | --- | --- | --- |
| 1. Anlass | Findet das Schätztool auf der Website des Betriebs. | Weiss nicht, welche Angaben nötig sind. | N1, N7, N9 |
| 2. Maße sammeln | Misst Wohnzimmer (L-Form) und Flur. | Unklar, wie ein L-förmiger Raum erfasst wird. | N3, N8 |
| 3. Eingeben | Erfasst die Teilflächen, korrigiert einen Tippfehler. | Ein Zahlendreher fällt in einer Liste nicht auf. | N3, N5, N10 |
| 4. Ergebnis | Sieht Gesamtfläche und Schleifenzahl. | Eine Zahl ohne Herleitung weckt Misstrauen. | N1, N2 |
| 5. Knappes Ergebnis | Erfährt, dass die Fläche nahe an einer Grenze liegt. | «Knapp» ohne Erklärung wirkt wie ein Fehler. | N4, N7 |
| 6. Offertanfrage | Lädt das PDF herunter oder versendet es. | Medienbruch, wenn er abtippen müsste. | N6 |

Bei ungültiger Eingabe oder API-Fehler bleibt Herr Frei in der Eingabe, seine Werte bleiben erhalten.

## 3. User Scenarios und Anforderungen

### 3.1 User Scenarios

| Nr. | Fall | Eingabe | Erwartetes Verhalten |
| --- | --- | --- | --- |
| S1 | Normalfall | 4.5 × 3.0 + 4.0 × 1.25 = 18.5 m² | 2 Heizschleifen, nicht knapp; PDF an den Betrieb. |
| S2 | Genau auf der Grenze | 4.0 × 2.5 + 2.0 × 1.0 = 12.0 m² | 1 Heizschleife, knapp. |
| S3 | Knapp darüber | 4.0 × 2.5 + 2.0 × 1.15 = 12.3 m² | 2 Heizschleifen, knapp (0.3 m² über der Grenze). |
| S4 | Knapp darunter\* | 4.0 × 2.5 + 2.0 × 0.8 = 11.6 m² | 1 Heizschleife, knapp (0.4 m² unter der Grenze). |
| S5 | Ungültige Eingabe | Breite leer, −1.25 oder 450 | Meldung am Feld, bei 450 Frage nach Zentimetern; keine Berechnung, übrige Werte bleiben. |
| S6 | API-Fehler | Dienst nicht erreichbar | Nach ≤ 10 s Meldung mit «Erneut versuchen», keine geratene Zahl. |
| S7a | Rundung\* | 3.33 × 3.6 = 11.988 m² | «11.99 m² (genau 11.988 m²)», 1 Heizschleife, knapp. |
| S7b | Rundung\* | 4.3 × 2.8 = 12.04 m² | 12.04 m², 2 Heizschleifen, knapp. |
| S8 | Zweites Stockwerk\* | EG 18.5 m²; OG 4.0 × 3.5 + 2.5 × 2.0 = 19.0 m² | Jedes Stockwerk einzeln: 2 + 2 = 4 Heizschleifen (Kapitel 5). |

\* Eigener Testwert. S7a und S7b zeigen mit einer Nachkommastelle beide «12.0 m²», entscheiden aber verschieden. Deshalb zwei Nachkommastellen und Entscheid auf dem exakten API-Wert.

### 3.2 Anforderungen

| ID | Anforderung | Abgeleitet aus | Akzeptanzkriterium |
| --- | --- | --- | --- |
| FA1 | Teilflächen (Name, Länge, Breite je 0.25–20 m) in einem oder mehreren Stockwerken erfassen, ändern, löschen; massstäblicher Grundriss. | N3, N5, N8, N10; S1, S5, S8 | L-Wohnzimmer aus 2 Teilen plus Flur erfassbar; −1.25 oder 0.2 → Meldung am Feld, übrige Werte bleiben. |
| FA2 | Gesamtfläche über die REST-API; Anzahl = aufrunden(exakter API-Wert ÷ 12) mit Herleitung. | N1, N2; S1, S7 | 18.5 → 2; 12.0 → 1; 12.3 → 2; 11.988 → 1; 12.04 → 2. Ohne gültige API-Antwort keine Zahl. |
| FA3 | Knappzone kennzeichnen, Abstand zur Grenze und Folgen nennen; alles im PDF. | N4, N6, N7; S2–S4 | 12.0, 12.3, 11.6 → Hinweis; 18.5 → keiner. PDF enthält Räume, Maße, Summe, Schleifenzahl, Hinweis. |
| NFA1 | Ohne Fachwissen verständlich, höchstens drei Schritte bis zum Ergebnis. | N1, N4, N9; A1, A4 | 4 von 5 Testpersonen geben nach S2 und S3 Schleifenzahl und «knapp» richtig wieder. |
| NFA2 | Bei API-Fehler innert 10 s Meldung mit Handlungsoption; Eingaben bleiben. | N5; S6 | API aus: Meldung ≤ 10 s, «Erneut versuchen», Eingaben noch da. |
| NFA3 | Flächen mit 2 Nachkommastellen, bei Abweichung exakter Wert daneben; Text ≥ 16 px, Kontrast WCAG 2.2 AA. | N2, N4; A2, A6; S7 | S7a «11.99 m²» → 1, S7b «12.04 m²» → 2; Kontrastprüfung bestanden. |

**Ableitung am Beispiel FA3:** 12.0 und 12.3 m² ergeben verschiedene Zahlen (S2, S3), der Unterschied liegt in der Messungenauigkeit (A2). Herr Frei braucht deshalb den Hinweis (N4), der Betrieb braucht ihn in der Anfrage (N6). Jedes Bedürfnis N1–N10 ist mindestens einer Anforderung zugeordnet.

## 4. UX-Konzept (Design 0.3)

Stand vor den Usability-Tests; Änderungen danach in Kapitel 8. Befunde F1–F12 siehe 6.3.

### 4.1 Ablauf

Drei Seiten, die Schrittanzeige bleibt beim Scrollen sichtbar (F5): **1. Maße eingeben** (Begriffserklärung, eine Zeile pro Teilfläche, Grundriss) → **2. Ergebnis** (Schleifenzahl, Knapp-Hinweis, Zahlenstrahl, Herleitung) → **3. Offertanfrage** (PDF-Vorschau, dann herunterladen oder mit Name und E-Mail versenden, F12).

### 4.2 Eingabe und Grundriss

- **Begriff zuerst:** Ein Absatz erklärt Heizschleife und 12-m²-Regel, ein Pflicht-Häkchen bestätigt das Lesen (A1, F3).
- **Eine Zeile pro Teilfläche:** Bezeichnung per Dropdown oder Freitext, daneben Länge × Breite (F10).
- **Prüfung am Feld:** 0.25–20 m, Komma oder Punkt; über 20 m fragt die Meldung nach Zentimetern (F8, F9).
- **L-förmige Räume:** Anleitung, den Raum in zwei Rechtecke zu teilen (A3).
- **Fehler verzeihen:** «Rückgängig», Eingaben bleiben im Browser gespeichert (N5).
- **Grundriss:** massstäblich auf 1-m-Raster; ein Zahlendreher fällt sofort auf (N10, F7).

### 4.3 Ergebnis

- **Antwort zuerst:** «2 Heizschleifen» und «Bis 24 m² reichen 2 Schleifen.» (N1)
- **Knapp-Hinweis:** nur in der Knappzone; nennt Abstand zur Grenze und Folgen (mehr Rohr und Arbeitszeit bzw. kühle Stellen), keine Preise (N4, N7, F6).
- **Zahlenstrahl:** Schleife darunter, benötigte, darüber; Knappzonen schraffiert (F11).
- **Herleitung:** Raum, Maße, Fläche, Summe und Regel, zwei Nachkommastellen (N2, NFA3).

### 4.4 Verworfene Alternativen

| Alternative | Warum verworfen |
| --- | --- |
| Alles auf einer Seite | Eingabe, Ergebnis und Anfrage laufen ineinander. |
| Fläche direkt in m² eingeben | Herr Frei misst Seiten, nicht Flächen (A2). |
| Schleifen pro Raum berechnen | Widerspricht der Fachregel: 13.5 + 5.0 m² ergäben 2 + 1 = 3 statt 2. |
| Vorschlags-Buttons für Raumnamen | Ungewohnt, Bezeichnung war nicht änderbar (F1, F10). |
| Preise im Knapp-Hinweis | Keine verlässlichen Preise vorhanden (N7). |

## 5. API, Fehlerfälle, Grenzwerte und Knappzonen

**API:** `math-formulas:v1.2`, `POST /v1/rectangle/area` mit `{"a": Länge, "b": Breite}` in m, Antwort `{"area": Fläche}`. Fachliche Fehler kommen mit HTTP 200 als `messageOutputList`. Die API kennt keine Summe: Der Prototyp ruft sie pro Teilfläche auf und addiert die exakten Werte ohne Zwischenrundung. Ohne API-Antwort keine Zahl.

| Fall | Erkennung | Meldung an Herrn Frei |
| --- | --- | --- |
| Ungültige Eingabe | Feldprüfung vor dem Aufruf | Hinweis am Feld, kein Aufruf |
| Eingabe abgelehnt | `messageOutputList` mit ERROR oder MANDATORY | «… hat die Abmessungen nicht angenommen.» |
| Zeitüberschreitung | keine Antwort nach 10 s | «… hat nicht rechtzeitig geantwortet.» |
| Nicht erreichbar | Netzwerkfehler, HTTP 404 oder 5xx | «… ist nicht erreichbar.» |
| Antwort ungültig | kein JSON, `area` fehlt oder ≤ 0, HTTP 401/403 | «… hat eine unvollständige Antwort geliefert.» |

Jede API-Meldung beginnt mit «Die Berechnung ist im Moment nicht möglich.», sagt, dass die Eingaben bleiben, und bietet «Erneut versuchen» (NFA2, S6).

**Grenzwerte:** Entschieden wird auf dem exakten API-Wert, nachdem Gleitkomma-Rauschen entfernt ist (24.000000000000004 → 24). 11.4 und 12.6 m² gelten als knapp. Angezeigt werden zwei Nachkommastellen, bei Abweichung steht der exakte Wert daneben.

**Grenzen der Regel:** In der Praxis bekommt oft jeder Raum eigene Kreise, die Offerte kann also mehr Schleifen ausweisen. 0.3 m² können eine ganze Schleife ausmachen; die Knappzone erklärt das, ändert es aber nicht. Stockwerke (eigene Erweiterung) werden einzeln gerechnet, weil ein Heizkreis nicht über Geschosse führt; alle Pflichtfälle zeigen wir mit einem Stockwerk.

**Prüfung:** `npm test` prüft die Regel mit allen Werten aus Kapitel 3 und die Übersetzung der API-Antworten in die Fehlerarten. Wie man die API mit allen Pflichtfällen testet (automatisch, per `curl` und in der App, inkl. API-Ausfall und Zeitüberschreitung), steht im `README.md` unter «API testen».

## 6. Cognitive Walkthrough und Nielsen-Evaluation

### 6.1 Cognitive Walkthrough am eigenen Prototyp (Design 0.3)

Wir sind Design 0.3 Schritt für Schritt als Herr Frei durchgegangen (Desktop 1280 × 900 px, Demo-API). **Aufgabe:** L-Wohnzimmer (4.0 × 2.5 + 2.0 × 1.15 m) erfassen, Schleifenzahl ermitteln, Offertanfrage senden. **Prüffragen:** Z = Ziel klar? A = Aktion sichtbar? V = Zusammenhang verständlich? F = Feedback erkennbar? (✓ erfüllt, (✓) mit Mühe, ✗ nicht erfüllt)

| Nr. | Aktion | Z · A · V · F | Problem |
| --- | --- | --- | --- |
| C1 | Eingabe finden | ✓ · ✗ · ✓ · – | Banner ca. 360 px hoch, die erste Eingabezeile liegt unter dem Bildrand. |
| C2 | Erklärung lesen, Häkchen setzen | ✗ · ✓ · ✗ · ✗ | Dass das Häkchen Pflicht ist, zeigt erst eine Fehlermeldung nach «Berechnen». |
| C3 | L-Hilfe öffnen | ✓ · ✗ · ✓ · ✓ | Sieht aus wie eine Überschrift, reiner Text ohne Skizze. |
| C4 | Essecke erfassen | ✓ · (✓) · ✗ · ✓ | «Andere Bezeichnung» zuunterst im Dropdown; Grundriss zeigt zwei getrennte Rechtecke statt eines L. |
| C5 | Ergebnis lesen | ✓ · ✓ · (✓) · ✓ | Knappzone nur als «±0.6 m²», ohne Bereich und Beispiel. |
| C6 | Weiter zur Offertanfrage | ✗ · (✓) · ✗ · ✓ | Aufgabe gilt mit dem Ergebnis als gelöst; Vorschau zeigt Grundriss und Tabelle zum dritten Mal. |
| C7 | PDF senden | ✓ · ✓ · ✓ · (✓) | Vierte Ansicht, Schrittanzeige bleibt auf 3; «Zurück» heisst je nach Seite anders. |

**Ergebnis:** Die Kernaufgabe ist lösbar. Hürden liegen am Anfang (Banner, Häkchen, L-Hilfe, Beschriftungen nur 14 px) und am Ende (eigener PDF-Schritt, uneinheitliche Navigation). Das deckt sich mit U1–U3, U5, U6 und U8.

### 6.2 Heuristische Evaluation nach Nielsen (Design 0.3)

Schwere: 0 kein Problem, 1 kosmetisch, 2 gering, 3 gross, 4 katastrophal.

| Heuristik | Befund | Schwere | Umsetzung |
| --- | --- | --- | --- |
| H1 Systemstatus | E-Mail-Formular ist eine vierte Ansicht, Anzeige bleibt auf 3. | 1 | PDF-Aktionen auf der Ergebnisseite |
| H2 Reale Welt | Knappzone nur abstrakt (±0.6 m²). | 2 | Bereich 11.40–12.60 m², Zentimeter-Beispiel |
| H3 Kontrolle und Freiheit | Zurück nur am Seitenende, Schrittanzeige nicht klickbar. | 2 | Schrittanzeige klickbar, Zurück/Weiter überall |
| H4 Konsistenz | Drei Namen für «Zurück»; L-Hilfe zeigt nicht, dass sie aufklappt. | 2 | Einheitliche Navigation, «Anleitung anzeigen ▾» |
| H5 Fehlervermeidung | Prüfung direkt am Feld: leer, keine Zahl, unter 0.25 m oder über 20 m wird gemeldet, bei über 20 m mit dem Hinweis «in Zentimetern gemessen? (4.5 statt 450)». Berechnet wird erst, wenn alle Werte gültig sind. Komma und Punkt sind erlaubt. Ein entfernter Raum lässt sich mit «Rückgängig» zurückholen. Eine unplausible Gesamtfläche (19.1 × 20 m = 382 m²) wird nicht gewarnt. | 1 | Schritt «Anordnen»: massstäblicher Grundriss macht falsche Grössen sichtbar |
| H6 Erkennen statt Erinnern | Schritt, Herleitung und Regel stets sichtbar. | 0 | – |
| H7 Effizienz | Pflicht-Häkchen und eigener Offertschritt kosten Klicks. | 2 | Häkchen entfernt, Offertanfrage integriert |
| H8 Ästhetik | Banner verdeckt die Eingabe; Grundriss und Tabelle erscheinen dreimal. | 3 | Helle Kopfzeile, Wiederholungen entfernt |
| H9 Fehler beheben | Meldungen am Feld gut; das Häkchen meldet sich erst nach dem Klick. | 1 | entfällt mit dem Häkchen |
| H10 Hilfe | L-Hilfe ohne Skizze. | 2 | Skizze mit Rechteck A und B |

**Priorisierung:** zuerst H8 (Schwere 3), dann die Befunde mit Schwere 2 in der Reihenfolge des Ablaufs: H7, H10, H2, H3, H4. Danach H1, H5 und H9 (Schwere 1).

### 6.3 Befunde zu Design 0.1 und 0.2

| Nr. | Version | Befund |
| --- | --- | --- |
| F1 | 0.1 | Bug: Bezeichnung einer Teilfläche nicht mehr änderbar. |
| F2 | 0.1 | Bug: «Masse» statt «Maße». |
| F3 | 0.1 | «Heizschleife» wird nicht erklärt. |
| F4 | 0.1 | Grafik im Header ohne Nutzen. |
| F5 | 0.1 | Schrittanzeige verschwindet beim Scrollen (H6). |
| F6 | 0.1 | Unklar, was eine Schleife mehr oder weniger bedeutet (H2). |
| F7 | 0.1 | Räume nicht grafisch, falsche Grössen fallen nicht auf (H5). |
| F8 | 0.2 | Bug: beliebig kleine Maße, Minimum 0.25 m festgelegt. |
| F9 | 0.2 | Bug: beliebig grosse Maße, Maximum 20 m festgelegt. |
| F10 | 0.2 | Vorschlags-Buttons für Raumnamen ungewohnt. |
| F11 | 0.2 | Balken ab 0 m² zeigt unnötig viele Schleifen. |
| F12 | 0.2 | Offertanfrage soll als PDF herunterladbar und versendbar sein. |

## 7. Usability-Tests

**Testaufbau:** Fünf Testpersonen aus anderen Gruppen, Design 0.3, freie Nutzung mit lautem Denken, keine festen Aufgaben.

**Passen sie zur Zielgruppe?** Teilweise. Studierende sind jünger und geübter als Herr Frei; Probleme mit Schrift und Navigation dürften bei ihm stärker auftreten. Fachwissen zur Fussbodenheizung hatte wie er niemand. API-Fehler und Rundung wurden nicht gezielt geprüft.

Im Folgenden das Feedback in Kurzform:

| Nr. | Finding | Umsetzung |
| --- | --- | --- |
| U1 | Pflicht-Häkchen unnötig, Erklärung gut. | Häkchen entfernt. |
| U2 | Kein Zurück-Button gefunden (Zurück-Links uneinheitlich, Schrittanzeige nicht klickbar). | «Zurück» und «Weiter» auf jeder Seite, Schrittanzeige klickbar. |
| U3 | Hilfe für L-förmige Zimmer verwirrend. | Kasten mit Skizze (Rechteck A und B). |
| U4 | Schrift evtl. zu klein. | Grundschrift 17 → 18 px, Beschriftungen 14 → 16 px. |
| U5 | Letzte Schritte wiederholen dieselben Angaben. | Offertanfrage in die Ergebnisseite integriert. |
| U6 | Knappgrenze besser erklären. | Bereich in m², Beispiel, Folgen, schraffierte Zone. |
| U7 | Räume selbst anordnen, per Drag & Drop. | Schritt «Anordnen»: verschieben, drehen, färben. |
| U8 | Banner hässlich. | Helle Kopfzeile mit Logo und Schrittanzeige. |

## 8. Vorher-Nachher-Beispiele

Vorher = Design 0.3, Nachher = aktueller Prototyp.

### B1 – Räume selbst anordnen (U7)

Wer die Räume wie in der Wohnung anordnet, erkennt falsche Maße eher (N10).

| Vorher | Nachher |
| --- | --- |
| &#91;image: Vorher: fester Grundriss\] | &#91;image: Nachher: Räume verschieben, drehen, färben\] |

### B2 – Offertanfrage auf der Ergebnisseite (U5)

Vorher eine eigene Seite mit PDF-Vorschau. Jetzt stehen Aufstellung und PDF-Aktionen direkt unter dem Ergebnis, ein Schritt weniger (N9).

| Vorher | Nachher |
| --- | --- |
| &#91;image: Vorher: eigene Seite Offertanfrage\] | &#91;image: Nachher: Aufstellung und PDF-Aktionen auf der Ergebnisseite\] |

### B3 – Knappzone verständlich machen (U6, F6)

Mit Bereich, Beispiel und Folgen kann Herr Frei einschätzen, ob er nachmessen soll.

| Vorher | Nachher |
| --- | --- |
| &#91;image: Vorher: kurzer Knapp-Hinweis\] | &#91;image: Nachher: Knappzone mit Bereich, Beispiel und Folgen\] |

### B4 – Navigation, Häkchen, Kopfzeile, Schrift (U1, U2, U4, U8)

Vorher gab es keinen einheitlichen Zurück-Button; jetzt hat jede Seite unten «Zurück» links und «Weiter» rechts, die Schrittanzeige ist anklickbar. Das Pflicht-Häkchen ist weg, eine helle Kopfzeile ersetzt das Banner, die Schrift ist grösser.

| Vorher | Nachher |
| --- | --- |
| &#91;image: Vorher: dunkles Banner, Pflicht-Häkchen, L-Hilfe ohne Hinweis aufs Aufklappen\] | &#91;image: Nachher: helle Kopfzeile mit klickbarer Schrittanzeige, Erklärung ohne Häkchen, L-Hilfe mit «Anleitung anzeigen»\] |

## 9. Reflexion, KI-Einsatz und Rollenzuordnung

### 9.1 KI-Vermerk pro Schritt

| Schritt | KI-Einsatz | Übernommen, angepasst, geprüft |
| --- | --- | --- |
| 1 Anforderungen | Claude: Erstentwurf von Annahmen, Journey, Szenarien und Anforderungen aus dem Fallsteckbrief; Brainstorming und Ausformulierung von FA und NFA. | Grossteils übernommen. Geprüft: alle Rechenwerte gegen die Fachregel nachgerechnet. |
| 2 UX-Konzept | Claude: Entwurf von Kapitel 4 und erster UI-Prototyp. | Struktur übernommen. Die KI beschrieb zuerst den aktuellen Stand; die Gruppe hat auf Design 0.3 korrigiert und deutlich angepasst. Am UI-Prototyp von Claude haben wir weitergearbeitet und ihn mit den Heuristiken und der Nielsen-Evaluation ausgearbeitet. Geprüft gegen Screenshots von 0.3. |
| 3 API | Claude: API-Anbindung (`src/api.js`), Fehlerarten, automatische Tests, Kapitel 5. | Übernommen. Geprüft: `npm test` und `curl` live gegen die echte API, alle Pflichtfälle bestanden. |
| 4 Prototyp | Claude: Umsetzung des React-Prototyps nach den Vorgaben und dem Feedback der Gruppe. | Die Gruppe hat Ablauf, Inhalte und alle Änderungen vorgegeben (Design 0.1 bis heute). Geprüft: alle Pflichtfälle im Testmodus durchgeklickt. |
| 5 Evaluation | Claude: Design 0.3 durchgeklickt (CW), gegen die Heuristiken geprüft, Tabellen entworfen; F- und U-Befunde sprachlich gekürzt. | Prüffragen, Befunde und Findings stammen von der Gruppe und Tester anderer Gruppen. Geprüft gegen die Usability-Findings und Screenshots von 0.3. |

### 9.2 Rollenzuordnung

1 Anforderungen: Adetoke, Julien · 2 UX-Konzept: Leonard, Adetoke · 3 API und Systemverhalten: Jannik · 4 Prototyp: Leonard · 5 Evaluation: Julien, Jannik

### 9.3 Reflexion

*Der folgende Text ist **nicht** KI-generiert.*

Die Gruppenarbeit hat Spaß gemacht und einen dazu gebracht, beim Thema HCD ein wenig über den Tellerrand zu schauen. Insbesondere als Personen anderer Gruppen unseren Prototyp getestet haben, haben wir durch das wertvolle Feedback grosse Fortschritte bei der reibungslosen Bedienbarkeit unseres User-Interfaces erzielt. Auch das Anwenden der Heuristiken war sehr interessant, da man erkennt, dass KI diesbezüglich (noch) gravierende Fehler machen kann und der Mensch eine entscheidende Rolle beim Designen und Testen von Apps hat.
