// Anordnung der Teilflächen im Grundriss (alles in Metern).
// Eine Lage ist { x, y, gedreht }: linke obere Ecke und ob der Raum um 90° gedreht liegt.
// Die Grösse eines Raums ergibt sich immer aus Länge × Breite – verschieben und drehen ändert sie nie.

export const ABSTAND = 0.6; // m zwischen automatisch platzierten Räumen
const FANG = 0.3; // m: so nahe an einer Kante rastet ein Raum ein
const RASTER = 0.05; // m: sonst auf 5 cm runden

export function masse(teil, lage) {
  return lage?.gedreht ? { w: teil.breite, h: teil.laenge } : { w: teil.laenge, h: teil.breite };
}

export function weltBreite(teile) {
  if (!teile.length) return 8;
  const groesste = Math.max(...teile.map((t) => Math.max(t.laenge, t.breite)));
  const flaeche = teile.reduce((a, t) => a + t.laenge * t.breite, 0);
  const platziert = teile.filter((t) => t.lage).map((t) => t.lage.x + masse(t, t.lage).w);
  return Math.ceil(Math.max(8, groesste * 1.5, Math.sqrt(flaeche) * 2.2, ...platziert));
}

// Räume ohne gespeicherte Lage werden zeilenweise unter die bereits platzierten gesetzt.
export function effektiveLagen(teile, { breite = weltBreite(teile), zeilenAbstand = 1.2 } = {}) {
  const lagen = teile.map((t) => t.lage ?? null);
  const fest = teile.filter((t) => t.lage);
  const start = fest.length ? Math.max(...fest.map((t) => t.lage.y + masse(t, t.lage).h)) + zeilenAbstand : 0;
  let x = 0, y = start, zeile = 0;
  teile.forEach((t, i) => {
    if (lagen[i]) return;
    const { w, h } = masse(t, null);
    if (x > 0 && x + w > breite) { x = 0; y += zeile + zeilenAbstand; zeile = 0; }
    lagen[i] = { x, y, gedreht: false };
    x += w + ABSTAND;
    zeile = Math.max(zeile, h);
  });
  return lagen;
}

function kandidaten(start, groesse, kanten) {
  const liste = [{ wert: Math.round(start / RASTER) * RASTER, d: FANG }]; // ohne Einrasten: leicht benachteiligt
  for (const k of kanten) {
    for (const wert of [k, k - groesse]) {
      const d = Math.abs(wert - start);
      if (d < FANG) liste.push({ wert, d });
    }
  }
  return liste;
}

function ueberlappung(a, b) {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 1e-6 && h > 1e-6 ? w * h : 0;
}

// Neue Position beim Ziehen: an Kanten der anderen Räume einrasten, im sichtbaren Bereich bleiben.
// Unter den möglichen Einrast-Positionen gewinnt die nächste, die keinen anderen Raum überdeckt.
export function einrasten({ x, y }, { w, h }, andere, breite) {
  const kantenX = [0, breite, ...andere.flatMap((o) => [o.x, o.x + o.w])];
  const kantenY = [0, ...andere.flatMap((o) => [o.y, o.y + o.h])];
  const begrenzen = (nx, ny) => ({
    x: Math.round(Math.min(Math.max(0, nx), Math.max(0, breite - w)) * 1000) / 1000,
    y: Math.round(Math.max(0, ny) * 1000) / 1000,
  });
  let best = null;
  for (const cx of kandidaten(x, w, kantenX)) {
    for (const cy of kandidaten(y, h, kantenY)) {
      const pos = begrenzen(cx.wert, cy.wert);
      const deckt = andere.some((o) => ueberlappung({ ...pos, w, h }, o) > 0);
      const punkte = (deckt ? 100 : 0) + cx.d + cy.d;
      if (!best || punkte < best.punkte) best = { punkte, pos };
    }
  }
  return best.pos;
}
