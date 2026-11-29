// Prüft die Pflichtfälle gegen die Fachregel: npm test
import { anzahlSchleifen, knappInfo, exakterWertFallsGerundet, pruefeMass } from './regel.js';

const faelle = [
  ['Normalfall 13.5 + 5.0', 4.5 * 3.0 + 4.0 * 1.25, 2, null],
  ['Exakter Grenzwert 10.0 + 2.0', 4.0 * 2.5 + 2.0 * 1.0, 1, 'genau'],
  ['Knapp darüber 10.0 + 2.3', 4.0 * 2.5 + 2.0 * 1.15, 2, 'darueber'],
  ['Knapp darunter 10.0 + 1.6', 4.0 * 2.5 + 2.0 * 0.8, 1, 'darunter'],
  ['Rundung 11.988', 3.33 * 3.6, 1, 'darunter'],
  ['Rundung 12.04', 4.3 * 2.8, 2, 'darueber'],
  ['Knappzone-Rand 11.4', 11.4, 1, 'darunter'],
  ['Ausserhalb 11.39', 11.39, 1, null],
  ['Gleitkomma 24.000000000000004', 24.000000000000004, 2, 'genau'],
];

let fehler = 0;
for (const [name, a, n, lage] of faelle) {
  const ist = anzahlSchleifen(a);
  const k = knappInfo(a);
  const ok = ist === n && (k?.lage ?? null) === lage;
  if (!ok) fehler++;
  console.log(`${ok ? 'OK ' : 'FEHLER'} ${name}: ${ist} Schleife(n), knapp=${k?.lage ?? 'nein'}`);
}
console.log('Rundungshinweis 11.988:', exakterWertFallsGerundet(3.33 * 3.6));
console.log('Kein Rundungshinweis 12.3:', exakterWertFallsGerundet(4.0 * 2.5 + 2.0 * 1.15));
console.log('Eingabe "-1,25":', pruefeMass('-1,25', 'Breite').fehler);
console.log('Eingabe leer:', pruefeMass('', 'Breite').fehler);
const grenzen = [['0.24', false], ['0.25', true], ['20', true], ['20.01', false], ['450', false]];
for (const [t, ok] of grenzen) {
  const r = pruefeMass(t, 'Länge');
  const passt = ok ? r.wert !== undefined : !!r.fehler;
  if (!passt) fehler++;
  console.log(`${passt ? 'OK ' : 'FEHLER'} Bereich ${t} m: ${r.fehler ?? 'gültig'}`);
}
process.exit(fehler ? 1 : 0);
