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
export function einrasten({ x, y }, { w, h }, andere) {
  // Keine Grenzen: Räume dürfen auch links, oben und rechts über den bisherigen Plan hinaus.
  // Danach richtet normalisieren() den ganzen Plan wieder an 0/0 aus.
  const kantenX = andere.flatMap((o) => [o.x, o.x + o.w]);
  const kantenY = andere.flatMap((o) => [o.y, o.y + o.h]);
  const runden = (v) => Math.round(v * 1000) / 1000;
  let best = null;
  for (const cx of kandidaten(x, w, kantenX)) {
    for (const cy of kandidaten(y, h, kantenY)) {
      const pos = { x: runden(cx.wert), y: runden(cy.wert) };
      const deckt = andere.some((o) => ueberlappung({ ...pos, w, h }, o) > 0);
      const punkte = (deckt ? 100 : 0) + cx.d + cy.d;
      if (!best || punkte < best.punkte) best = { punkte, pos };
    }
  }
  return best.pos;
}

// Ganzen Plan so verschieben, dass der Raum ganz links bei x = 0 und der oberste bei y = 0 liegt.
// lagen: { id: lage }
export function normalisieren(lagen) {
  const werte = Object.values(lagen);
  if (!werte.length) return lagen;
  const minX = Math.min(...werte.map((l) => l.x));
  const minY = Math.min(...werte.map((l) => l.y));
  const r = (v) => Math.round(v * 1000) / 1000;
  return Object.fromEntries(Object.entries(lagen).map(([id, l]) => [id, { ...l, x: r(l.x - minX), y: r(l.y - minY) }]));
}

// Raumfarben: gut unterscheidbar, im Grundriss als helle Füllung (Deckkraft 30 %) gezeigt
export const FARBEN = [
  { name: 'Rot', wert: '#d9483b' },
  { name: 'Blau', wert: '#2f7ed8' },
  { name: 'Grün', wert: '#3a9a4a' },
  { name: 'Gelb', wert: '#e0a91b' },
  { name: 'Violett', wert: '#8e5cc4' },
  { name: 'Türkis', wert: '#1f9d97' },
  { name: 'Orange', wert: '#ee7d22' },
  { name: 'Rosa', wert: '#d6578a' },
];
export const farbeVon = (teil, index) => teil.farbe ?? FARBEN[index % FARBEN.length].wert;
export function naechsteFarbe(benutzt) {
  return (FARBEN.find((f) => !benutzt.includes(f.wert)) ?? FARBEN[benutzt.length % FARBEN.length]).wert;
}
// Farbe auf Weiss aufhellen (für das PDF, das keine Transparenz kennt)
export function aufhellen(hex, anteil = 0.3) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return '#' + c.map((v) => Math.round(255 - (255 - v) * anteil).toString(16).padStart(2, '0')).join('');
}

// Beschriftung so platzieren, dass sie keinen anderen Raum und keine andere Beschriftung verdeckt:
// innen, wenn sie passt, sonst unter, über, rechts oder links vom Raum. Alles in Pixeln.
export function beschriftungen(rechtecke, textBreite, zeilenHoehe = 36) {
  const belegt = [];
  return rechtecke.map((r, i) => {
    const w = textBreite[i] + 8, h = zeilenHoehe;
    if (w + 8 <= r.w && h + 6 <= r.h) return { x: r.x + 6, y: r.y + 4, innen: true };
    const andere = rechtecke.filter((_, j) => j !== i);
    const kandidaten = [
      { x: r.x, y: r.y + r.h + 2 }, { x: r.x, y: r.y - h - 2 },
      { x: r.x + r.w + 4, y: r.y }, { x: r.x - w - 4, y: r.y },
      { x: r.x + r.w - w, y: r.y + r.h + 2 }, { x: r.x + r.w - w, y: r.y - h - 2 },
    ];
    const pruefen = (k) => {
      const b = { ...k, w, h };
      return b.x >= 0 && b.y >= 0 && ![...andere, ...belegt].some((o) =>
        Math.min(b.x + b.w, o.x + o.w) - Math.max(b.x, o.x) > 0.5 && Math.min(b.y + b.h, o.y + o.h) - Math.max(b.y, o.y) > 0.5);
    };
    const wahl = kandidaten.find(pruefen) ?? kandidaten[0];
    belegt.push({ ...wahl, w, h });
    return { ...wahl, innen: false };
  });
}
