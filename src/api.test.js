// Prüft die API-Anbindung: npm run test:api
// 1. mapAntwort mit den tatsächlichen Antwortformaten der API (offline)
// 2. Falls die API läuft (Docker, Port 8888): alle Pflichtfälle mit echten API-Werten durchrechnen
import { mapAntwort, ApiFehler } from './api.js';
import { anzahlSchleifen, knappInfo } from './regel.js';

let fehler = 0;
const pruefe = (ok, text) => { if (!ok) fehler++; console.log(`${ok ? 'OK ' : 'FEHLER'} ${text}`); };
const artVon = (fn) => { try { fn(); return null; } catch (e) { return e instanceof ApiFehler ? e.art : 'anderer Fehler'; } };

// 1. Antwortformate, so wie die API sie liefert
pruefe(mapAntwort({ area: 13.5 }) === 13.5, 'Antwort {"area":13.5} → 13.5');
pruefe(mapAntwort({ area: 11.988000000000001 }) === 11.988000000000001, 'Exakter Wert wird nicht gerundet');
pruefe(artVon(() => mapAntwort({ messageOutputList: [{ message: 'RectangleInput.a.isNegativeOrZero', messageType: 'ERROR' }] })) === 'eingabe-abgelehnt',
  'ERROR-Meldung → eingabe-abgelehnt');
pruefe(artVon(() => mapAntwort({ messageOutputList: [{ message: 'RectangleInput.a.isNull', messageType: 'MANDATORY' }] })) === 'eingabe-abgelehnt',
  'MANDATORY-Meldung → eingabe-abgelehnt');
pruefe(artVon(() => mapAntwort({})) === 'antwort-ungueltig', 'Leere Antwort → antwort-ungueltig');

// 2. Gegen die laufende API (ohne Proxy, Node kennt kein CORS)
const BASIS = process.env.MATHAPI_URL || 'http://localhost:8888';
async function flaeche(a, b) {
  const res = await fetch(`${BASIS}/v1/rectangle/area`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + btoa('restUser:changeit') },
    body: JSON.stringify({ a, b }),
    signal: AbortSignal.timeout(10000),
  });
  return mapAntwort(await res.json());
}

const faelle = [
  ['Normalfall 4.5×3.0 + 4.0×1.25', [[4.5, 3.0], [4.0, 1.25]], 18.5, 2, null],
  ['Grenzwert 4.0×2.5 + 2.0×1.0', [[4.0, 2.5], [2.0, 1.0]], 12.0, 1, 'genau'],
  ['Knapp darüber 10.0×1.0 + 2.0×1.15', [[10.0, 1.0], [2.0, 1.15]], 12.3, 2, 'darueber'],
  ['Knapp darunter 4.0×2.5 + 2.0×0.8', [[4.0, 2.5], [2.0, 0.8]], 11.6, 1, 'darunter'],
  ['Rundung 3.33×3.6', [[3.33, 3.6]], 11.988, 1, 'darunter'],
  ['Rundung 4.3×2.8', [[4.3, 2.8]], 12.04, 2, 'darueber'],
  ['Grosse Fläche 15×7', [[15, 7]], 105, 9, null],
];

try {
  await flaeche(1, 1);
} catch {
  console.log(`\nAPI unter ${BASIS} nicht erreichbar – Live-Prüfung übersprungen.`);
  process.exit(fehler ? 1 : 0);
}
console.log(`\nLive gegen ${BASIS}:`);
for (const [name, teile, soll, n, lage] of faelle) {
  const werte = await Promise.all(teile.map(([a, b]) => flaeche(a, b)));
  const summe = werte.reduce((s, w) => s + w, 0);
  const ist = anzahlSchleifen(summe);
  const k = knappInfo(summe)?.lage ?? null;
  pruefe(Math.abs(summe - soll) < 1e-6 && ist === n && k === lage,
    `${name}: API ${werte.join(' + ')} = ${summe} m² → ${ist} Schleife(n), knapp=${k ?? 'nein'}`);
}
const abgelehnt = await flaeche(0, 2).then(() => null, (e) => e.art);
pruefe(abgelehnt === 'eingabe-abgelehnt', 'API lehnt Länge 0 ab → eingabe-abgelehnt');
process.exit(fehler ? 1 : 0);
