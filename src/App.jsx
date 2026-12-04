import { useEffect, useRef, useState } from 'react';
import { berechneFlaeche, STANDARD_KONFIG, API_URL } from './api.js';
import {
  anzahlSchleifen, knappInfo, formatM2, exakterWertFallsGerundet, pruefeMass,
  MAX_FLAECHE_PRO_SCHLEIFE, KNAPPZONE,
} from './regel.js';
import Grundriss from './Grundriss.jsx';
import { erstellePdf, pdfDateiname } from './pdf.js';

const SCHRITTE = ['Räume erfassen', 'Ergebnis'];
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
];

let naechsteId = 1;
const neueZeile = (raum = '', laenge = '', breite = '', lage = null) => ({
  id: naechsteId++, raum, laenge, breite, lage, eigen: !!raum && !RAUM_VORSCHLAEGE.includes(raum),
});
const ANDERE = '__andere';
const ausTestfall = (f) => f.zeilen.map(([r, l, b]) => neueZeile(r, l, b));

function laden(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; }
}
function speichern(key, wert) {
  try { localStorage.setItem(key, JSON.stringify(wert)); } catch { /* ohne Speicher weiter */ }
}

export default function App() {
  const [schritt, setSchritt] = useState(0);
  const [zeilen, setZeilen] = useState(() => {
    const gespeichert = laden('hs-zeilen', null);
    if (Array.isArray(gespeichert) && gespeichert.length) return gespeichert.map((z) => neueZeile(z.raum, z.laenge, z.breite, z.lage ?? null));
    return [neueZeile('Wohnzimmer'), neueZeile('Flur')];
  });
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

  useEffect(() => speichern('hs-zeilen', zeilen.map(({ raum, laenge, breite, lage }) => ({ raum, laenge, breite, lage }))), [zeilen]);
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
    laenge: pruefeMass(z.laenge, 'Länge'),
    breite: pruefeMass(z.breite, 'Breite'),
  }));
  const allesGueltig = pruefung.every((p) => !p.laenge.fehler && !p.breite.fehler);
  const zeigeFehler = (id, feld) => alleZeigen || beruehrt[`${id}-${feld}`];
  const teile = zeilen.map((z, i) => ({
    id: z.id, raum: z.raum.trim() || `Teilfläche ${i + 1}`,
    laenge: pruefung[i].laenge.wert, breite: pruefung[i].breite.wert, lage: z.lage,
  }));

  function aendern(id, feld, wert) {
    setZeilen((zs) => zs.map((z) => (z.id === id ? { ...z, [feld]: wert } : z)));
    setApiFehler(null);
  }
  // lagen: { [id]: lage } oder null = alles wieder automatisch anordnen
  function lagenSetzen(lagen) {
    setZeilen((zs) => zs.map((z) => ({ ...z, lage: lagen ? (lagen[z.id] ?? z.lage) : null })));
  }
  function hinzufuegen() {
    const z = neueZeile();
    setZeilen((zs) => [...zs, z]);
    fokusNach.current = `raum-${z.id}`;
  }
  function entfernen(index) {
    setEntfernt({ zeile: zeilen[index], index });
    setZeilen((zs) => zs.filter((_, i) => i !== index));
  }
  function rueckgaengig() {
    if (!entfernt) return;
    setZeilen((zs) => { const neu = [...zs]; neu.splice(entfernt.index, 0, entfernt.zeile); return neu; });
    fokusNach.current = `raum-${entfernt.zeile.id}`;
    setEntfernt(null);
  }

  async function berechnen(e) {
    e?.preventDefault();
    setAlleZeigen(true);
    if (!allesGueltig) {
      setSchritt(0);
      const i = pruefung.findIndex((p) => p.laenge.fehler || p.breite.fehler);
      fokusNach.current = `${pruefung[i].laenge.fehler ? 'laenge' : 'breite'}-${zeilen[i].id}`;
      setZeilen((zs) => [...zs]);
      return;
    }
    const eingaben = teile.map(({ id, raum, laenge, breite }) => ({ id, raum, laenge, breite }));
    setLaedt(true);
    setApiFehler(null);
    try {
      const antwort = await berechneFlaeche(eingaben, konfig);
      setErgebnis({ eingaben, ...antwort });
      setSchritt(1);
    } catch (err) {
      setSchritt(0);
      setApiFehler(err.art || 'nicht-erreichbar');
    } finally {
      setLaedt(false);
    }
  }

  function zuSchritt(i) {
    if (i === schritt || laedt) return;
    if (i === 0) setSchritt(0);
    else berechnen(); // Ergebnis immer aus den aktuellen Eingaben
  }
  function testfallLaden(f) {
    setZeilen(ausTestfall(f)); setBeruehrt({}); setAlleZeigen(false); setApiFehler(null); setSchritt(0);
  }

  return (
    <div className="app">
      <header className="kopf">
        <div className="kopf-innen">
          <a className="logo" href="#" onClick={(e) => { e.preventDefault(); zuSchritt(0); }}>
            <Logo />
            <span className="logo-text">
              <strong>Haustechnik Muster AG</strong>
              <span>Heizschleifen-Schätzer</span>
            </span>
          </a>
          <nav className="schritte" aria-label="Schritte">
            <ol>
              {SCHRITTE.map((s, i) => (
                <li key={s}>
                  <button type="button" className={i === schritt ? 'aktiv' : i < schritt ? 'erledigt' : ''}
                    aria-current={i === schritt ? 'step' : undefined} onClick={() => zuSchritt(i)}>
                    <span className="nr" aria-hidden="true">{i < schritt ? '✓' : i + 1}</span>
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
            zeilen={zeilen} teile={teile} pruefung={pruefung} zeigeFehler={zeigeFehler} laedt={laedt} apiFehler={apiFehler}
            onAendern={aendern} onBlur={(k) => setBeruehrt((b) => ({ ...b, [k]: true }))}
            onHinzufuegen={hinzufuegen} onEntfernen={entfernen} onBerechnen={berechnen} onLagen={lagenSetzen}
            ueberschrift={ueberschrift}
          />
        )}
        {schritt === 1 && ergebnis && (
          <Ergebnis ergebnis={ergebnis} teile={teile} onLagen={lagenSetzen} ueberschrift={ueberschrift}
            onZurueck={() => setSchritt(0)} />
        )}
      </main>

      {entfernt && (
        <div className="toast" role="status">
          <span>«{entfernt.zeile.raum || 'Teilfläche'}» entfernt.</span>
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

function Erfassen({ zeilen, teile, pruefung, zeigeFehler, laedt, apiFehler, onAendern, onBlur, onHinzufuegen, onEntfernen, onBerechnen, onLagen, ueberschrift }) {
  const fehlerZahl = pruefung.filter((p, i) => (p.laenge.fehler && zeigeFehler(zeilen[i].id, 'laenge')) || (p.breite.fehler && zeigeFehler(zeilen[i].id, 'breite'))).length;
  return (
    <form onSubmit={onBerechnen} noValidate>
      <h1 tabIndex={-1} ref={ueberschrift}>Wie viele Heizschleifen braucht Ihre Fussbodenheizung?</h1>
      <p className="lead">Räume eingeben, Ergebnis ansehen, als PDF sichern. Dauert etwa 3 Minuten.</p>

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
            <li>Im Grundriss unten können Sie die beiden Rechtecke zum L zusammenschieben.</li>
          </ol>
          <p className="klein leise">Die Flächen werden zusammengezählt. Komma oder Punkt sind beide möglich (4,5 oder 4.5).</p>
        </div>
      </details>

      {fehlerZahl > 0 && (
        <div className="meldung fehler" role="alert">
          {fehlerZahl === 1 ? 'Eine Zeile braucht noch eine Korrektur.' : `${fehlerZahl} Zeilen brauchen noch eine Korrektur.`} Die Stellen sind unten markiert.
        </div>
      )}

      <ul className="zeilen">
        {zeilen.map((z, i) => {
          const p = pruefung[i];
          const fl = zeigeFehler(z.id, 'laenge') && p.laenge.fehler;
          const fb = zeigeFehler(z.id, 'breite') && p.breite.fehler;
          return (
            <li key={z.id} className="zeile">
              <div className="feld raum">
                <label htmlFor={`raum-${z.id}`}>Raum / Teilbereich</label>
                <select id={`raum-${z.id}`} value={z.eigen ? ANDERE : z.raum}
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
                    onChange={(e) => onAendern(z.id, 'raum', e.target.value)} autoComplete="off" autoFocus />
                )}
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

      <button type="button" className="sekundaer" onClick={onHinzufuegen}>+ Weitere Teilfläche</button>

      <Grundriss teile={teile} onLagen={onLagen} />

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

      <div className="aktionen">
        <button type="submit" className="primaer" disabled={laedt}>
          {laedt ? <><span className="spinner" aria-hidden="true" /> Wird berechnet …</> : 'Heizschleifen berechnen'}
        </button>
        <span className="klein leise" aria-live="polite">{laedt ? 'Die Flächen werden berechnet.' : 'Tipp: Enter startet die Berechnung.'}</span>
      </div>
    </form>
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

function Ergebnis({ ergebnis, teile, onLagen, onZurueck, ueberschrift }) {
  const { eingaben, teilflaechen, gesamt } = ergebnis;
  const n = anzahlSchleifen(gesamt);
  const knapp = knappInfo(gesamt);
  const exakt = exakterWertFallsGerundet(gesamt);
  const grenzeOben = n * MAX_FLAECHE_PRO_SCHLEIFE;
  const [meldung, setMeldung] = useState(null);
  // Anordnung aus dem Grundriss übernehmen (wird im Ergebnis weiter verschiebbar)
  const lageVon = Object.fromEntries(teile.map((t) => [t.id, t.lage]));
  const mitLage = eingaben.map((e) => ({ ...e, lage: lageVon[e.id] ?? null }));

  function pdfBlob() { return erstellePdf({ eingaben: mitLage, teilflaechen, gesamt }); }
  function herunterladen() {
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
    const zeilen = eingaben.map((e, i) => `- ${e.raum}: ${e.laenge} m × ${e.breite} m = ${formatM2(teilflaechen[i])} m²`);
    const text = [
      'Guten Tag', '',
      `Anbei meine Schätzung für die Fussbodenheizung: ${n} ${n === 1 ? 'Heizschleife' : 'Heizschleifen'} für insgesamt ${formatM2(gesamt)} m².`, '',
      ...zeilen, '',
      knapp ? `Hinweis: knappes Ergebnis nahe ${knapp.grenze} m², bitte vor Ort nachmessen.\n` : '',
      'Das PDF mit Grundriss liegt bei.', '',
    ].join('\n');
    window.location.href = `mailto:?subject=${encodeURIComponent('Schätzung Fussbodenheizung')}&body=${encodeURIComponent(text)}`;
    setMeldung(`Ihr E-Mail-Programm öffnet sich mit einem vorbereiteten Text. Das PDF «${pdfDateiname()}» wurde heruntergeladen – bitte hängen Sie es an die E-Mail an.`);
  }

  return (
    <section>
      <h1 tabIndex={-1} ref={ueberschrift} className="sr-only">Ergebnis</h1>
      <div className="resultat">
        <p className="resultat-zahl"><span>{n}</span> {n === 1 ? 'Heizschleife' : 'Heizschleifen'}</p>
        <p className="resultat-satz">
          für insgesamt <strong>{formatM2(gesamt)} m²</strong>{exakt && <> (genau {exakt} m²)</>}.
          {' '}Bis {grenzeOben} m² reichen {n} {n === 1 ? 'Schleife' : 'Schleifen'}.
        </p>
        {knapp && <Knapp knapp={knapp} n={n} />}
        {exakt && (
          <p className="klein leise">Angezeigt ist die Fläche auf zwei Stellen gerundet. Entschieden wird mit dem genauen Wert {exakt} m².</p>
        )}
      </div>

      <Kapazitaet gesamt={gesamt} n={n} />

      <Grundriss teile={mitLage} onLagen={onLagen} />

      <details className="hilfe aufklapp" open>
        <summary>
          <span className="hilfe-titel">So kommt das Ergebnis zustande</span>
          <span className="hilfe-hinweis" aria-hidden="true"><span className="zu">Anzeigen</span><span className="auf">Schliessen</span> <span className="pfeil">▾</span></span>
        </summary>
        <div className="hilfe-inhalt einspaltig">
          <table className="aufstellung">
            <thead><tr><th>Raum / Teilbereich</th><th className="zahl">Abmessungen</th><th className="zahl">Fläche</th></tr></thead>
            <tbody>
              {eingaben.map((e, i) => (
                <tr key={i}><td>{e.raum}</td><td className="zahl">{e.laenge} m × {e.breite} m</td><td className="zahl">{formatM2(teilflaechen[i])} m²</td></tr>
              ))}
            </tbody>
            <tfoot><tr><td colSpan={2}>Gesamtfläche</td><td className="zahl">{formatM2(gesamt)} m²</td></tr></tfoot>
          </table>
          <p>Regel des Betriebs: Eine Heizschleife deckt höchstens {MAX_FLAECHE_PRO_SCHLEIFE} m². Massgeblich ist die Summe aller Teilflächen; die Anzahl wird aufgerundet.</p>
        </div>
      </details>

      <div className="pdf-box">
        <h2>Ergebnis als PDF</h2>
        <p className="klein leise">Das PDF enthält das Ergebnis, Ihren Grundriss so wie oben angeordnet und alle Abmessungen.</p>
        <div className="aktionen">
          <button type="button" className="primaer" onClick={herunterladen}>PDF herunterladen</button>
          <button type="button" className="sekundaer" onClick={drucken}>PDF drucken</button>
          <button type="button" className="sekundaer" onClick={perEmail}>PDF per E-Mail senden</button>
        </div>
        {meldung && <p className="meldung info klein" role="status">{meldung}</p>}
      </div>

      <div className="aktionen">
        <button type="button" className="link" onClick={onZurueck}>← Eingaben ändern</button>
      </div>
    </section>
  );
}

function Knapp({ knapp, n }) {
  const g = knapp.grenze;
  const von = formatM2(g - KNAPPZONE), bis = formatM2(g + KNAPPZONE);
  const lage = knapp.lage === 'genau'
    ? `Ihre Fläche liegt genau auf der Grenze von ${g} m². ${n} ${n === 1 ? 'Schleife reicht' : 'Schleifen reichen'} gerade noch.`
    : knapp.lage === 'darueber'
      ? `Ihre Fläche liegt nur ${formatM2(knapp.abstand)} m² über der Grenze von ${g} m². Wäre sie etwas kleiner, würde eine Schleife weniger reichen.`
      : `Ihre Fläche liegt nur ${formatM2(knapp.abstand)} m² unter der Grenze von ${g} m². Wäre sie etwas grösser, bräuchte es eine Schleife mehr.`;
  return (
    <div className="meldung knapp" role="note">
      <strong>Knappes Ergebnis – bitte nachmessen</strong>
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
      <p className="klein">Im PDF ist der Hinweis vermerkt, damit der Betrieb die Masse vor Ort prüft.</p>
    </div>
  );
}

// Balken: Ausschnitt um das Ergebnis – die Heizschleife darunter, die benötigte und die darüber.
// Jeder Abschnitt = eine Heizschleife à 12 m², Füllung = Gesamtfläche, Knappzonen schraffiert.
function Kapazitaet({ gesamt, n }) {
  const erste = Math.max(1, n - 1);
  const letzte = Math.max(n, 1) + 1;
  const von = (erste - 1) * MAX_FLAECHE_PRO_SCHLEIFE;
  const bis = letzte * MAX_FLAECHE_PRO_SCHLEIFE;
  const pct = (v) => `${((Math.min(Math.max(v, von), bis) - von) / (bis - von)) * 100}%`;
  const nummern = Array.from({ length: letzte - erste + 1 }, (_, k) => erste + k);
  return (
    <figure className="kapazitaet">
      <figcaption>Wo Ihre Fläche zwischen den Heizschleifen liegt</figcaption>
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
      <p className="klein leise legende">
        <span className="muster" aria-hidden="true" />
        <span>
          <strong>Knappzone</strong> (schraffiert): bis {String(KNAPPZONE)} m² unter oder über einer 12-m²-Grenze. Liegt Ihre Fläche dort, können wenige Zentimeter Messdifferenz die Anzahl Schleifen ändern.
          {von > 0 && ` Ausschnitt ab ${von} m², die Schleifen 1 bis ${erste - 1} sind ebenfalls nötig.`}
        </span>
      </p>
    </figure>
  );
}
