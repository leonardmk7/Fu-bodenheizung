# Dokumentation\_Gruppe\_D\_SWE

Nov 29, 2026 · @leo

## 1. Business Case, Persona und Nutzerbedürfnisse

### 1.1 Business Case und Ausgangslage

Das Schätztool beantwortet eine einzige Frage: Wie viele Heizschleifen braucht Herr Frei für Wohnzimmer und Flur – und wie sicher ist diese Zahl? Daraus entsteht eine vorbereitete Offertanfrage an den Handwerksbetrieb.

| Element | Inhalt (gemäss Fallsteckbrief) |
| --- | --- |
| Business Case | Handwerksbetrieb bietet ein Vorab-Schätztool; Interessent:innen erhalten vor der Offertanfrage eine grobe Einschätzung. Der Betrieb erhält vorqualifizierte Anfragen mit Massen. |
| Ausgangssituation | Herr Frei will in Wohnzimmer und Flur eine Fussbodenheizung einbauen lassen und vorab wissen, was auf ihn zukommt. |
| Nutzerziel | Wissen, wie viele Heizschleifen insgesamt nötig sind. |
| Eingaben | Länge und Breite jedes Raums bzw. Teilbereichs (m). |
| Fachregel | 1 Heizschleife deckt höchstens 12 m². Massgeblich ist die Summe der Teilflächen. Anzahl wird aufgerundet. |
| Entscheidung | Anzahl Heizschleifen. |
| Knappzone | ±0.6 m² um jedes Vielfache von 12 m² (11.4–12.6, 23.4–24.6, …). |
| Folgehandlung | Offertanfrage mit Räumen und Schleifenzahl an den Betrieb senden. |

Ablauf: Situation → Teilflächen eingeben → REST-API berechnet Gesamtfläche → Regel: Anzahl = aufrunden(Gesamtfläche / 12) → Herr Frei kennt die Schleifenzahl und ihre Sicherheit → Offertanfrage.

Formal, mit A = exakter API-Wert der Gesamtfläche in m²:

```latex
n = \left\lceil \frac{A}{12} \right\rceil, \qquad \text{knapp, wenn } |A - 12k| \le 0.6 \text{ für ein } k \ge 1
```

### 1.2 Persona Herr Frei und Nutzerbedürfnisse

Herr Frei will nicht rechnen, sondern gut vorbereitet ins Gespräch mit dem Handwerker gehen: eine Zahl, die er versteht, und eine Anfrage, die er nicht abtippen muss.

**Vorgegeben (Fallsteckbrief):** 58 Jahre, plant die Renovation seines Einfamilienhauses, will in Wohnzimmer und Flur eine Fussbodenheizung, möchte vorab wissen, was auf ihn zukommt.

**Vertiefung mit begründeten Annahmen** (im Usability-Test bzw. mit dem Betrieb zu prüfen):

| Nr. | Annahme | Begründung | Folge für das Design |
| --- | --- | --- | --- |
| A1 | Kein Heizungsfachmann; kennt den Begriff «Heizschleife» kaum. | Privatperson, Renovation ist kein Alltag. | Fachbegriff kurz erklären, Ergebnis in Alltagssprache. |
| A2 | Hat Masse aus einem Grundriss oder misst mit dem Meterband nach. | Übliche Quelle bei Eigenheimen; Messwerte sind ungenau (± wenige cm). | Eingabe in Metern mit Dezimalen; Messunsicherheit ist ein Grund, knappe Ergebnisse zu erklären. |
| A3 | Wohnzimmer ist evtl. nicht rechteckig (z. B. L-Form, Essecke). | Typisch für ältere EFH-Grundrisse. | Ein Raum muss aus mehreren Teilbereichen bestehen können. |
| A4 | Nutzt Laptop oder Tablet zu Hause, in Ruhe, eher abends. | Planungsphase, keine Zeitnot. | Kein Zeitdruck im Ablauf, aber Eingaben dürfen nicht verloren gehen. |
| A5 | Vorsichtig gegenüber Handwerkerofferten; will verstehen, nicht nur glauben. | Grössere Investition, Vergleich mehrerer Angebote wahrscheinlich. | Rechenweg (Teilflächen → Summe → Regel) sichtbar machen. |
| A6 | Liest Bildschirmtext evtl. mit Lesebrille. | Alterssichtigkeit ist ab ca. 45 verbreitet. | Gut lesbare Schrift, klare Kontraste, keine winzigen Hinweise. |

**Nutzerbedürfnisse** (Grundlage aller Anforderungen):

| ID | Bedürfnis | Herkunft |
| --- | --- | --- |
| N1 | Eine eindeutige Antwort: «Sie brauchen voraussichtlich X Heizschleifen.» | Nutzerziel |
| N2 | Nachvollziehen, wie die Zahl zustande kommt (Teilflächen, Summe, 12-m²-Regel). | A5, Fachregel |
| N3 | Mehrere Räume und Teilbereiche einfach erfassen und korrigieren. | Eingaben, A3 |
| N4 | Verstehen, wenn das Ergebnis auf der Kippe steht, und was das für ihn heisst. | Knappzone, A2 |
| N5 | Merken, wenn eine Eingabe falsch ist oder das System nicht rechnen kann – ohne alles neu eingeben zu müssen. | Pflichtfälle, A4 |
| N6 | Das Ergebnis ohne Abschreiben an den Betrieb schicken. | Folgehandlung |
| N7 | Wissen, dass es eine grobe Schätzung ist und keine Offerte. | Business Case |

## 2. User Journey: von der Idee bis zur Offertanfrage

Die kritischen Momente liegen in Phase 4 und 5: Dort entscheidet sich, ob Herr Frei der Zahl vertraut und die Anfrage abschickt.

| Phase | Was Herr Frei tut | Gedanken / Gefühl | Pain Point | Bedürfnis |
| --- | --- | --- | --- | --- |
| 1. Anlass | Beschliesst Renovation, findet das Schätztool auf der Website des Betriebs. | «Was kostet mich das ungefähr? Wie aufwendig ist das?» – neugierig, etwas unsicher | Weiss nicht, welche Angaben nötig sind. | N7, N1 |
| 2. Masse sammeln | Holt Grundriss, misst Wohnzimmer (L-Form) und Flur nach. | «Reichen grobe Masse? Wie teile ich die Ecke auf?» | Unklar, wie ein nicht rechteckiger Raum erfasst wird. | N3 |
| 3. Eingeben | Erfasst Wohnzimmer und Flur als Teilflächen, korrigiert einen Tippfehler. | «Habe ich alles drin?» – konzentriert | Fehlende oder negative Masse; Unsicherheit, ob Komma oder Punkt. | N3, N5 |
| 4. Ergebnis lesen | Sieht Gesamtfläche und Anzahl Heizschleifen mit Aufschlüsselung. | «Warum 2? Stimmt das?» – prüfend | Eine nackte Zahl ohne Herleitung erzeugt Misstrauen. | N1, N2 |
| 5. Knappes Ergebnis einordnen | Erfährt, dass die Fläche nahe an einer 12-m²-Grenze liegt. | «Heisst knapp jetzt 1 oder 2?» – verunsichert | «Knapp» ohne Erklärung wirkt wie ein Fehler des Tools. | N4, N7 |
| 6. Offertanfrage | Übernimmt die Zusammenfassung, ergänzt Kontakt, prüft, sendet. | «Jetzt muss ich nichts abschreiben.» – erleichtert | Medienbruch, wenn er Masse und Zahl abtippen müsste. | N6 |
| 7. Danach | Erhält Bestätigung; Betrieb meldet sich mit Offerte. | «Ich bin vorbereitet.» | Abweichung zwischen Schätzung und Offerte, wenn nicht erklärt war, dass es eine Schätzung ist. | N7 |

Ausnahmepfade: Ist eine Eingabe ungültig (Phase 3) oder die API nicht erreichbar (zwischen Phase 3 und 4), bleibt Herr Frei in der Eingabe, seine Werte bleiben erhalten, und er erfährt, was er tun kann.

## 3. User Scenarios und abgeleitete Anforderungen

### 3.1 User Scenarios

Sieben Szenarien decken alle Pflichtfälle ab; S1 beschreibt den vollständigen Ablauf, S2 bis S7 die Abweichungen davon.

**S1 – Normalfall mit Offertanfrage.** An einem Abend misst Herr Frei Wohnzimmer (4.5 m × 3.0 m) und Flur (4.0 m × 1.25 m) und gibt beide als Teilflächen ein. Das Tool zeigt: Wohnzimmer 13.5 m², Flur 5.0 m², gesamt 18.5 m². Weil eine Schleife höchstens 12 m² deckt, braucht er 2 Heizschleifen; das Ergebnis liegt klar zwischen den Grenzen 12 und 24 m². Er klickt «Offertanfrage vorbereiten», sieht Räume, Masse und Schleifenzahl vorausgefüllt, ergänzt Name und E-Mail und sendet ab.

**S2 – Genau auf der Grenze.** Herr Frei erfasst 4.0 × 2.5 m (10.0 m²) und 2.0 × 1.0 m (2.0 m²), gesamt 12.0 m². Das Tool sagt: 1 Heizschleife, knapp. Es erklärt, dass die Fläche die Obergrenze einer Schleife genau erreicht und schon wenige Zentimeter mehr Mass eine zweite Schleife nötig machen würden. Herr Frei misst nochmals nach und sendet die Anfrage mit dem Knapp-Hinweis, damit der Betrieb vor Ort prüft.

**S3 – Knapp darüber.** Gleicher Fall, der kleine Bereich misst aber 2.0 × 1.15 m (2.3 m²), gesamt 12.3 m². Das Tool sagt: 2 Heizschleifen, knapp, denn die Fläche liegt 0.3 m² über der 12-m²-Grenze. Herr Frei versteht, warum eine kleine Fläche eine ganze zusätzliche Schleife auslöst.

**Abweichungen im Überblick** («eigener Testwert» = von uns ergänzt, nicht aus dem Fallsteckbrief):

| Szenario | Pflichtfall | Eingabe | Exakter Wert | Entscheidung | Was Herr Frei erfährt |
| --- | --- | --- | --- | --- | --- |
| S4 | Knapp darunter (eigener Testwert) | 4.0 × 2.5 + 2.0 × 0.8 | 11.6 m² | 1 Schleife, knapp | Nur 0.4 m² unter der Grenze; Nachmessen lohnt sich. |
| S5 | Ungültige Eingabe | Flur Breite leer bzw. −1.25 | – | keine | Hinweis direkt am Feld («Bitte eine Breite grösser als 0 m eingeben»); übrige Werte bleiben stehen. |
| S6 | API-Fehler | gültige Masse, API nicht erreichbar | – | keine | «Die Berechnung ist gerade nicht möglich.» Eingaben bleiben erhalten, Button «Erneut versuchen»; keine geratene Zahl. |
| S7a | Rundung (eigener Testwert) | 3.33 × 3.6 | 11.988 m² | 1 Schleife, knapp | Anzeige darf nicht «12 m²» suggerieren, dass die Grenze erreicht ist; massgeblich ist der exakte Wert. |
| S7b | Rundung (eigener Testwert) | 4.3 × 2.8 | 12.04 m² | 2 Schleifen, knapp | Bei einer Nachkommastelle stünde «12.0 m²» neben «2 Schleifen» – scheinbar widersprüchlich; das Tool muss das erklären. |

S7a und S7b zeigen: Gleich gerundete Anzeige (12.0 m²), aber unterschiedliche Entscheidung. Deshalb entscheidet das System immer auf dem exakten API-Wert.

### 3.2 Abgeleitete Anforderungen

Je drei funktionale und nichtfunktionale Anforderungen decken alle Bedürfnisse N1–N7 ab; jede hat ein prüfbares Akzeptanzkriterium.

**Funktionale Anforderungen**

| ID | Anforderung | Abgeleitet aus | Akzeptanzkriterium |
| --- | --- | --- | --- |
| FA1 | Das System muss beliebig viele Teilflächen mit Raumname, Länge und Breite (m) erfassen, ändern und löschen können und ungültige Werte (leer, ≤ 0, keine Zahl) feldgenau zurückweisen. | N3, N5; Journey 2–3; S1, S5 | Wohnzimmer aus 2 Teilbereichen + Flur erfassbar; bei Breite −1.25 erscheint eine Meldung am Feld, andere Eingaben bleiben erhalten, es wird nichts berechnet. |
| FA2 | Das System muss die Gesamtfläche über die REST-API berechnen, die Anzahl Heizschleifen als aufrunden(exakter API-Wert / 12) bestimmen und das Ergebnis mit Teilflächen, Summe und angewendeter Regel anzeigen. | N1, N2; Journey 4; S1, S7 | 18.5 m² → 2; 12.0 → 1; 12.3 → 2; 11.988 → 1; 12.04 → 2. Ohne gültige API-Antwort wird keine Zahl angezeigt (S6). |
| FA3 | Das System muss Ergebnisse in der Knappzone (höchstens 0.6 m² von einem Vielfachen von 12 m² entfernt) als knapp kennzeichnen, den Abstand zur Grenze nennen und erklären, was das für Herrn Frei bedeutet; diese Angaben werden vorausgefüllt in die Offertanfrage übernommen. | N4, N6, N7; Journey 5–6; S2–S4 | 12.0, 12.3, 11.6 → Knapp-Hinweis mit Abstand; 18.5 → kein Hinweis. Offertanfrage enthält Räume, Masse, Summe, Schleifenzahl und Knapp-Status ohne erneute Eingabe. |

**Nichtfunktionale Anforderungen**

| ID | Anforderung | Abgeleitet aus | Akzeptanzkriterium |
| --- | --- | --- | --- |
| NFA1 | Verständlichkeit: Ergebnis und Knapp-Hinweis sind ohne Fachwissen verständlich; Fachbegriffe («Heizschleife») werden in einem Satz erklärt. | N1, N4; A1, A5 | Im Usability-Test geben mind. 4 von 5 Testpersonen nach S2 und S3 korrekt wieder, wie viele Schleifen nötig sind und was «knapp» heisst. |
| NFA2 | Fehlertoleranz: Bei API-Fehler oder Zeitüberschreitung erscheint innerhalb von 10 s eine verständliche Meldung mit Handlungsoption; Eingaben gehen nie verloren. | N5; A4; S6 | Bei abgeschalteter API: Meldung nach ≤ 10 s, «Erneut versuchen» vorhanden, alle Eingaben noch da. |
| NFA3 | Genauigkeit und Konsistenz der Anzeige: Flächen werden mit 2 Nachkommastellen angezeigt; fällt ein gerundeter Anzeigewert auf eine Grenze, wird auf den exakten Wert hingewiesen. Gut lesbar (Text ≥ 16 px, Kontrast nach WCAG 2.2 AA). | N2, N4; A2, A6; S7 | S7a zeigt «11.99 m²» und 1 Schleife, S7b «12.04 m²» und 2 Schleifen; Kontrastprüfung bestanden. |

Ableitung am Beispiel FA3: Die Fachregel erzeugt bei 12.0 und 12.3 m² verschiedene Ergebnisse, obwohl sich die Flächen um 0.3 m² unterscheiden (S2/S3). Weil Herr Frei mit dem Meterband misst (A2), liegt diese Differenz im Bereich seiner Messungenauigkeit. Er braucht daher nicht nur die Zahl, sondern die Information, dass sie kippen kann (N4) – und der Betrieb braucht dieselbe Information in der Anfrage (N6).

### 3.3 Rückverfolgbarkeit

Jedes Bedürfnis lässt sich über eine Journey-Phase und mindestens ein Szenario auf eine Anforderung zurückführen; keine Anforderung steht ohne Bedürfnis da.

| Bedürfnis | Journey-Phase | Szenario | Anforderung |
| --- | --- | --- | --- |
| N1 Eindeutige Zahl | 4 Ergebnis lesen | S1 | FA2, NFA1 |
| N2 Nachvollziehbarkeit | 4 Ergebnis lesen | S1, S7 | FA2, NFA3 |
| N3 Mehrteilige Eingabe | 2 Masse sammeln, 3 Eingeben | S1, S5 | FA1 |
| N4 Knappheit verstehen | 5 Knappes Ergebnis einordnen | S2, S3, S4, S7 | FA3, NFA1, NFA3 |
| N5 Fehler erkennen, nichts verlieren | 3 Eingeben, Ausnahmepfad | S5, S6 | FA1, NFA2 |
| N6 Ohne Abschreiben anfragen | 6 Offertanfrage | S1, S2 | FA3 |
| N7 Schätzung, keine Offerte | 1 Anlass, 5, 7 Danach | S2 | FA3 |

## 4. UX-Konzept und zentrale Designentscheidungen

*Noch offen.*

## 5. API, Fehlerfälle, Grenzwerte und Knappzonen

*Noch offen: Antwortstruktur der API, Fehlerzustände, Umgang mit Grenzwerten und Knappzonen im Prototyp.*

### 5.1 Grenzen der Fachregel und offene Fragen

Die Regel bleibt wie vorgegeben; ihre Grenzen begründen aber, warum das Tool das Ergebnis als Schätzung kommuniziert (N7).

- **Summe statt Raum:** Die Regel addiert Wohnzimmer und Flur. In der Praxis erhält oft jeder Raum eigene Kreise, damit er separat geregelt werden kann. Das Tool kann daher weniger Schleifen ausweisen als der Betrieb später offeriert.
- **Annahme Fläche = Heizfläche:** Wir setzen die eingegebene Grundfläche der beheizten Fläche gleich. Einbauten, Randzonen und der Weg zum Verteiler werden bewusst nicht berücksichtigt.
- **Harte Schwelle:** 0.3 m² Unterschied können eine ganze Schleife ausmachen (S2/S3). Die Knappzone mildert das nur kommunikativ, nicht fachlich.

Offene Fragen an den Fallgeber:

- [ ] Sind die Grenzen der Knappzone inklusiv (11.4 und 12.6 m² gelten als knapp)?
- [ ] Gibt es eine Obergrenze für Anzahl Teilflächen oder Masse pro Raum?
- [ ] Liefert die API Werte als Gleitkommazahl? Dann können Artefakte wie 24.000000001 beim Aufrunden eine Schleife zu viel ergeben – in Schritt 3 prüfen.

## 6. Cognitive Walkthrough und Nielsen-Evaluation

*Cognitive Walkthrough noch offen.*

### 6.1 Feedback zu Design 0.1 (SWE)

### Schritt 1: Räume erfassen

**Bugs**

1. **Bezeichnung nicht änderbar:** Hat man eine Teilfläche hinzugefügt, lässt sich ihre Bezeichnung im Feld «Raum / Teilbereich» nicht mehr ändern.
2. **Begriff «Masse»:** Die Abmessungen heissen in der Oberfläche «Masse». In Deutschland steht «Masse» für Gewicht, gemeint ist «Maße». Das kann Nutzer:innen verwirren.

**Bedienbarkeit**

1. **Fehlende Begriffserklärung:** Der Begriff «Heizschleife» wird zu Beginn nicht erklärt. Die Definition sollte am Anfang stehen. Erst wenn die Nutzer:innen bestätigen, dass sie sie gelesen haben, sollte die Berechnung möglich sein.
2. **Überflüssiges Grafikelement:** Die Grafik oben rechts im Header hat keinen Nutzen und sollte entfernt werden.
3. **Aktueller Schritt nicht immer sichtbar:** Die Schrittanzeige verschwindet beim Scrollen, zum Beispiel wenn man auf der Ergebnisseite nach unten scrollt. Die Nutzer:innen sehen dann nicht mehr, in welchem Schritt sie sich befinden. Damit ist Heuristik 7 «Erkennen ist besser als Erinnern» nicht erfüllt.
4. **Folgen eines knappen Ergebnisses unklar:** Bei einem knappen Ergebnis erklärt die App zwar, warum es knapp ist. Was das praktisch bedeutet, bleibt aber offen. Die Nutzer:innen können nicht einschätzen, was eine Heizschleife mehr oder weniger für sie bedeutet: Mehrkosten und zusätzliche Arbeitszeit beim Handwerksbetrieb, oder ob ein Raum mit einer Schleife zu wenig weniger warm wird. Nach Heuristik 2 «Übereinstimmung zwischen System und der Realwelt» soll das System die Sprache der Anwender:innen sprechen, mit Worten, Phrasen und Konzepten, die ihnen vertraut sind. Das ist hier nicht erfüllt.
5. **Keine Visualisierung der Räume:** Die eingegebenen Räume werden nicht grafisch dargestellt. Dadurch fallen Eingabefehler nicht auf, etwa wenn die Küche in der App grösser ist als der Flur, in der Realität aber kleiner. Damit ist Heuristik 5 «Fehlerprävention» nicht erfüllt.

*Hinweis zum KI-Einsatz: Dieses Feedback haben wir selbst erarbeitet. Claude (KI) hat es nur sprachlich überarbeitet, inhaltlich wurde nichts ergänzt oder verändert.*

### 6.2 Feedback zu Design 0.2 (SWE)

**Bugs**

1. **Zu kleine Abmessungen möglich:** Teilflächen dürfen derzeit beliebig klein sein. Wir legen eine Mindestlänge und -breite von 0.25 m fest; kleinere Werte sollen abgewiesen werden.
2. **Zu grosse Abmessungen möglich:** Länge und Breite einer Teilfläche sollen höchstens 20 m betragen. Grössere Werte sollen abgewiesen werden.

**Bedienbarkeit**

1. **Raumbezeichnung per Dropdown oder Freitext:** Die Vorschlags-Buttons unter dem Feld «Raum / Teilbereich» sind ungewohnt. Die Bezeichnung soll entweder aus einem Dropdown-Menü gewählt oder von Hand eingegeben werden können.
2. **Kapazitätsbalken bei grossen Flächen unübersichtlich:** Der Balken zeigt immer den ganzen Bereich ab 0 m². Bei einer grossen Fläche werden dadurch viele Heizschleifen dargestellt, die für die Entscheidung keine Rolle spielen. Die Nutzer:innen müssen nur wissen, zwischen welchen Heizschleifen ihr Ergebnis liegt. Der Balken soll deshalb nur einen Ausschnitt um das Ergebnis zeigen: die Heizschleife direkt darunter und direkt darüber (z. B. 8 bis 10 bei einem Ergebnis von 9).
3. **Offertanfrage als PDF:** Aus den Angaben soll ein PDF erstellt werden. Die Nutzer:innen sollen es herunterladen und per E-Mail an den Betrieb schicken können.

*Hinweis zum KI-Einsatz: Dieses Feedback haben wir selbst erarbeitet. Claude (KI) hat es nur sprachlich überarbeitet, inhaltlich wurde nichts ergänzt oder verändert.*

## 7. Usability-Tests und wichtigste Findings

*Noch offen.*

## 8. Vorher-Nachher-Beispiele

*Noch offen: 3–5 Beispiele mit Versionsstand, Befund, Änderung und kurzer Begründung.*

## 9. Reflexion, KI-Einsatz und Rollenzuordnung

### 9.1 KI-Vermerk pro Schritt

**KI-Vermerk Schritt 1** (Entwurf – von der Gruppe zu vervollständigen):

| Frage | Eintrag |
| --- | --- |
| Wo eingesetzt | Erstentwurf von Persona-Annahmen, Journey, Szenarien und Anforderungen mit einem KI-Assistenten (Claude) auf Basis des Fallsteckbriefs. |
| Übernommen | \[von der Gruppe auszufüllen\] |
| Verworfen / angepasst | \[z. B. Annahmen, die nicht zur Zielgruppe passen\] |
| Wie geprüft | Alle Rechenwerte (18.5, 12.0, 12.3, 11.6, 11.988, 12.04 m²) gegen die Fachregel nachgerechnet; Annahmen A1–A6 als zu validieren markiert; \[eigene Prüfschritte ergänzen\] |

*KI-Vermerke für die Schritte 2–5 noch offen.*

### 9.2 Rollenzuordnung

*Noch offen: wer für welchen der fünf HCD-Schritte federführend ist.*

### 9.3 Reflexion

*Noch offen.*
