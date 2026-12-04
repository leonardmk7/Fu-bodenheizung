// Erzeugt das Ergebnis-PDF direkt im Browser, ohne zusätzliche Bibliothek (A4, Helvetica).
// Bewusst klein gehalten: Text, Linien und Rechtecke reichen für Grundriss und Aufstellung.
import { anzahlSchleifen, knappInfo, formatM2, exakterWertFallsGerundet, MAX_FLAECHE_PRO_SCHLEIFE, KNAPPZONE } from './regel.js';
import { effektiveLagen, masse, farbeVon, aufhellen, beschriftungen } from './anordnung.js';

const A4_B = 595.28, A4_H = 841.89, RAND = 50;

// WinAnsi-Kodierung: Latin-1 passt bis auf wenige Sonderzeichen direkt
const SONDER = { '€': 0x80, '…': 0x85, '–': 0x96, '—': 0x97, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95 };
function kodieren(text) {
  let s = '';
  for (const ch of String(text)) {
    let c = SONDER[ch] ?? ch.codePointAt(0);
    if (c > 255) c = 63; // ?
    if (c === 40 || c === 41 || c === 92) s += '\\' + ch;
    else if (c < 32 || c > 126) s += '\\' + c.toString(8).padStart(3, '0');
    else s += ch;
  }
  return s;
}

// Ungefähre Helvetica-Breiten (1/1000 em) für rechtsbündige Zahlen
const BREITE = { ' ': 278, '.': 278, ',': 278, '(': 333, ')': 333, '²': 333, '×': 584, m: 833, '-': 333, i: 222, l: 222, t: 278, f: 278, r: 333, I: 278, j: 222 };
function textBreite(text, groesse, fett) {
  let w = 0;
  for (const ch of String(text)) w += (ch === 'm' && fett ? 889 : BREITE[ch]) ?? (/[A-ZÄÖÜMW]/.test(ch) ? 680 : 556);
  return (w / 1000) * groesse;
}

const farbe = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');

class Dokument {
  constructor() { this.seiten = [[]]; }
  get ops() { return this.seiten[this.seiten.length - 1]; }
  neueSeite() { this.seiten.push([]); }
  // y von oben gemessen
  text(x, y, str, { groesse = 11, fett = false, farbe: f = '#1b1d21', rechts = false } = {}) {
    const xx = rechts ? x - textBreite(str, groesse, fett) : x;
    this.ops.push(`BT ${farbe(f)} rg /${fett ? 'F2' : 'F1'} ${groesse} Tf ${xx.toFixed(2)} ${(A4_H - y).toFixed(2)} Td (${kodieren(str)}) Tj ET`);
  }
  rechteck(x, y, w, h, { fuellung, rand, staerke = 1 } = {}) {
    const r = `${x.toFixed(2)} ${(A4_H - y - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re`;
    const teile = [];
    if (fuellung) teile.push(`${farbe(fuellung)} rg`);
    if (rand) teile.push(`${farbe(rand)} RG ${staerke} w`);
    this.ops.push(`q ${teile.join(' ')} ${r} ${fuellung && rand ? 'B' : fuellung ? 'f' : 'S'} Q`);
  }
  linie(x1, y1, x2, y2, { rand = '#1b1d21', staerke = 1 } = {}) {
    this.ops.push(`q ${farbe(rand)} RG ${staerke} w ${x1.toFixed(2)} ${(A4_H - y1).toFixed(2)} m ${x2.toFixed(2)} ${(A4_H - y2).toFixed(2)} l S Q`);
  }
  // Zeilenumbruch nach ungefährer Breite
  absatz(x, y, str, breite, opts = {}) {
    const g = opts.groesse ?? 11;
    const woerter = String(str).split(' ');
    let zeile = '', yy = y;
    for (const w of woerter) {
      const probe = zeile ? `${zeile} ${w}` : w;
      if (textBreite(probe, g, opts.fett) > breite && zeile) { this.text(x, yy, zeile, opts); yy += g * 1.4; zeile = w; }
      else zeile = probe;
    }
    if (zeile) { this.text(x, yy, zeile, opts); yy += g * 1.4; }
    return yy;
  }
  alsBlob() {
    const obj = [];
    const n = this.seiten.length;
    // 1 Katalog, 2 Seiten, 3 F1, 4 F2, danach je Seite: Seite + Inhalt
    obj[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    const kids = this.seiten.map((_, i) => `${5 + i * 2} 0 R`).join(' ');
    obj[2] = `<< /Type /Pages /Kids [${kids}] /Count ${n} >>`;
    obj[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    obj[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    this.seiten.forEach((ops, i) => {
      const inhalt = ops.join('\n');
      obj[5 + i * 2] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4_B} ${A4_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`;
      obj[6 + i * 2] = `<< /Length ${inhalt.length} >>\nstream\n${inhalt}\nendstream`;
    });
    let out = '%PDF-1.4\n';
    const offsets = [];
    for (let i = 1; i < obj.length; i++) { offsets[i] = out.length; out += `${i} 0 obj\n${obj[i]}\nendobj\n`; }
    const xref = out.length;
    out += `xref\n0 ${obj.length}\n0000000000 65535 f \n`;
    for (let i = 1; i < obj.length; i++) out += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    out += `trailer\n<< /Size ${obj.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    return new Blob([out], { type: 'application/pdf' }); // reiner ASCII-Text, Längen stimmen
  }
}

export function pdfDateiname() {
  const d = new Date();
  const p = (v) => String(v).padStart(2, '0');
  return `Heizschleifen-Schaetzung_${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.pdf`;
}

// geschosse: [{ name, idx: [Indizes in eingaben], flaeche, n, knapp }] – bei einem Stockwerk optional
export function erstellePdf({ eingaben, teilflaechen, gesamt, geschosse }) {
  const doc = new Dokument();
  const mehrere = (geschosse?.length ?? 0) > 1;
  const gruppen = mehrere ? geschosse : [{ name: '', idx: eingaben.map((_, i) => i), flaeche: gesamt }];
  const n = mehrere ? geschosse.reduce((a, g) => a + g.n, 0) : anzahlSchleifen(gesamt);
  const exakt = mehrere ? null : exakterWertFallsGerundet(gesamt);
  const innen = A4_B - 2 * RAND;
  const UNTEN = A4_H - RAND; // ab hier neue Seite
  const datum = new Date().toLocaleDateString('de-CH', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const fmt = (v) => v.toLocaleString('de-CH', { maximumFractionDigits: 2 });
  const schleifen = (k) => `${k} ${k === 1 ? 'Heizschleife' : 'Heizschleifen'}`;
  let y;
  const platz = (hoehe) => { if (y + hoehe > UNTEN) { doc.neueSeite(); y = RAND + 20; } };

  // Kopf
  doc.text(RAND, RAND + 10, 'Haustechnik Muster AG', { groesse: 12, fett: true });
  doc.text(A4_B - RAND, RAND + 10, datum, { groesse: 11, farbe: '#5b5e64', rechts: true });
  doc.linie(RAND, RAND + 20, A4_B - RAND, RAND + 20, { rand: '#c4352a', staerke: 2.5 });
  y = RAND + 56;
  doc.text(RAND, y, 'Schätzung Fussbodenheizung', { groesse: 22, fett: true });
  y += 42;
  doc.text(RAND, y, schleifen(n), { groesse: 30, fett: true, farbe: '#c4352a' });
  y += 22;
  if (mehrere) {
    doc.text(RAND, y, `für insgesamt ${formatM2(gesamt)} m² auf ${geschosse.length} Stockwerken (jedes Stockwerk mit eigenen Heizschleifen):`, { groesse: 12 });
    y += 20;
    geschosse.forEach((g) => {
      doc.text(RAND + 10, y, g.name, { groesse: 11, fett: true });
      doc.text(RAND + 250, y, `${formatM2(g.flaeche)} m²`, { groesse: 11, rechts: true });
      doc.text(RAND + 270, y, `${schleifen(g.n)}${g.knapp ? '  (knapp)' : ''}`, { groesse: 11 });
      y += 16;
    });
    y += 2;
  } else {
    doc.text(RAND, y, `für insgesamt ${formatM2(gesamt)} m²${exakt ? ` (genau ${exakt} m²)` : ''}. Bis ${n * MAX_FLAECHE_PRO_SCHLEIFE} m² reichen ${n} ${n === 1 ? 'Schleife' : 'Schleifen'}.`, { groesse: 12 });
    y += 18;
  }

  // Knappe Ergebnisse
  const knappe = mehrere ? geschosse.filter((g) => g.knapp).map((g) => ({ name: g.name, k: g.knapp })) : (knappInfo(gesamt) ? [{ name: '', k: knappInfo(gesamt) }] : []);
  knappe.forEach(({ name, k }) => {
    const text = `${name ? `${name}: ` : ''}Knappes Ergebnis. Die Fläche liegt in der Knappzone um ${k.grenze} m² (${formatM2(k.grenze - KNAPPZONE)} bis ${formatM2(k.grenze + KNAPPZONE)} m²). Schon kleine Messabweichungen können die Anzahl Schleifen ändern. Bitte Abmessungen vor Ort prüfen.`;
    const hoehe = 14 + Math.ceil(textBreite(text, 10.5) / (innen - 20)) * 14.7;
    platz(hoehe + 10);
    doc.rechteck(RAND, y, innen, hoehe, { fuellung: '#fff3d6' });
    doc.absatz(RAND + 10, y + 16, text, innen - 20, { groesse: 10.5, farbe: '#7a4f00' });
    y += hoehe + 10;
  });
  y += 4;

  // Grundriss je Stockwerk
  gruppen.forEach((g) => {
    const teile = g.idx.map((i) => eingaben[i]);
    const lagen = effektiveLagen(teile);
    const ext = teile.map((t, i) => { const d = masse(t, lagen[i]); return { x2: lagen[i].x + d.w, y2: lagen[i].y + d.h }; });
    const weltB = Math.max(...ext.map((e) => e.x2), 1);
    const weltH = Math.max(...ext.map((e) => e.y2), 1);
    const s = Math.min(40, innen / weltB, (mehrere ? 230 : 300) / weltH);
    platz(weltH * s + 90);
    y += 8;
    doc.text(RAND, y, mehrere ? `${g.name} · Grundriss (massstäblich)` : 'Grundriss (massstäblich)', { groesse: 12, fett: true });
    y += 12;
    const rechtecke = teile.map((t, i) => {
      const d = masse(t, lagen[i]);
      return { x: lagen[i].x * s, y: lagen[i].y * s, w: d.w * s, h: d.h * s };
    });
    rechtecke.forEach((r, i) => {
      doc.rechteck(RAND + r.x, y + r.y, r.w, r.h, { fuellung: aufhellen(farbeVon(teile[i], g.idx[i])), rand: '#1b1d21', staerke: 1.2 });
    });
    const labels = beschriftungen(rechtecke, teile.map((t) => Math.max(
      textBreite(t.raum, 9, true), textBreite(`${fmt(t.laenge)} × ${fmt(t.breite)} m`, 8.5),
    )), 24);
    let unten = Math.max(...rechtecke.map((r) => r.y + r.h));
    teile.forEach((t, i) => {
      const b = labels[i];
      doc.text(RAND + b.x + 3, y + b.y + 10, t.raum, { groesse: 9, fett: true });
      doc.text(RAND + b.x + 3, y + b.y + 21, `${fmt(t.laenge)} × ${fmt(t.breite)} m`, { groesse: 8.5, farbe: '#5b5e64' });
      unten = Math.max(unten, b.y + 24);
    });
    y += unten + 24;
    doc.linie(RAND, y, RAND + s, y, { staerke: 2.5 });
    doc.text(RAND + s + 6, y + 3, '1 m', { groesse: 9, farbe: '#5b5e64' });
    y += 26;
  });

  // Aufstellung, bei mehreren Stockwerken gruppiert mit Zwischensumme
  const spalteMass = A4_B - RAND - 120, spalteFl = A4_B - RAND;
  const kopfzeile = () => {
    doc.text(RAND, y, 'Raum / Teilbereich', { groesse: 10, fett: true, farbe: '#5b5e64' });
    doc.text(spalteMass, y, 'Abmessungen', { groesse: 10, fett: true, farbe: '#5b5e64', rechts: true });
    doc.text(spalteFl, y, 'Fläche', { groesse: 10, fett: true, farbe: '#5b5e64', rechts: true });
    y += 8; doc.linie(RAND, y, A4_B - RAND, y, { rand: '#d9d7d2' }); y += 16;
  };
  platz(80);
  y += 4;
  kopfzeile();
  gruppen.forEach((g) => {
    if (mehrere) {
      if (y > UNTEN - 60) { doc.neueSeite(); y = RAND + 20; kopfzeile(); }
      doc.text(RAND, y, g.name, { groesse: 11, fett: true, farbe: '#c4352a' });
      y += 18;
    }
    g.idx.forEach((i) => {
      if (y > UNTEN - 40) { doc.neueSeite(); y = RAND + 20; kopfzeile(); }
      const e = eingaben[i];
      doc.text(RAND + (mehrere ? 10 : 0), y, e.raum, { groesse: 11 });
      doc.text(spalteMass, y, `${fmt(e.laenge)} m × ${fmt(e.breite)} m`, { groesse: 11, rechts: true });
      doc.text(spalteFl, y, `${formatM2(teilflaechen[i])} m²`, { groesse: 11, rechts: true });
      y += 8; doc.linie(RAND, y, A4_B - RAND, y, { rand: '#e6e4df', staerke: 0.6 }); y += 16;
    });
    if (mehrere) {
      doc.text(RAND + 10, y, `Summe ${g.name} · ${schleifen(g.n)}`, { groesse: 11, fett: true });
      doc.text(spalteFl, y, `${formatM2(g.flaeche)} m²`, { groesse: 11, fett: true, rechts: true });
      y += 22;
    }
  });
  platz(60);
  doc.linie(RAND, y - 10, A4_B - RAND, y - 10, { staerke: 1.5 });
  y += 4;
  doc.text(RAND, y, 'Gesamtfläche', { groesse: 11, fett: true });
  doc.text(spalteFl, y, `${formatM2(gesamt)} m²`, { groesse: 11, fett: true, rechts: true });
  y += 18;
  doc.text(RAND, y, 'Geschätzte Heizschleifen', { groesse: 11, fett: true });
  doc.text(spalteFl, y, String(n), { groesse: 11, fett: true, rechts: true });
  y += 30;

  platz(50);
  doc.absatz(RAND, y, `Regel: Eine Heizschleife deckt höchstens ${MAX_FLAECHE_PRO_SCHLEIFE} m². Massgeblich ist die Summe der Teilflächen; die Anzahl wird aufgerundet.${mehrere ? ' Das gilt für jedes Stockwerk einzeln, die Gesamtzahl ist die Summe der Stockwerke.' : ''} Unverbindliche Schätzung aus dem Online-Schätztool, die genaue Planung erfolgt vor Ort.`, innen, { groesse: 9.5, farbe: '#5b5e64' });

  return doc.alsBlob();
}
