import { useEffect, useRef, useState } from 'react';
import { berechneFlaeche, STANDARD_KONFIG, API_URL } from './api.js';
import {
  anzahlSchleifen, knappInfo, formatM2, exakterWertFallsGerundet, pruefeMass,
  MAX_FLAECHE_PRO_SCHLEIFE, KNAPPZONE,
} from './regel.js';
import Grundriss from './Grundriss.jsx';
import { farbeVon, naechsteFarbe } from './anordnung.js';
import { erstellePdf, pdfDateiname } from './pdf.js';

const SCHRITTE = ['Maße erfassen', 'Anordnen', 'Ergebnis'];
const RAUM_VORSCHLAEGE = ['Wohnzimmer', 'Flur', 'Essbereich', 'Küche', 'Bad', 'Schlafzimmer'];

// Testmodus: Pflichtfälle aus dem Fallsteckbrief per Klick laden (für Demo und Evaluation)
const TESTFAELLE = [
  { name: 'Normalfall (18.5 m²)', zeilen: [['Wohnzimmer', '4.5', '3.0'], ['Flur', '4.0', '1.25']] },
  { name: 'Exakter Grenzwert (12.0 m²)', zeilen: [['Wohnzimmer', '4.0', '2.5'], ['Flur', '2.0', '1.0']] },
  { name: 'Knapp darüber (12.3 m²)', zeilen: [['Wohnzimmer', '4.0', '2.5'], ['Flur', '2.0', '1.15']] },
  { name: 'Knapp darunter (11.6 m²)', zeilen: [['Wohnzimmer', '4.0', '2.5'], ['Flur', '2.0', '0.8']] },
  { name: 'Rundung (11.988 m²)', zeilen: [['Wohnzimmer', '3.33', '3.6']] },
  { name: 'Rundung (12.04 m²)', zeilen: [['Wohnzimmer', '4.3', '2.8']] },
  { name: 'Ungültige Eingabe', zeilen: [['Wohnzimmer', '4.5', '3.0'], ['Flur', '4.0', '-1.25']] },
  { name: 'Grosse Fläche (105 m²)', zeilen: [['Wohnzimmer', '15', '7']] },
  { name: 'Ausserhalb 0.25–20 m', zeilen: [['Wohnzimmer', '0.2', '3.0'], ['Flur', '25', '1.25']] },
  { name: 'Zwei Stockwerke', stockwerke: ['Erdgeschoss', '1. Obergeschoss'],
    zeilen: [['Wohnzimmer', '4.5', '3.0', 0], ['Flur', '4.0', '1.25', 0], ['Schlafzimmer', '4.0', '3.5', 1], ['Bad', '2.5', '2.0', 1]] },
];

// Stockwerke: Jedes bekommt eigene Heizschleifen, weil ein Rohr nicht von einem Stockwerk ins andere führt.
// In der Auswahl stehen sie wie im Haus: oben das Dachgeschoss, unten die Untergeschosse.
const STOCKWERK_NAMEN = ['Dachgeschoss', '5. Obergeschoss', '4. Obergeschoss', '3. Obergeschoss', '2. Obergeschoss',
  '1. Obergeschoss', 'Erdgeschoss', '1. Untergeschoss', '2. Untergeschoss', '3. Untergeschoss'];
// Reihenfolge für «Weiteres Stockwerk hinzufügen»: vom Erdgeschoss aufwärts, danach abwärts
const STOCKWERK_REIHENFOLGE = ['Erdgeschoss', '1. Obergeschoss', '2. Obergeschoss', '3. Obergeschoss', '4. Obergeschoss',
  '5. Obergeschoss', 'Dachgeschoss', '1. Untergeschoss', '2. Untergeschoss', '3. Untergeschoss'];
// Früher gespeichertes «Untergeschoss» heisst jetzt «1. Untergeschoss»
const alterName = (n) => (n === 'Untergeschoss' ? '1. Untergeschoss' : n);

// Eindeutige Zeilen-IDs, auch wenn das Modul neu geladen wird (Hot Reload) und die Zeilen im Zustand bleiben.
// Ein einfacher Zähler ab 1 hätte dann doppelte IDs erzeugt: zwei Zeilen hätten sich gemeinsam geändert
// und im Grundriss hätte sich der falsche Raum verschoben.
let zaehler = 0;
const neueId = () => `z${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}${zaehler++}`;
const neueZeile = (raum = '', laenge = '', breite = '', lage = null, farbe = null, stockwerk = null) => ({
  id: neueId(), raum, laenge, breite, lage, farbe, stockwerk, eigen: !!raum && !RAUM_VORSCHLAEGE.includes(raum),
});
const neuesStockwerk = (name) => ({ id: neueId(), name });
// Nächster freier Name; jenseits der Liste geht es mit «6. Obergeschoss», «7. Obergeschoss» … weiter
function naechsterStockwerkName(vorhanden) {
  const frei = STOCKWERK_REIHENFOLGE.find((n) => !vorhanden.includes(n));
  if (frei) return frei;
  let k = 6;
  while (vorhanden.includes(`${k}. Obergeschoss`)) k++;
  return `${k}. Obergeschoss`;
}
// Leerer eigener Name → «Stockwerk 3» als Anzeige
const mitAnzeigenamen = (stockwerke) => stockwerke.map((s, i) => ({ ...s, name: s.name.trim() || `Stockwerk ${i + 1}` }));
const ANDERE = '__andere';
function ausTestfall(f) {
  const stockwerke = (f.stockwerke ?? ['Erdgeschoss']).map(neuesStockwerk);
  const zeilen = f.zeilen.map(([r, l, b, sw = 0]) => neueZeile(r, l, b, null, null, stockwerke[sw].id));
  return { stockwerke, zeilen };
}

function laden(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; }
}
function speichern(key, wert) {
  try { localStorage.setItem(key, JSON.stringify(wert)); } catch { /* ohne Speicher weiter */ }
}

export default function App() {
  const [schritt, setSchritt] = useState(0);
  // Gespeichert wird je Zeile der Index ihres Stockwerks (IDs entstehen bei jedem Laden neu)
  const [start] = useState(() => {
    const namen = laden('hs-stockwerke', null);
    const stockwerke = (Array.isArray(namen) && namen.length ? namen.map(alterName) : ['Erdgeschoss']).map(neuesStockwerk);
    const gespeichert = laden('hs-zeilen', null);
    const zeilen = Array.isArray(gespeichert) && gespeichert.length
      ? gespeichert.map((z) => neueZeile(z.raum, z.laenge, z.breite, z.lage ?? null, z.farbe ?? null,
        (stockwerke[z.sw] ?? stockwerke[0]).id))
      : [neueZeile('Wohnzimmer', '', '', null, null, stockwerke[0].id), neueZeile('Flur', '', '', null, null, stockwerke[0].id)];
    return { stockwerke, zeilen };
  });
  const [stockwerke, setStockwerke] = useState(start.stockwerke);
  const [zeilen, setZeilen] = useState(start.zeilen);
  const [beruehrt, setBeruehrt] = useState({});
  const [alleZeigen, setAlleZeigen] = useState(false);
  const [laedt, setLaedt] = useState(false);
  const [apiFehler, setApiFehler] = useState(null);
  const [ergebnis, setErgebnis] = useState(null);
  const [entfernt, setEntfernt] = useState(null);
  const [konfig, setKonfig] = useState(() => {
    const { url } = laden('hs-konfig', {});
    const k = { ...STANDARD_KONFIG, ...(url ? { url } : {}) };
    if (!k.url || k.url === 'http://localhost:8080/api/flaeche') k.url = API_URL;
    return k;
  });
  const [testmodus, setTestmodus] = useState(false);
  const fokusNach = useRef(null);
  const ueberschrift = useRef(null);
  const ersterRender = useRef(true);

  useEffect(() => {
    speichern('hs-stockwerke', stockwerke.map((s) => s.name));
    speichern('hs-zeilen', zeilen.map(({ raum, laenge, breite, lage, farbe, stockwerk }) => ({
      raum, laenge, breite, lage, farbe, sw: Math.max(0, stockwerke.findIndex((s) => s.id === stockwerk)),
    })));
  }, [zeilen, stockwerke]);
  useEffect(() => speichern('hs-konfig', konfig), [konfig]);
  useEffect(() => {
    if (ersterRender.current) { ersterRender.current = false; return; }
    ueberschrift.current?.focus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [schritt]);
  useEffect(() => {
    if (fokusNach.current) { document.getElementById(fokusNach.current)?.focus(); fokusNach.current = null; }
  });
  useEffect(() => {
    if (!entfernt) return;
    const t = setTimeout(() => setEntfernt(null), 8000);
    return () => clearTimeout(t);
  }, [entfernt]);

  const pruefung = zeilen.map((z) => ({
    raum: { fehler: z.raum.trim() ? null : (z.eigen ? 'Bitte geben Sie eine Bezeichnung ein.' : 'Bitte wählen Sie einen Raum.') },
    laenge: pruefeMass(z.laenge, 'Länge'),
    breite: pruefeMass(z.breite, 'Breite'),
  }));
  const allesGueltig = pruefung.every((p) => !p.raum.fehler && !p.laenge.fehler && !p.breite.fehler);
  const zeigeFehler = (id, feld) => alleZeigen || beruehrt[`${id}-${feld}`];
  const teile = zeilen.map((z, i) => ({
    id: z.id, raum: z.raum.trim() || `Teilfläche ${i + 1}`,
    laenge: pruefung[i].laenge.wert, breite: pruefung[i].breite.wert, lage: z.lage,
    farbe: farbeVon(z, i), // ohne eigene Wahl automatisch eine andere Farbe je Raum
    stockwerk: z.stockwerk,
  }));

  function aendern(id, feld, wert) {
    setZeilen((zs) => zs.map((z) => (z.id === id ? { ...z, [feld]: wert } : z)));
    setApiFehler(null);
  }
  // lagen: { [id]: lage } – nur die genannten Räume ändern sich; null als Lage = wieder automatisch anordnen
  function lagenSetzen(lagen) {
    setZeilen((zs) => zs.map((z) => (z.id in lagen ? { ...z, lage: lagen[z.id] } : z)));
  }
  function farbeSetzen(id, farbe) {
    setZeilen((zs) => zs.map((z) => (z.id === id ? { ...z, farbe } : z)));
  }
  // Zeilen bleiben nach Stockwerk gruppiert: ein neuer Raum kommt hinter den letzten seines Stockwerks
  function hinzufuegen(stockwerkId) {
    const z = neueZeile('', '', '', null, naechsteFarbe(teile.map((t) => t.farbe)), stockwerkId);
    setZeilen((zs) => {
      const letzter = zs.map((x) => x.stockwerk).lastIndexOf(stockwerkId);
      const neu = [...zs];
      neu.splice(letzter === -1 ? neu.length : letzter + 1, 0, z);
      return neu;
    });
    fokusNach.current = `raum-${z.id}`;
  }
  function entfernen(index) {
    const zeile = zeilen[index];
    setEntfernt({
      text: `«${zeile.raum || 'Teilfläche'}» entfernt.`,
      zurueck: () => setZeilen((zs) => { const neu = [...zs]; neu.splice(index, 0, zeile); return neu; }),
      fokus: `raum-${zeile.id}`,
    });
    setZeilen((zs) => zs.filter((_, i) => i !== index));
  }
  function stockwerkHinzufuegen() {
    const sw = neuesStockwerk(naechsterStockwerkName(stockwerke.map((s) => s.name)));
    const z = neueZeile('', '', '', null, naechsteFarbe(teile.map((t) => t.farbe)), sw.id);
    setStockwerke((ss) => [...ss, sw]);
    setZeilen((zs) => [...zs, z]);
    fokusNach.current = `raum-${z.id}`;
  }
  function stockwerkUmbenennen(id, name) {
    setStockwerke((ss) => ss.map((s) => (s.id === id ? { ...s, name } : s)));
  }
  function stockwerkEntfernen(id) {
    const vorher = { stockwerke, zeilen };
    const sw = stockwerke.find((s) => s.id === id);
    setEntfernt({
      text: `«${sw.name}» mit ${zeilen.filter((z) => z.stockwerk === id).length} Räumen entfernt.`,
      zurueck: () => { setStockwerke(vorher.stockwerke); setZeilen(vorher.zeilen); },
      fokus: `stockwerk-${id}`,
    });
    setStockwerke((ss) => ss.filter((s) => s.id !== id));
    setZeilen((zs) => zs.filter((z) => z.stockwerk !== id));
  }
  function rueckgaengig() {
    if (!entfernt) return;
    entfernt.zurueck();
    fokusNach.current = entfernt.fokus;
    setEntfernt(null);
  }

  // Maße prüfen; bei Fehlern zurück zu Schritt 1 und auf das erste fehlerhafte Feld
  function masseOk() {
    setAlleZeigen(true);
    if (allesGueltig) return true;
    setSchritt(0);
    const i = pruefung.findIndex((p) => p.raum.fehler || p.laenge.fehler || p.breite.fehler);
    const p = pruefung[i], z = zeilen[i];
    fokusNach.current = p.raum.fehler ? `${z.eigen ? 'raum-text' : 'raum'}-${z.id}` : `${p.laenge.fehler ? 'laenge' : 'breite'}-${z.id}`;
    setZeilen((zs) => [...zs]);
    return false;
  }
  function zumAnordnen(e) {
    e?.preventDefault();
    if (masseOk()) { setApiFehler(null); setSchritt(1); }
  }

  async function berechnen(e) {
    e?.preventDefault();
    if (!masseOk()) return;
    const eingaben = teile.map(({ id, raum, laenge, breite, stockwerk }) => ({ id, raum, laenge, breite, stockwerk }));
    setLaedt(true);
    setApiFehler(null);
    try {
      const antwort = await berechneFlaeche(eingaben, konfig);
      setErgebnis({ eingaben, stockwerke: mitAnzeigenamen(stockwerke), ...antwort });
      setSchritt(2);
    } catch (err) {
      setSchritt(1);
      setApiFehler(err.art || 'nicht-erreichbar');
    } finally {
      setLaedt(false);
    }
  }

  function zuSchritt(i) {
    if (i === schritt || laedt) return;
    if (i === 0) setSchritt(0);
    else if (i === 1) zumAnordnen();
    else berechnen(); // Ergebnis immer aus den aktuellen Eingaben
  }
  function testfallLaden(f) {
    const t = ausTestfall(f);
    setStockwerke(t.stockwerke); setZeilen(t.zeilen); setBeruehrt({}); setAlleZeigen(false); setApiFehler(null); setSchritt(0);
  }

  return (
    <div className="app">
      <header className="kopf">
        <div className="kopf-innen">
          <a className="logo" href="#" onClick={(e) => { e.preventDefault(); zuSchritt(0); }}>
            <Logo />
            <span className="logo-text">
              <strong>Haustechnik Muster AG</strong>
              <span>Heizschleifenrechner</span>
            </span>
          </a>
          <nav className="schritte" aria-label="Schritte">
            <ol>
              {SCHRITTE.map((s, i) => (
                <li key={s}>
                  <button type="button" className={i === schritt ? 'aktiv' : i < schritt ? 'erledigt' : ''}
                    aria-current={i === schritt ? 'step' : undefined} onClick={() => zuSchritt(i)}>
                    <span className="nr" aria-hidden="true">{i < schritt
                      ? <svg viewBox="0 0 16 16" width="24" height="24"><path d="M2.5 8.5l3.6 3.6L13.8 4.2" /></svg>
                      : i + 1}</span>
                    <span>{s}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        </div>
      </header>

      <main className="inhalt">
        {schritt === 0 && (
          <Erfassen
            fokusSetzen={(id) => { fokusNach.current = id; }}
            zeilen={zeilen} stockwerke={stockwerke} pruefung={pruefung} zeigeFehler={zeigeFehler}
            onAendern={aendern} onBlur={(k) => setBeruehrt((b) => ({ ...b, [k]: true }))}
            onHinzufuegen={hinzufuegen} onEntfernen={entfernen} onWeiter={zumAnordnen}
            onStockwerkNeu={stockwerkHinzufuegen} onStockwerkName={stockwerkUmbenennen} onStockwerkEntfernen={stockwerkEntfernen}
            ueberschrift={ueberschrift}
          />
        )}
        {schritt === 1 && (
          <Anordnen teile={teile} stockwerke={mitAnzeigenamen(stockwerke)} laedt={laedt} apiFehler={apiFehler} onLagen={lagenSetzen} onFarbe={farbeSetzen}
            onBerechnen={berechnen} onZurueck={() => setSchritt(0)} ueberschrift={ueberschrift} />
        )}
        {schritt === 2 && ergebnis && (
          <Ergebnis ergebnis={ergebnis} teile={teile} ueberschrift={ueberschrift}
            onZurueck={() => setSchritt(1)} />
        )}
      </main>

      {entfernt && (
        <div className="toast" role="status">
          <span>{entfernt.text}</span>
          <button type="button" className="link" onClick={rueckgaengig}>Rückgängig</button>
        </div>
      )}

      <footer className="fuss">
        <p>Unverbindliche Schätzung nach der Regel «1 Heizschleife deckt höchstens 12 m²». Die genaue Planung macht der Betrieb vor Ort.</p>
        <button type="button" className="link klein" aria-expanded={testmodus} onClick={() => setTestmodus((t) => !t)}>
          {testmodus ? 'Testmodus schliessen' : 'Testmodus'}
        </button>
        {testmodus && (
          <section className="testmodus" aria-label="Testmodus">
            <p className="klein">Für Demo und Usability-Tests: Pflichtfälle laden. API-Fehler testen: <code>docker stop mathapi</code>.</p>
            <div className="chips">
              {TESTFAELLE.map((f) => <button type="button" key={f.name} className="chip" onClick={() => testfallLaden(f)}>{f.name}</button>)}
            </div>
            <div className="api-wahl">
              <label className="feld">
                <span>API-URL</span>
                <input type="text" value={konfig.url} onChange={(e) => setKonfig((k) => ({ ...k, url: e.target.value }))} />
              </label>
            </div>
          </section>
        )}
      </footer>
    </div>
  );
}

function Logo() {
  return (
    <svg className="logo-zeichen" viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
      <rect width="40" height="40" rx="9" />
      <path d="M10 11 H30 V17 H10 V23 H30 V29 H14" />
    </svg>
  );
}

function Erfassen({ fokusSetzen, zeilen, stockwerke, pruefung, zeigeFehler, onAendern, onBlur, onHinzufuegen, onEntfernen, onWeiter, onStockwerkNeu, onStockwerkName, onStockwerkEntfernen, ueberschrift }) {
  const fehlerZahl = pruefung.filter((p, i) => (p.raum.fehler && zeigeFehler(zeilen[i].id, 'raum')) || (p.laenge.fehler && zeigeFehler(zeilen[i].id, 'laenge')) || (p.breite.fehler && zeigeFehler(zeilen[i].id, 'breite'))).length;
  return (
    <form onSubmit={onWeiter} noValidate>
      <h1 tabIndex={-1} ref={ueberschrift}>Heizschleifenrechner</h1>

      <div className="definition">
        <h3>Was ist eine Heizschleife?</h3>
        <p>Eine Heizschleife ist ein Rohr, das in Schlaufen im Boden verlegt wird. Warmes Wasser fliesst hindurch und wärmt den Boden darüber. Eine Heizschleife kann höchstens 12 m² Boden beheizen. Für grössere Flächen braucht es mehrere Heizschleifen.</p>
      </div>

      <h2>Räume und Teilbereiche erfassen</h2>
      <p className="lead">Geben Sie für jeden Raum Länge und Breite in Metern ein (je 0.25 bis 20 m). Ist ein Raum nicht rechteckig, teilen Sie ihn in Rechtecke auf.</p>

      <details className="hilfe aufklapp">
        <summary>
          <span className="hilfe-icon" aria-hidden="true">?</span>
          <span className="hilfe-titel">Mein Raum ist L-förmig – wie gebe ich ihn ein?</span>
          <span className="hilfe-hinweis" aria-hidden="true"><span className="zu">Anleitung anzeigen</span><span className="auf">Schliessen</span> <span className="pfeil">▾</span></span>
        </summary>
        <div className="hilfe-inhalt">
          <svg viewBox="0 0 170 120" width="170" height="120" className="l-bild" aria-hidden="true">
            <path d="M5 5 H105 V60 H165 V115 H5 Z" className="l-raum" />
            <line x1="5" y1="60" x2="105" y2="60" className="l-schnitt" />
            <text x="55" y="38" textAnchor="middle">A</text>
            <text x="85" y="93" textAnchor="middle">B</text>
          </svg>
          <ol>
            <li>Teilen Sie den Raum gedanklich in zwei Rechtecke auf (im Bild A und B).</li>
            <li>Messen Sie bei jedem Rechteck Länge und Breite.</li>
            <li>Erfassen Sie jedes Rechteck als eigene Zeile, z. B. «Wohnzimmer» und über «Andere Bezeichnung eingeben …» «Wohnzimmer Essecke».</li>
            <li>Im nächsten Schritt «Anordnen» können Sie die beiden Rechtecke zum L zusammenschieben.</li>
          </ol>
          <p className="klein leise">Die Flächen werden zusammengezählt. Komma oder Punkt sind beide möglich (4,5 oder 4.5).</p>
        </div>
      </details>

      {fehlerZahl > 0 && (
        <div className="meldung fehler" role="alert">
          {fehlerZahl === 1 ? 'Eine Zeile braucht noch eine Korrektur.' : `${fehlerZahl} Zeilen brauchen noch eine Korrektur.`} Die Stellen sind unten markiert.
        </div>
      )}

      {stockwerke.map((sw) => {
        const indizes = zeilen.map((z, i) => (z.stockwerk === sw.id ? i : -1)).filter((i) => i >= 0);
        const eigen = !STOCKWERK_NAMEN.includes(sw.name); // eigener Name, z. B. «Galerie» oder «7. Obergeschoss»
        return (
          <section key={sw.id} className="stockwerk" aria-labelledby={`stockwerk-${sw.id}`}>
            <div className="stockwerk-kopf">
              <span className="stockwerk-icon" aria-hidden="true" />
              <label className="sr-only" htmlFor={`stockwerk-${sw.id}`}>Stockwerk</label>
              {eigen ? (
                <>
                  {/* Eigene Bezeichnung: das Feld selbst ist die Überschrift */}
                  <input id={`stockwerk-${sw.id}`} className="stockwerk-name stockwerk-eigen" value={sw.name}
                    placeholder="z. B. Galerie" aria-label="Bezeichnung des Stockwerks"
                    onChange={(e) => onStockwerkName(sw.id, e.target.value)} autoComplete="off" />
                  <button type="button" className="sekundaer klein-knopf"
                    onClick={() => onStockwerkName(sw.id, naechsterStockwerkName(stockwerke.map((x) => x.name)))}>Aus Liste wählen</button>
                </>
              ) : (
                <select id={`stockwerk-${sw.id}`} className="stockwerk-name" value={sw.name}
                  onChange={(e) => {
                    onStockwerkName(sw.id, e.target.value === ANDERE ? '' : e.target.value);
                    if (e.target.value === ANDERE) fokusSetzen(`stockwerk-${sw.id}`);
                  }}>
                  {STOCKWERK_NAMEN.map((n) => (
                    <option key={n} value={n} disabled={n !== sw.name && stockwerke.some((x) => x.name === n)}>{n}</option>
                  ))}
                  <option value={ANDERE}>Andere Bezeichnung eingeben …</option>
                </select>
              )}
              <span className="stockwerk-zahl">{indizes.length === 1 ? '1 Raum' : `${indizes.length} Räume`}</span>
              {stockwerke.length > 1 && (
                <button type="button" className="sekundaer klein-knopf" onClick={() => onStockwerkEntfernen(sw.id)}>Stockwerk entfernen</button>
              )}
            </div>
            {indizes.length === 0 && <p className="klein leise">Noch keine Räume in diesem Stockwerk.</p>}
            <ul className="zeilen">
              {indizes.map((i) => {
                const z = zeilen[i];
                const p = pruefung[i];
                const fl = zeigeFehler(z.id, 'laenge') && p.laenge.fehler;
                const fb = zeigeFehler(z.id, 'breite') && p.breite.fehler;
                const fr = zeigeFehler(z.id, 'raum') && p.raum.fehler;
                return (
                  <li key={z.id} className="zeile">
                    <div className={`feld raum${fr ? ' ungueltig' : ''}`}>
                      <label htmlFor={`raum-${z.id}`}>Raum / Teilbereich</label>
                      <select id={`raum-${z.id}`} value={z.eigen ? ANDERE : z.raum}
                        aria-invalid={!!fr && !z.eigen} aria-describedby={fr ? `raum-${z.id}-f` : undefined}
                        onBlur={() => { if (!z.eigen) onBlur(`${z.id}-raum`); }}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v === ANDERE) { onAendern(z.id, 'eigen', true); onAendern(z.id, 'raum', ''); }
                          else { onAendern(z.id, 'eigen', false); onAendern(z.id, 'raum', v); }
                        }}>
                        <option value="">Raum wählen …</option>
                        {RAUM_VORSCHLAEGE.map((r) => <option key={r} value={r}>{r}</option>)}
                        <option value={ANDERE}>Andere Bezeichnung eingeben …</option>
                      </select>
                      {z.eigen && (
                        <input id={`raum-text-${z.id}`} value={z.raum} placeholder="z. B. Wohnzimmer Essecke" aria-label="Eigene Bezeichnung"
                          aria-invalid={!!fr} aria-describedby={fr ? `raum-${z.id}-f` : undefined}
                          onChange={(e) => onAendern(z.id, 'raum', e.target.value)} onBlur={() => onBlur(`${z.id}-raum`)}
                          autoComplete="off" autoFocus />
                      )}
                      {fr && <span className="feldfehler" id={`raum-${z.id}-f`}>{fr}</span>}
                    </div>
                    <MassFeld id={`laenge-${z.id}`} label="Länge" wert={z.laenge} fehler={fl}
                      onChange={(v) => onAendern(z.id, 'laenge', v)} onBlur={() => onBlur(`${z.id}-laenge`)} />
                    <span className="mal" aria-hidden="true">×</span>
                    <MassFeld id={`breite-${z.id}`} label="Breite" wert={z.breite} fehler={fb}
                      onChange={(v) => onAendern(z.id, 'breite', v)} onBlur={() => onBlur(`${z.id}-breite`)} />
                    <button type="button" className="entfernen" onClick={() => onEntfernen(i)} disabled={zeilen.length === 1}
                      aria-label={`${z.raum || `Teilfläche ${i + 1}`} entfernen`} title="Zeile entfernen">✕</button>
                  </li>
                );
              })}
            </ul>
            <button type="button" className="sekundaer" onClick={() => onHinzufuegen(sw.id)}>+ Raum hinzufügen</button>
          </section>
        );
      })}

      <button type="button" className="stockwerk-neu" onClick={onStockwerkNeu}>
        <span aria-hidden="true">+</span> Weiteres Stockwerk hinzufügen
      </button>

      <SchrittNavigation weiter={<button type="submit" className="primaer">Weiter: Räume anordnen →</button>} />
    </form>
  );
}

function Anordnen({ teile, stockwerke, laedt, apiFehler, onLagen, onFarbe, onBerechnen, onZurueck, ueberschrift }) {
  const mitRaeumen = stockwerke.filter((sw) => teile.some((t) => t.stockwerk === sw.id));
  return (
    <form onSubmit={onBerechnen} noValidate>
      <h1 tabIndex={-1} ref={ueberschrift}>Räume anordnen</h1>
      <p className="lead">Schieben Sie die Räume so zusammen, wie sie bei Ihnen liegen. Das ist freiwillig und ändert die Berechnung nicht – der Grundriss erscheint aber so im PDF.</p>

      {mitRaeumen.length > 1 && <p className="klein leise">Jedes Stockwerk hat einen eigenen Grundriss.</p>}
      {mitRaeumen.map((sw) => (
        <Grundriss key={sw.id} titel={mitRaeumen.length > 1 ? sw.name : undefined}
          teile={teile.filter((t) => t.stockwerk === sw.id)} onLagen={onLagen} onFarbe={onFarbe} />
      ))}

      {apiFehler && (
        <div className="meldung fehler" role="alert">
          <strong>Die Berechnung ist im Moment nicht möglich.</strong>
          <p>{apiFehler === 'timeout'
            ? 'Der Berechnungsdienst hat nicht rechtzeitig geantwortet.'
            : apiFehler === 'antwort-ungueltig'
              ? 'Der Berechnungsdienst hat eine unvollständige Antwort geliefert.'
              : apiFehler === 'eingabe-abgelehnt'
                ? 'Der Berechnungsdienst hat die Abmessungen nicht angenommen. Bitte prüfen Sie Länge und Breite.'
                : 'Der Berechnungsdienst ist nicht erreichbar.'} Ihre Eingaben bleiben gespeichert. Versuchen Sie es in einem Moment erneut.</p>
          <button type="submit" className="sekundaer">Erneut versuchen</button>
        </div>
      )}

      <SchrittNavigation zurueck={{ text: 'Zurück zu den Maßen', onClick: onZurueck }} weiter={
        <button type="submit" className="primaer" disabled={laedt}>
          {laedt ? <><span className="spinner" aria-hidden="true" /> Wird berechnet …</> : 'Heizschleifen berechnen →'}
        </button>
      } />
      <p className="sr-only" aria-live="polite">{laedt ? 'Die Flächen werden berechnet.' : ''}</p>
    </form>
  );
}

// Einheitliche Schrittnavigation unten auf jeder Seite: links immer nur einen Schritt zurück, rechts weiter
function SchrittNavigation({ zurueck, weiter }) {
  return (
    <div className="schritt-nav">
      {zurueck ? <button type="button" className="sekundaer" onClick={zurueck.onClick}>← {zurueck.text}</button> : <span />}
      {weiter}
    </div>
  );
}

function MassFeld({ id, label, wert, fehler, onChange, onBlur }) {
  return (
    <label className={`feld mass${fehler ? ' ungueltig' : ''}`}>
      <span>{label}</span>
      <span className="einheit-wrap">
        <input id={id} inputMode="decimal" value={wert} placeholder="z. B. 4.5" onChange={(e) => onChange(e.target.value)} onBlur={onBlur}
          aria-invalid={!!fehler} aria-describedby={fehler ? `${id}-f` : undefined} autoComplete="off" />
        <span className="einheit">m</span>
      </span>
      {fehler && <span className="feldfehler" id={`${id}-f`}>{fehler}</span>}
    </label>
  );
}

// Ergebnis je Stockwerk: Ein Rohr führt nicht von einem Stockwerk ins andere, darum zählt jedes Stockwerk für sich.
// Bei nur einem Stockwerk ist das genau die Fachregel (Summe aller Teilflächen, aufgerundet).
function proStockwerk(eingaben, teilflaechen, stockwerke) {
  return stockwerke.map((sw) => {
    const idx = eingaben.map((e, i) => (e.stockwerk === sw.id ? i : -1)).filter((i) => i >= 0);
    if (!idx.length) return null;
    const flaeche = idx.reduce((a, i) => a + teilflaechen[i], 0);
    return { ...sw, idx, flaeche, n: anzahlSchleifen(flaeche), knapp: knappInfo(flaeche) };
  }).filter(Boolean);
}

function Ergebnis({ ergebnis, teile, onZurueck, ueberschrift }) {
  const { eingaben, teilflaechen, gesamt } = ergebnis;
  const geschosse = proStockwerk(eingaben, teilflaechen, ergebnis.stockwerke);
  const mehrere = geschosse.length > 1;
  const n = mehrere ? geschosse.reduce((a, g) => a + g.n, 0) : anzahlSchleifen(gesamt);
  const knapp = mehrere ? null : knappInfo(gesamt);
  const exakt = exakterWertFallsGerundet(gesamt);
  const grenzeOben = n * MAX_FLAECHE_PRO_SCHLEIFE;
  const [meldung, setMeldung] = useState(null);
  const [email, setEmail] = useState(null); // { link, text } nach Klick auf «per E-Mail»
  const [kopiert, setKopiert] = useState(false);
  // Anordnung und Farben aus dem Schritt «Anordnen» übernehmen
  const aktuell = Object.fromEntries(teile.map((t) => [t.id, t]));
  const mitLage = eingaben.map((e, i) => ({ ...e, lage: aktuell[e.id]?.lage ?? null, farbe: aktuell[e.id]?.farbe ?? farbeVon({}, i) }));
  const schleifen = (k) => `${k} ${k === 1 ? 'Heizschleife' : 'Heizschleifen'}`;

  function pdfBlob() { return erstellePdf({ eingaben: mitLage, teilflaechen, gesamt, geschosse }); }
  function herunterladen(nurDownload) {
    if (nurDownload === true) setEmail(null);
    const url = URL.createObjectURL(pdfBlob());
    const a = document.createElement('a');
    a.href = url; a.download = pdfDateiname();
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  function drucken() {
    const url = URL.createObjectURL(pdfBlob());
    const rahmen = document.createElement('iframe');
    rahmen.className = 'druck-rahmen';
    rahmen.src = url;
    rahmen.onload = () => {
      try { rahmen.contentWindow.focus(); rahmen.contentWindow.print(); }
      catch { window.open(url, '_blank'); }
      setTimeout(() => { rahmen.remove(); URL.revokeObjectURL(url); }, 60000);
    };
    document.body.appendChild(rahmen);
    setMeldung('Der Druckdialog öffnet sich. Erscheint er nicht, laden Sie das PDF herunter und drucken es von dort.');
  }
  function perEmail() {
    herunterladen();
    const raumZeile = (i) => `- ${eingaben[i].raum}: ${eingaben[i].laenge} m × ${eingaben[i].breite} m = ${formatM2(teilflaechen[i])} m²`;
    const raeume = mehrere
      ? geschosse.flatMap((g) => [`${g.name}: ${schleifen(g.n)} für ${formatM2(g.flaeche)} m²`, ...g.idx.map(raumZeile), ''])
      : [...eingaben.map((_, i) => raumZeile(i)), ''];
    const knappe = mehrere
      ? geschosse.filter((g) => g.knapp).map((g) => `${g.name} (nahe ${g.knapp.grenze} m²)`)
      : knapp ? [`nahe ${knapp.grenze} m²`] : [];
    const text = [
      'Guten Tag', '',
      `Anbei meine Schätzung für die Fussbodenheizung: ${schleifen(n)} für insgesamt ${formatM2(gesamt)} m²${mehrere ? ` auf ${geschosse.length} Stockwerken` : ''}.`, '',
      ...raeume,
      knappe.length ? `Hinweis: knappes Ergebnis – ${knappe.join(', ')}. Bitte vor Ort nachmessen.\n` : '',
      'Das PDF mit Grundriss liegt bei.', '',
    ].join('\n');
    const link = `mailto:?subject=${encodeURIComponent('Schätzung Fussbodenheizung')}&body=${encodeURIComponent(text)}`;
    // Über einen echten Link öffnen: zuverlässiger als location.href, und die Seite selbst bleibt stehen
    const a = document.createElement('a');
    a.href = link;
    document.body.appendChild(a); a.click(); a.remove();
    setMeldung(null);
    setKopiert(false);
    setEmail({ link, text: `Betreff: Schätzung Fussbodenheizung\n\n${text}` });
  }
  async function textKopieren() {
    try { await navigator.clipboard.writeText(email.text); setKopiert(true); }
    catch { setKopiert(false); setMeldung('Kopieren hat nicht geklappt. Markieren Sie den Text oben und kopieren Sie ihn von Hand.'); }
  }

  const tabelleZeilen = (idx) => idx.map((i) => (
    <tr key={i}><td>{eingaben[i].raum}</td><td className="zahl">{eingaben[i].laenge} m × {eingaben[i].breite} m</td><td className="zahl">{formatM2(teilflaechen[i])} m²</td></tr>
  ));

  return (
    <section>
      <h1 tabIndex={-1} ref={ueberschrift} className="sr-only">Ergebnis</h1>
      <div className="resultat">
        <p className="resultat-zahl"><span>{n}</span> {n === 1 ? 'Heizschleife' : 'Heizschleifen'}</p>
        {mehrere ? (
          <p className="resultat-satz">
            für insgesamt <strong>{formatM2(gesamt)} m²</strong> auf {geschosse.length} Stockwerken.
            {' '}Jedes Stockwerk bekommt eigene Heizschleifen, weil ein Rohr nicht von einem Stockwerk ins andere führt.
          </p>
        ) : (
          <p className="resultat-satz">
            für insgesamt <strong>{formatM2(gesamt)} m²</strong>{exakt && <> (genau {exakt} m²)</>}.
            {' '}Bis {grenzeOben} m² reichen {n} {n === 1 ? 'Schleife' : 'Schleifen'}.
          </p>
        )}
        {mehrere && (
          <ul className="geschoss-liste">
            {geschosse.map((g) => (
              <li key={g.id}>
                <span className="geschoss-name">{g.name}</span>
                <span className="geschoss-flaeche">{formatM2(g.flaeche)} m²</span>
                <span className="geschoss-n">{schleifen(g.n)}</span>
                {g.knapp && <span className="geschoss-knapp">knapp</span>}
              </li>
            ))}
          </ul>
        )}
        {knapp && <Knapp knapp={knapp} n={n} />}
        {!mehrere && exakt && (
          <p className="klein leise">Angezeigt ist die Fläche auf zwei Stellen gerundet. Entschieden wird mit dem genauen Wert {exakt} m².</p>
        )}
      </div>

      {mehrere
        ? geschosse.map((g, k) => (
          <div key={g.id} className="geschoss-block">
            <Kapazitaet gesamt={g.flaeche} n={g.n} titel={`${g.name}: wo die Fläche zwischen den Heizschleifen liegt`}
              legende={k === geschosse.length - 1} />
            {g.knapp && <Knapp knapp={g.knapp} n={g.n} bezug={g.name} />}
          </div>
        ))
        : <Kapazitaet gesamt={gesamt} n={n} />}

      <details className="hilfe aufklapp" open>
        <summary>
          <span className="hilfe-titel">So kommt das Ergebnis zustande</span>
          <span className="hilfe-hinweis" aria-hidden="true"><span className="zu">Anzeigen</span><span className="auf">Schliessen</span> <span className="pfeil">▾</span></span>
        </summary>
        <div className="hilfe-inhalt einspaltig">
          {mehrere
            ? geschosse.map((g) => <Grundriss key={g.id} titel={g.name} teile={g.idx.map((i) => mitLage[i])} eingebettet />)
            : <Grundriss teile={mitLage} eingebettet />}
          <h3 className="unter-titel">Flächen</h3>
          <table className="aufstellung">
            <thead><tr><th>Raum / Teilbereich</th><th className="zahl">Abmessungen</th><th className="zahl">Fläche</th></tr></thead>
            {mehrere ? geschosse.map((g) => (
              <tbody key={g.id} className="geschoss-gruppe">
                <tr className="geschoss-kopf"><th colSpan={3} scope="rowgroup">{g.name}</th></tr>
                {tabelleZeilen(g.idx)}
                <tr className="geschoss-summe">
                  <td colSpan={2}>Summe {g.name} · {schleifen(g.n)}</td>
                  <td className="zahl">{formatM2(g.flaeche)} m²</td>
                </tr>
              </tbody>
            )) : <tbody>{tabelleZeilen(eingaben.map((_, i) => i))}</tbody>}
            <tfoot><tr><td colSpan={2}>Gesamtfläche{mehrere && ` · ${schleifen(n)}`}</td><td className="zahl">{formatM2(gesamt)} m²</td></tr></tfoot>
          </table>
          <p>
            Regel des Betriebs: Eine Heizschleife deckt höchstens {MAX_FLAECHE_PRO_SCHLEIFE} m². Massgeblich ist die Summe der Teilflächen; die Anzahl wird aufgerundet.
            {mehrere && ' Das gilt für jedes Stockwerk einzeln, die Gesamtzahl ist die Summe der Stockwerke.'}
          </p>
        </div>
      </details>

      {/* PDF-Aktionen sitzen wie «Weiter» auf den anderen Seiten unten rechts in der Schrittnavigation */}
      <SchrittNavigation zurueck={{ text: 'Zurück zum Anordnen', onClick: onZurueck }} weiter={
        <div className="nav-rechts">
          <button type="button" className="sekundaer" onClick={drucken}>PDF drucken</button>
          <button type="button" className="sekundaer" onClick={perEmail}>PDF per E-Mail senden</button>
          <button type="button" className="primaer" onClick={() => herunterladen(true)}>PDF herunterladen</button>
        </div>
      } />
      {email && (
        <div className="meldung info email-hilfe" role="status">
          <p><strong>Das PDF «{pdfDateiname()}» wurde heruntergeladen.</strong> Ihr E-Mail-Programm sollte sich jetzt mit einem vorbereiteten Text öffnen – hängen Sie dort das PDF an.</p>
          <p className="klein">Öffnet sich nichts? Dann ist auf Ihrem Gerät kein E-Mail-Programm für E-Mail-Links eingerichtet. Kopieren Sie den Text und fügen Sie ihn in eine neue E-Mail ein:</p>
          <textarea readOnly rows={8} value={email.text} onFocus={(e) => e.target.select()} aria-label="Vorbereiteter E-Mail-Text" />
          <div className="aktionen">
            <button type="button" className="sekundaer" onClick={textKopieren}>{kopiert ? '✓ Text kopiert' : 'Text kopieren'}</button>
            <a className="sekundaer knopf-link" href={email.link}>E-Mail-Programm erneut öffnen</a>
          </div>
        </div>
      )}
      {meldung && <p className="meldung info klein" role="status">{meldung}</p>}
    </section>
  );
}

function Knapp({ knapp, n, bezug }) {
  const ihre = bezug ? `Die Fläche im ${bezug}` : 'Ihre Fläche';
  const g = knapp.grenze;
  const von = formatM2(g - KNAPPZONE), bis = formatM2(g + KNAPPZONE);
  const lage = knapp.lage === 'genau'
    ? `${ihre} liegt genau auf der Grenze von ${g} m². ${n} ${n === 1 ? 'Schleife reicht' : 'Schleifen reichen'} gerade noch.`
    : knapp.lage === 'darueber'
      ? `${ihre} liegt nur ${formatM2(knapp.abstand)} m² über der Grenze von ${g} m². Wäre sie etwas kleiner, würde eine Schleife weniger reichen.`
      : `${ihre} liegt nur ${formatM2(knapp.abstand)} m² unter der Grenze von ${g} m². Wäre sie etwas grösser, bräuchte es eine Schleife mehr.`;
  return (
    <div className="meldung knapp" role="note">
      <strong>{bezug ? `${bezug}: knappes Ergebnis – bitte nachmessen` : 'Knappes Ergebnis – bitte nachmessen'}</strong>
      <p>{lage}</p>
      <h4>Was ist die Knappzone?</h4>
      <p>
        Alle {MAX_FLAECHE_PRO_SCHLEIFE} m² braucht es eine Heizschleife mehr. Liegt Ihre Gesamtfläche höchstens {String(KNAPPZONE)} m² von so einer Grenze entfernt –
        hier also zwischen <strong>{von} und {bis} m²</strong> –, nennen wir das Ergebnis «knapp». Das ist wenig: Misst man bei einem Raum von 4 × 3 m jede Seite nur
        5 cm zu gross, kommen schon 0.35 m² dazu. Wenige Zentimeter können also über eine Schleife mehr oder weniger entscheiden.
      </p>
      <h4>Was heisst das für Sie?</h4>
      <ul>
        <li><strong>Nachmessen:</strong> Messen Sie die Räume am Boden entlang der Wand nochmals genau.</li>
        <li><strong>Eine Heizschleife mehr</strong> bedeutet mehr Rohr und etwas mehr Arbeitszeit. Die Offerte fällt entsprechend höher aus.</li>
        <li><strong>Weniger Heizschleifen als nötig</strong> sind keine Sparmöglichkeit: Ein Teil des Bodens würde nicht ausreichend warm.</li>
      </ul>
      <p className="klein">Im PDF ist der Hinweis vermerkt, damit der Betrieb die Maße vor Ort prüft.</p>
    </div>
  );
}

// Balken: Ausschnitt um das Ergebnis – die Heizschleife darunter, die benötigte und die darüber.
// Jeder Abschnitt = eine Heizschleife à 12 m², Füllung = Gesamtfläche, Knappzonen schraffiert.
function Kapazitaet({ gesamt, n, titel = 'Wo Ihre Fläche zwischen den Heizschleifen liegt', legende = true }) {
  const erste = Math.max(1, n - 1);
  const letzte = Math.max(n, 1) + 1;
  const von = (erste - 1) * MAX_FLAECHE_PRO_SCHLEIFE;
  const bis = letzte * MAX_FLAECHE_PRO_SCHLEIFE;
  const pct = (v) => `${((Math.min(Math.max(v, von), bis) - von) / (bis - von)) * 100}%`;
  const nummern = Array.from({ length: letzte - erste + 1 }, (_, k) => erste + k);
  return (
    <figure className="kapazitaet">
      <figcaption>{titel}</figcaption>
      <div className={`balken${von > 0 ? ' abgeschnitten' : ''}`} role="img"
        aria-label={`${formatM2(gesamt)} m²: braucht Heizschleife ${n}, Ausschnitt von ${von} bis ${bis} m²`}>
        {nummern.map((nr) => (
          <div key={nr} className={`abschnitt${nr <= n ? ' belegt' : ''}${nr === n ? ' aktuell' : ''}`}
            style={{ left: pct((nr - 1) * 12), width: `${100 / nummern.length}%` }}>
            <span>{nr <= n ? `Schleife ${nr}` : `Schleife ${nr}: nicht nötig`}</span>
          </div>
        ))}
        {nummern.slice(0, -1).map((nr) => (
          <div key={`k${nr}`} className="knappzone" style={{ left: pct(nr * 12 - KNAPPZONE), width: `${(2 * KNAPPZONE / (bis - von)) * 100}%` }} />
        ))}
        {von > 0 && <div className="knappzone rand" style={{ left: 0, width: `${(KNAPPZONE / (bis - von)) * 100}%` }} />}
        <div className="fuellung" style={{ width: pct(gesamt) }} />
        <div className="marke-wert" style={{ left: pct(gesamt) }}><span>{formatM2(gesamt)} m²</span></div>
      </div>
      <div className="skala" aria-hidden="true">
        {[...nummern.map((nr) => (nr - 1) * 12), bis].map((v) => <span key={v} style={{ left: pct(v) }}>{v} m²</span>)}
      </div>
      {legende && <p className="klein leise legende">
        <span className="muster" aria-hidden="true" />
        <span>
          <strong>Knappzone</strong> (schraffiert): bis {String(KNAPPZONE)} m² unter oder über einer 12-m²-Grenze. Liegt Ihre Fläche dort, können wenige Zentimeter Messdifferenz die Anzahl Schleifen ändern.
          {von > 0 && ` Ausschnitt ab ${von} m², die Schleifen 1 bis ${erste - 1} sind ebenfalls nötig.`}
        </span>
      </p>}
    </figure>
  );
}
