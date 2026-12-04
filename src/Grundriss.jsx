import { useEffect, useRef, useState } from 'react';
import { masse, weltBreite, effektiveLagen, einrasten } from './anordnung.js';

const fmt = (v) => v.toLocaleString('de-CH', { maximumFractionDigits: 2 });

// Massstäblicher Grundriss. Räume lassen sich verschieben und um 90° drehen, aber nie in der Grösse ändern:
// die Grösse kommt ausschliesslich aus Länge × Breite.
export default function Grundriss({ teile, onLagen }) {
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
  const m = Math.min(56, (breitePx - 2) / weltBreite(gueltig));
  const breiteM = (breitePx - 2) / m; // Raster füllt immer die ganze Breite
  const lagen = effektiveLagen(gueltig, { breite: breiteM, zeilenAbstand: Math.max(1.2, 46 / m) })
    .map((l, i) => (temp && gueltig[i].id === temp.id ? temp.lage : l));
  const raeume = gueltig.map((t, i) => ({ t, l: lagen[i], ...masse(t, lagen[i]) }));
  const W = breitePx;
  const H = Math.max(200, ...raeume.map((r) => (r.l.y + r.h) * m + 56)) + 28;
  const ausgewaehlt = raeume.find((r) => r.t.id === auswahl);
  const angeordnet = gueltig.some((t) => t.lage);

  function alleLagen(ueberschreiben = {}) {
    return Object.fromEntries(raeume.map((r) => [r.t.id, ueberschreiben[r.t.id] ?? r.l]));
  }
  function setzen(id, lage) { onLagen(alleLagen({ [id]: lage })); }

  function drehen(r) {
    const cx = r.l.x + r.w / 2, cy = r.l.y + r.h / 2;
    const nw = r.h, nh = r.w;
    setzen(r.t.id, {
      gedreht: !r.l.gedreht,
      x: Math.min(Math.max(0, cx - nw / 2), Math.max(0, breiteM - nw)),
      y: Math.max(0, cy - nh / 2),
    });
  }

  function start(e, r) {
    if (e.button !== 0) return;
    e.preventDefault();
    setAuswahl(r.t.id);
    e.currentTarget.setPointerCapture(e.pointerId);
    zug.current = {
      r, px: e.clientX, py: e.clientY, bewegt: false,
      andere: raeume.filter((o) => o.t.id !== r.t.id).map((o) => ({ x: o.l.x, y: o.l.y, w: o.w, h: o.h })),
    };
  }
  function ziehen(e) {
    const z = zug.current;
    if (!z) return;
    const dx = (e.clientX - z.px) / m, dy = (e.clientY - z.py) / m;
    if (!z.bewegt && Math.hypot(e.clientX - z.px, e.clientY - z.py) < 3) return;
    z.bewegt = true;
    const pos = einrasten({ x: z.r.l.x + dx, y: z.r.l.y + dy }, { w: z.r.w, h: z.r.h }, z.andere, breiteM);
    setTemp({ id: z.r.t.id, lage: { ...z.r.l, ...pos } });
  }
  function ende() {
    const z = zug.current;
    zug.current = null;
    if (z?.bewegt && temp) setzen(temp.id, temp.lage);
    setTemp(null);
  }
  function taste(e, r) {
    const schritt = e.shiftKey ? 1 : 0.25;
    const d = { ArrowLeft: [-schritt, 0], ArrowRight: [schritt, 0], ArrowUp: [0, -schritt], ArrowDown: [0, schritt] }[e.key];
    if (d) {
      e.preventDefault();
      setzen(r.t.id, {
        ...r.l,
        x: Math.min(Math.max(0, r.l.x + d[0]), Math.max(0, breiteM - r.w)),
        y: Math.max(0, r.l.y + d[1]),
      });
    } else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      drehen(r);
    }
  }

  return (
    <figure className="grundriss" ref={box}>
      <figcaption>Ihre Räume im Grundriss (massstäblich)</figcaption>
      {!gueltig.length ? (
        <p className="klein leise">Sobald Länge und Breite eingetragen sind, erscheinen Ihre Räume hier massstäblich.</p>
      ) : (
        <>
          <div className="grundriss-leiste">
            <p className="klein leise">
              Ziehen Sie die Räume an ihren Platz, sie rasten an den Kanten der anderen Räume ein. Die Grösse bleibt immer gleich.
            </p>
            <div className="grundriss-knoepfe">
              <button type="button" className="sekundaer klein-knopf" disabled={!ausgewaehlt}
                onClick={() => ausgewaehlt && drehen(ausgewaehlt)}>
                <span aria-hidden="true">↻</span> {ausgewaehlt ? `${ausgewaehlt.t.raum} drehen` : 'Raum antippen zum Drehen'}
              </button>
              {angeordnet && (
                <button type="button" className="link" onClick={() => { onLagen(null); setAuswahl(null); }}>Automatisch anordnen</button>
              )}
            </div>
          </div>
          <svg ref={svgRef} width={W} height={H} viewBox={`-1 -1 ${W + 2} ${H}`}
            role="group" aria-label="Grundriss: Räume mit der Maus ziehen oder auswählen und mit den Pfeiltasten verschieben, R dreht."
            onPointerMove={ziehen} onPointerUp={ende} onPointerCancel={ende}
            onPointerDown={(e) => { if (e.target === svgRef.current || e.target.classList.contains('raster-flaeche')) setAuswahl(null); }}>
            <defs>
              <pattern id="raster-1m" width={m} height={m} patternUnits="userSpaceOnUse">
                <path d={`M ${m} 0 L 0 0 0 ${m}`} fill="none" className="raster-linie" />
              </pattern>
            </defs>
            <rect className="raster-flaeche" x="0" y="0" width={breiteM * m} height={H - 30} fill="url(#raster-1m)" />
            {raeume.map((r) => {
              const x = r.l.x * m, y = r.l.y * m, w = Math.max(6, r.w * m), h = Math.max(6, r.h * m);
              const innen = w >= 96 && h >= 46;
              const tx = innen ? x + 8 : x, ty = innen ? y + 20 : y + h + 17;
              const aktiv = r.t.id === auswahl;
              return (
                <g key={r.t.id} className={`raum${aktiv ? ' aktiv' : ''}${temp?.id === r.t.id ? ' zieht' : ''}`}
                  tabIndex={0} role="button"
                  aria-label={`${r.t.raum}, ${fmt(r.t.laenge)} mal ${fmt(r.t.breite)} Meter${r.l.gedreht ? ', gedreht' : ''}. Pfeiltasten verschieben, R dreht.`}
                  onPointerDown={(e) => start(e, r)} onFocus={() => setAuswahl(r.t.id)} onKeyDown={(e) => taste(e, r)}>
                  <rect x={x} y={y} width={w} height={h} className="raum-flaeche" />
                  <rect x={x} y={y} width={w} height={h} className="raum-rand" />
                  <text x={tx} y={ty} className="raum-name">{r.t.raum}</text>
                  <text x={tx} y={ty + 17} className="raum-mass">{fmt(r.t.laenge)} × {fmt(r.t.breite)} m</text>
                  {aktiv && (
                    <g className="dreh-griff" role="presentation"
                      onPointerDown={(e) => { e.stopPropagation(); e.preventDefault(); drehen(r); }}>
                      <circle cx={x + w} cy={y} r="14" />
                      <path d={`M ${x + w - 5} ${y - 3} a 6 6 0 1 1 1 6`} />
                      <path d={`M ${x + w - 8} ${y - 6} l 3 3.5 l 3.5 -3`} />
                    </g>
                  )}
                </g>
              );
            })}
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
