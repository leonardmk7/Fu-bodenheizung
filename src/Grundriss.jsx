import { useEffect, useId, useRef, useState } from 'react';
import { masse, weltBreite, effektiveLagen, einrasten, normalisieren, beschriftungen, FARBEN } from './anordnung.js';

const fmt = (v) => v.toLocaleString('de-CH', { maximumFractionDigits: 2 });

let messKontext = null;
function textBreite(text, font) {
  messKontext ??= document.createElement('canvas').getContext('2d');
  messKontext.font = font;
  return messKontext.measureText(text).width;
}

// Massstäblicher Grundriss. Räume lassen sich verschieben und um 90° drehen, aber nie in der Grösse ändern:
// die Grösse kommt ausschliesslich aus Länge × Breite.
export default function Grundriss({ teile, onLagen, onFarbe, eingebettet = false, titel }) {
  const musterId = `raster-${useId().replace(/:/g, '')}`; // je Grundriss eigenes Raster (eigener Massstab)
  const box = useRef(null);
  const svgRef = useRef(null);
  const zug = useRef(null);
  const [breitePx, setBreitePx] = useState(680);
  const [auswahl, setAuswahl] = useState(null);
  const [temp, setTemp] = useState(null); // Lage während des Ziehens

  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setBreitePx(Math.max(240, e.contentRect.width)));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  const gueltig = teile.filter((t) => t.laenge > 0 && t.breite > 0);
  const fehlend = teile.length - gueltig.length;
  // Massstab passt sich dem Plan an. Während des Ziehens bleibt er fest, sonst springt der Raum unter der Maus.
  const mPlan = Math.min(56, (breitePx - 2) / weltBreite(gueltig));
  const m = temp?.m ?? mPlan;
  const breiteM = (breitePx - 2) / mPlan; // Raster füllt immer die ganze Breite
  const roh = effektiveLagen(gueltig, { breite: breiteM, zeilenAbstand: Math.max(1.2, 46 / m) })
    .map((l, i) => (temp && gueltig[i].id === temp.id ? temp.lage : l));
  // Während des Ziehens darf ein Raum links/oben über den Rand: alles entsprechend nach rechts/unten versetzen
  const ox = Math.max(0, -Math.min(0, ...roh.map((l) => l.x)));
  const oy = Math.max(0, -Math.min(0, ...roh.map((l) => l.y)));
  const lagen = roh.map((l) => ({ ...l, x: l.x + ox, y: l.y + oy }));
  const raeume = gueltig.map((t, i) => ({ t, l: lagen[i], ...masse(t, lagen[i]) }));
  const W = Math.max(breitePx, ...raeume.map((r) => (r.l.x + r.w) * m + 2));
  const H = Math.max(200, ...raeume.map((r) => (r.l.y + r.h) * m + 56)) + 28;
  const bearbeitbar = !!onLagen; // ohne onLagen nur Ansicht (z. B. im Ergebnis)
  const ausgewaehlt = bearbeitbar ? raeume.find((r) => r.t.id === auswahl) : null;
  const angeordnet = gueltig.some((t) => t.lage);
  const pxRechtecke = raeume.map((r) => ({ x: r.l.x * m, y: r.l.y * m, w: Math.max(6, r.w * m), h: Math.max(6, r.h * m) }));
  const labels = beschriftungen(pxRechtecke, raeume.map((r) => Math.max(
    textBreite(r.t.raum, '600 15px Archivo, system-ui, sans-serif'),
    textBreite(`${fmt(r.t.laenge)} × ${fmt(r.t.breite)} m`, '14px Archivo, system-ui, sans-serif'),
  )));

  function alleLagen(ueberschreiben = {}) {
    return Object.fromEntries(raeume.map((r) => [r.t.id, ueberschreiben[r.t.id] ?? r.l]));
  }
  function setzen(id, lage) { onLagen(normalisieren(alleLagen({ [id]: lage }))); }

  function drehen(r) {
    const cx = r.l.x + r.w / 2, cy = r.l.y + r.h / 2;
    const nw = r.h, nh = r.w;
    setzen(r.t.id, {
      gedreht: !r.l.gedreht,
      x: cx - nw / 2,
      y: cy - nh / 2,
    });
  }

  function start(e, r) {
    if (e.button !== 0) return;
    e.preventDefault();
    setAuswahl(r.t.id);
    e.currentTarget.setPointerCapture(e.pointerId);
    zug.current = {
      r, px: e.clientX, py: e.clientY, bewegt: false, m,
      andere: raeume.filter((o) => o.t.id !== r.t.id).map((o) => ({ x: o.l.x, y: o.l.y, w: o.w, h: o.h })),
    };
  }
  function ziehen(e) {
    const z = zug.current;
    if (!z) return;
    const dx = (e.clientX - z.px) / z.m, dy = (e.clientY - z.py) / z.m;
    if (!z.bewegt && Math.hypot(e.clientX - z.px, e.clientY - z.py) < 3) return;
    z.bewegt = true;
    const pos = einrasten({ x: z.r.l.x + dx, y: z.r.l.y + dy }, { w: z.r.w, h: z.r.h }, z.andere);
    setTemp({ id: z.r.t.id, lage: { ...z.r.l, ...pos }, m: z.m });
  }
  function ende() {
    const z = zug.current;
    zug.current = null;
    // raeume enthält die gezogene Lage schon (samt Versatz) – alles zusammen normalisiert speichern
    if (z?.bewegt && temp) onLagen(normalisieren(alleLagen()));
    setTemp(null);
  }
  function taste(e, r) {
    const schritt = e.shiftKey ? 1 : 0.25;
    const d = { ArrowLeft: [-schritt, 0], ArrowRight: [schritt, 0], ArrowUp: [0, -schritt], ArrowDown: [0, schritt] }[e.key];
    if (d) {
      e.preventDefault();
      setzen(r.t.id, { ...r.l, x: r.l.x + d[0], y: r.l.y + d[1] });
    } else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      drehen(r);
    }
  }

  return (
    <figure className={`grundriss${eingebettet ? ' eingebettet' : ''}`} ref={box}>
      <figcaption>{titel
        ? <>{titel} <span className="figcaption-zusatz">· Grundriss (massstäblich)</span></>
        : eingebettet ? 'Grundriss (massstäblich)' : 'Ihre Räume im Grundriss (massstäblich)'}</figcaption>
      {!gueltig.length ? (
        <p className="klein leise">Sobald Länge und Breite eingetragen sind, erscheinen Ihre Räume hier massstäblich.</p>
      ) : (
        <>
          {bearbeitbar && <div className="grundriss-leiste">
            <p className="klein leise">
              Ziehen Sie die Räume an ihren Platz, sie rasten an den Kanten der anderen Räume ein. Die Grösse bleibt immer gleich.
            </p>
            {/* Leiste immer gleich hoch: Auswählen darf den Grundriss nicht verschieben, sonst verfehlt der nächste Klick den Raum */}
            <div className="grundriss-knoepfe">
              <button type="button" className="sekundaer klein-knopf" disabled={!ausgewaehlt}
                aria-label={ausgewaehlt ? `${ausgewaehlt.t.raum} drehen` : 'Drehen: zuerst einen Raum antippen'}
                onClick={() => ausgewaehlt && drehen(ausgewaehlt)}>
                <span aria-hidden="true">↻</span> Drehen
              </button>
              {onFarbe && (
                <div className="farbwahl" role="radiogroup" aria-label={ausgewaehlt ? `Farbe für ${ausgewaehlt.t.raum}` : 'Farbe: zuerst einen Raum antippen'}>
                  {FARBEN.map((f) => (
                    <button key={f.wert} type="button" role="radio" disabled={!ausgewaehlt}
                      aria-checked={ausgewaehlt?.t.farbe === f.wert}
                      aria-label={f.name} title={f.name} className="farbe" style={{ '--farbe': f.wert }}
                      onClick={() => ausgewaehlt && onFarbe(ausgewaehlt.t.id, f.wert)} />
                  ))}
                </div>
              )}
              <span className="klein leise auswahl-name">{ausgewaehlt ? `Ausgewählt: ${ausgewaehlt.t.raum}` : 'Raum antippen, um ihn zu drehen oder zu färben'}</span>
              <button type="button" className="sekundaer klein-knopf" disabled={!angeordnet}
                onClick={() => { onLagen(Object.fromEntries(gueltig.map((t) => [t.id, null]))); setAuswahl(null); }}>Automatisch anordnen</button>
            </div>
          </div>}
          <svg ref={svgRef} width={W} height={H} viewBox={`-1 -1 ${W + 2} ${H}`}
            role={bearbeitbar ? 'group' : 'img'}
            aria-label={bearbeitbar
              ? 'Grundriss: Räume mit der Maus ziehen oder auswählen und mit den Pfeiltasten verschieben, R dreht.'
              : `Grundriss: ${raeume.map((r) => `${r.t.raum} ${fmt(r.t.laenge)} mal ${fmt(r.t.breite)} Meter`).join(', ')}`}
            className={bearbeitbar ? 'bearbeitbar' : undefined}
            onPointerMove={ziehen} onPointerUp={ende} onPointerCancel={ende}
            onPointerDown={(e) => { if (e.target === svgRef.current || e.target.classList.contains('raster-flaeche')) setAuswahl(null); }}>
            <defs>
              <pattern id={musterId} width={m} height={m} patternUnits="userSpaceOnUse">
                <path d={`M ${m} 0 L 0 0 0 ${m}`} fill="none" className="raster-linie" />
              </pattern>
            </defs>
            <rect className="raster-flaeche" x="0" y="0" width={W} height={H - 30} fill={`url(#${musterId})`} />
            {raeume.map((r, i) => {
              const { x, y, w, h } = pxRechtecke[i];
              const aktiv = r.t.id === auswahl;
              return (
                <g key={r.t.id} className={`raum${aktiv ? ' aktiv' : ''}${temp?.id === r.t.id ? ' zieht' : ''}`}
                  style={{ '--farbe': r.t.farbe }}
                  tabIndex={bearbeitbar ? 0 : undefined} role={bearbeitbar ? 'button' : undefined}
                  aria-label={`${r.t.raum}, ${fmt(r.t.laenge)} mal ${fmt(r.t.breite)} Meter${r.l.gedreht ? ', gedreht' : ''}. Pfeiltasten verschieben, R dreht.`}
                  onPointerDown={bearbeitbar ? (e) => start(e, r) : undefined}
                  onFocus={bearbeitbar ? () => setAuswahl(r.t.id) : undefined}
                  onKeyDown={bearbeitbar ? (e) => taste(e, r) : undefined}>
                  <rect x={x} y={y} width={w} height={h} className="raum-flaeche" />
                  <rect x={x} y={y} width={w} height={h} className="raum-rand" />
                </g>
              );
            })}
            {/* Beschriftungen zuletzt: liegen immer über allen Räumen und weichen ihnen aus */}
            {raeume.map((r, i) => {
              const b = labels[i];
              return (
                <g key={`b${r.t.id}`} className={`beschriftung${b.innen ? '' : ' aussen'}`} aria-hidden="true">
                  <text x={b.x + 4} y={b.y + 15} className="raum-name">{r.t.raum}</text>
                  <text x={b.x + 4} y={b.y + 32} className="raum-mass">{fmt(r.t.laenge)} × {fmt(r.t.breite)} m</text>
                </g>
              );
            })}
            {ausgewaehlt && (() => {
              const { x, y, w } = pxRechtecke[raeume.indexOf(ausgewaehlt)];
              return (
                <g className="dreh-griff" role="presentation"
                  onPointerDown={(e) => { e.stopPropagation(); e.preventDefault(); drehen(ausgewaehlt); }}>
                  <circle cx={x + w} cy={y} r="14" />
                  {/* Dreh-Pfeil (24er-Raster, auf 14 px verkleinert) */}
                  <g transform={`translate(${x + w - 7} ${y - 7}) scale(0.5833)`}>
                    <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
                    <path d="M21 3v5h-5" />
                  </g>
                </g>
              );
            })()}
            <g transform={`translate(0 ${H - 10})`}>
              <line x1="0" x2={Math.max(m, 2)} y1="0" y2="0" className="massstab" />
              <text x={Math.max(m, 2) + 6} y="4" className="raum-mass">1 m</text>
            </g>
          </svg>
        </>
      )}
      {fehlend > 0 && gueltig.length > 0 && (
        <p className="klein leise">{fehlend === 1 ? 'Eine Teilfläche wird' : `${fehlend} Teilflächen werden`} angezeigt, sobald Länge und Breite gültig sind.</p>
      )}
    </figure>
  );
}
