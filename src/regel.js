// Fachregel aus dem Fallsteckbrief "Fussbodenheizung" – verbindlich, nicht verändern.
export const MAX_FLAECHE_PRO_SCHLEIFE = 12; // m² pro Heizschleife
export const KNAPPZONE = 0.6; // ± m² um jedes Vielfache von 12 m²

// Gleitkomma-Rauschen (z. B. 24.000000000000004) entfernen, bevor entschieden wird.
// 1e-6 m² = 1 mm² – fachlich bedeutungslos, verhindert aber falsches Aufrunden.
export function bereinigen(wert) {
  return Math.round(wert * 1e6) / 1e6;
}

// Anzahl Heizschleifen = Gesamtfläche / 12, aufgerundet. Entscheidet immer auf dem exakten API-Wert.
export function anzahlSchleifen(gesamtflaeche) {
  const a = bereinigen(gesamtflaeche);
  if (!(a > 0)) return 0;
  return Math.ceil(a / MAX_FLAECHE_PRO_SCHLEIFE);
}

// Knappzone: höchstens 0.6 m² von einem Vielfachen von 12 m² entfernt (Grenzen inklusive).
export function knappInfo(gesamtflaeche) {
  const a = bereinigen(gesamtflaeche);
  const k = Math.round(a / MAX_FLAECHE_PRO_SCHLEIFE);
  if (k < 1) return null;
  const grenze = k * MAX_FLAECHE_PRO_SCHLEIFE;
  const abstand = bereinigen(a - grenze);
  if (Math.abs(abstand) > KNAPPZONE + 1e-9) return null;
  return {
    grenze,
    abstand: Math.abs(abstand),
    lage: abstand > 0 ? 'darueber' : abstand < 0 ? 'darunter' : 'genau',
  };
}

// Anzeige mit 2 Nachkommastellen; "genau" liefert den exakten Wert (max. 4 Stellen), wenn er abweicht.
export function formatM2(wert) {
  return wert.toLocaleString('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
export function exakterWertFallsGerundet(wert) {
  const exakt = Number(bereinigen(wert).toFixed(4));
  const angezeigt = Number(wert.toFixed(2));
  if (exakt === angezeigt) return null;
  return exakt.toLocaleString('de-CH', { maximumFractionDigits: 4 });
}

// Erlaubter Bereich je Seite (Vorgabe der Gruppe, Feedback Design 0.2)
export const MIN_MASS = 0.25; // m
export const MAX_MASS = 20; // m

// Eingabe in Metern: akzeptiert Punkt und Komma, liefert Zahl oder Fehlertext in Alltagssprache.
export function pruefeMass(text, bezeichnung) {
  const roh = String(text ?? '').trim().replace(',', '.');
  if (roh === '') return { fehler: `Bitte die ${bezeichnung} eingeben.` };
  if (!/^-?\d*\.?\d+$/.test(roh)) return { fehler: 'Bitte eine Zahl in Metern eingeben, z. B. 4.5.' };
  const wert = Number(roh);
  if (wert < MIN_MASS) return { fehler: `Die ${bezeichnung} muss mindestens 0.25 m betragen.` };
  if (wert > MAX_MASS) return { fehler: `Die ${bezeichnung} darf höchstens 20 m betragen. Haben Sie vielleicht in Zentimetern gemessen? (z. B. 4.5 statt 450)` };
  return { wert };
}
