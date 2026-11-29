import { useEffect, useRef, useState } from 'react';
import { berechneFlaeche, STANDARD_KONFIG } from './api.js';
import {
  anzahlSchleifen, knappInfo, formatM2, exakterWertFallsGerundet, pruefeMass,
  MAX_FLAECHE_PRO_SCHLEIFE, KNAPPZONE,
} from './regel.js';

const SCHRITTE = ['Räume erfassen', 'Ergebnis', 'Offertanfrage'];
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
const neueZeile = (raum = '', laenge = '', breite = '') => ({
  id: naechsteId++, raum, laenge, breite, eigen: !!raum && !RAUM_VORSCHLAEGE.includes(raum),
});
const ANDERE = '__andere';
const BETRIEB_EMAIL = 'offerte@haustechnik-muster.ch';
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
    if (Array.isArray(gespeichert) && gespeichert.length) return gespeichert.map((z) => neueZeile(z.raum, z.laenge, z.breite));
    return [neueZeile('Wohnzimmer'), neueZeile('Flur')];
  });
  const [beruehrt, setBeruehrt] = useState({});
  const [alleZeigen, setAlleZeigen] = useState(false);
  const [laedt, setLaedt] = useState(false);
  const [apiFehler, setApiFehler] = useState(null);
  const [ergebnis, setErgebnis] = useState(null);
  const [entfernt, setEntfernt] = useState(null);
  const [konfig, setKonfig] = useState(() => ({ ...STANDARD_KONFIG, ...laden('hs-konfig', {}) }));
  const [testmodus, setTestmodus] = useState(false);
  const [kontakt, setKontakt] = useState(() => laden('hs-kontakt', { name: '', email: '', telefon: '', nachricht: '' }));
  const [phase, setPhase] = useState('vorschau'); // Offertanfrage: vorschau → kontakt → fertig
  const [verstanden, setVerstanden] = useState(() => laden('hs-verstanden', false) === true);
  const [verstandenFehler, setVerstandenFehler] = useState(false);
  const fokusNach = useRef(null);
  const ueberschrift = useRef(null);

  useEffect(() => speichern('hs-zeilen', zeilen.map(({ raum, laenge, breite }) => ({ raum, laenge, breite }))), [zeilen]);
  useEffect(() => speichern('hs-konfig', konfig), [konfig]);
  useEffect(() => speichern('hs-kontakt', kontakt), [kontakt]);
  useEffect(() => speichern('hs-verstanden', verstanden), [verstanden]);
  useEffect(() => { ueberschrift.current?.focus(); }, [schritt, phase]);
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

  function aendern(id, feld, wert) {
    setZeilen((zs) => zs.map((z) => (z.id === id ? { ...z, [feld]: wert } : z)));
    setApiFehler(null);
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
    if (!verstanden) {
      setVerstandenFehler(true);
      fokusNach.current = 'verstanden';
      setZeilen((zs) => [...zs]);
      return;
    }
    if (!allesGueltig) {
      const i = pruefung.findIndex((p) => p.laenge.fehler || p.breite.fehler);
      fokusNach.current = `${pruefung[i].laenge.fehler ? 'laenge' : 'breite'}-${zeilen[i].id}`;
      setZeilen((zs) => [...zs]);
      return;
    }
    const eingaben = zeilen.map((z, i) => ({
      raum: z.raum.trim() || `Teilfläche ${i + 1}`,
      laenge: pruefung[i].laenge.wert,
      breite: pruefung[i].breite.wert,
    }));
    setLaedt(true);
    setApiFehler(null);
    try {
      const antwort = await berechneFlaeche(eingaben, konfig);
      setErgebnis({ eingaben, ...antwort });
      setSchritt(1);
    } catch (err) {
      setApiFehler(err.art || 'nicht-erreichbar');
    } finally {
      setLaedt(false);
    }
  }

  function neueSchaetzung() {
    setZeilen([neueZeile('Wohnzimmer'), neueZeile('Flur')]);
    setBeruehrt({}); setAlleZeigen(false); setErgebnis(null); setPhase('vorschau'); setSchritt(0);
  }
  function testfallLaden(f) {
    setZeilen(ausTestfall(f)); setBeruehrt({}); setAlleZeigen(false); setApiFehler(null); setSchritt(0); setPhase('vorschau');
  }

  return (
    <div className="app">
      <header className="kopf">
        <div className="kopf-innen">
          <p className="marke">Haustechnik Muster AG · Vorab-Schätzung</p>
          <h1>Wie viele Heizschleifen braucht Ihre Fussbodenheizung?</h1>
          <p className="kopf-text">Abmessungen eingeben, Ergebnis verstehen, Offerte anfragen. Dauert etwa 3 Minuten.</p>
        </div>
      </header>

      <nav className="schritte" aria-label="Fortschritt">
        <ol>
          {SCHRITTE.map((s, i) => (
            <li key={s} className={i === schritt ? 'aktiv' : i < schritt ? 'erledigt' : ''} aria-current={i === schritt ? 'step' : undefined}>
              <span className="nr" aria-hidden="true">{i < schritt ? '✓' : i + 1}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
      </nav>

      <main className="inhalt">
        {schritt === 0 && (
          <Erfassen
            zeilen={zeilen} pruefung={pruefung} zeigeFehler={zeigeFehler} laedt={laedt} apiFehler={apiFehler}
            onAendern={aendern} onBlur={(k) => setBeruehrt((b) => ({ ...b, [k]: true }))}
            onHinzufuegen={hinzufuegen} onEntfernen={entfernen} onBerechnen={berechnen}
            ueberschrift={ueberschrift}
            verstanden={verstanden} verstandenFehler={verstandenFehler}
            onVerstanden={(v) => { setVerstanden(v); if (v) setVerstandenFehler(false); }}
          />
        )}
        {schritt === 1 && ergebnis && (
          <Ergebnis ergebnis={ergebnis} ueberschrift={ueberschrift}
            onZurueck={() => setSchritt(0)} onWeiter={() => { setPhase('vorschau'); setSchritt(2); }} />
        )}
        {schritt === 2 && ergebnis && (
          <Offertanfrage ergebnis={ergebnis} kontakt={kontakt} setKontakt={setKontakt} phase={phase} setPhase={setPhase}
            onZurueck={() => setSchritt(1)} onNeu={neueSchaetzung}
            ueberschrift={ueberschrift} />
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
            <p className="klein">Für Demo und Usability-Tests: Pflichtfälle laden und API-Verhalten steuern.</p>
            <div className="chips">
              {TESTFAELLE.map((f) => <button type="button" key={f.name} className="chip" onClick={() => testfallLaden(f)}>{f.name}</button>)}
            </div>
            <label className="schalter">
              <input type="checkbox" checked={konfig.fehlerSimulieren}
                onChange={(e) => setKonfig((k) => ({ ...k, fehlerSimulieren: e.target.checked }))} />
              API-Fehler simulieren (nur Demo-API)
            </label>
            <div className="api-wahl">
              <label><input type="radio" name="modus" checked={konfig.modus === 'demo'} onChange={() => setKonfig((k) => ({ ...k, modus: 'demo' }))} /> Demo-API (simuliert)</label>
              <label><input type="radio" name="modus" checked={konfig.modus === 'live'} onChange={() => setKonfig((k) => ({ ...k, modus: 'live' }))} /> Echte REST-API</label>
              <label className="feld">
                <span>API-URL</span>
                <input type="url" value={konfig.url} onChange={(e) => setKonfig((k) => ({ ...k, url: e.target.value }))} />
              </label>
            </div>
          </section>
        )}
      </footer>
    </div>
  );
}

function Erfassen({ zeilen, pruefung, zeigeFehler, laedt, apiFehler, onAendern, onBlur, onHinzufuegen, onEntfernen, onBerechnen, ueberschrift, verstanden, verstandenFehler, onVerstanden }) {
  const fehlerZahl = pruefung.filter((p, i) => (p.laenge.fehler && zeigeFehler(zeilen[i].id, 'laenge')) || (p.breite.fehler && zeigeFehler(zeilen[i].id, 'breite'))).length;
  return (
    <form onSubmit={onBerechnen} noValidate>
      <h2 tabIndex={-1} ref={ueberschrift}>Räume und Teilbereiche erfassen</h2>
      <p className="lead">Geben Sie für jeden Raum Länge und Breite in Metern ein (je 0.25 bis 20 m). Ist ein Raum nicht rechteckig, teilen Sie ihn in Rechtecke auf.</p>

      <div className={`definition${verstandenFehler ? ' ungueltig' : ''}`}>
        <h3>Was ist eine Heizschleife?</h3>
        <p>Eine Heizschleife ist ein Rohr, das in Schlaufen im Boden verlegt wird. Warmes Wasser fliesst hindurch und wärmt den Boden darüber. Eine Heizschleife kann höchstens 12 m² Boden beheizen. Für grössere Flächen braucht es mehrere Heizschleifen.</p>
        <label className="schalter bestaetigen">
          <input id="verstanden" type="checkbox" checked={verstanden} onChange={(e) => onVerstanden(e.target.checked)}
            aria-describedby={verstandenFehler ? 'verstanden-f' : undefined} />
          Ich habe die Erklärung gelesen.
        </label>
        {verstandenFehler && <p className="feldfehler" id="verstanden-f">Bitte bestätigen Sie zuerst, dass Sie die Erklärung gelesen haben.</p>}
      </div>

      <details className="hilfe">
        <summary>Wie erfasse ich einen L-förmigen Raum?</summary>
        <ol>
          <li>Teilen Sie den Raum gedanklich in zwei Rechtecke auf.</li>
          <li>Messen Sie bei jedem Rechteck Länge und Breite.</li>
          <li>Erfassen Sie jedes Rechteck als eigene Zeile. Für einen Teilbereich wählen Sie «Andere Bezeichnung eingeben» und tippen z. B. «Wohnzimmer Essecke».</li>
        </ol>
        <p>Die Flächen werden zusammengezählt. Komma oder Punkt sind beide möglich (4,5 oder 4.5).</p>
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

      <Grundriss teile={zeilen.map((z, i) => ({
        raum: z.raum.trim() || `Teilfläche ${i + 1}`,
        laenge: pruefung[i].laenge.wert,
        breite: pruefung[i].breite.wert,
      }))} />

      {apiFehler && (
        <div className="meldung fehler" role="alert">
          <strong>Die Berechnung ist im Moment nicht möglich.</strong>
          <p>{apiFehler === 'timeout'
            ? 'Der Berechnungsdienst hat nicht rechtzeitig geantwortet.'
            : apiFehler === 'antwort-ungueltig'
              ? 'Der Berechnungsdienst hat eine unvollständige Antwort geliefert.'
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

function Ergebnis({ ergebnis, onZurueck, onWeiter, ueberschrift }) {
  const { eingaben, teilflaechen, gesamt } = ergebnis;
  const n = anzahlSchleifen(gesamt);
  const knapp = knappInfo(gesamt);
  const exakt = exakterWertFallsGerundet(gesamt);
  const grenzeOben = n * MAX_FLAECHE_PRO_SCHLEIFE;
  return (
    <section>
      <h2 tabIndex={-1} ref={ueberschrift} className="sr-only">Ergebnis</h2>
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

      <Grundriss teile={eingaben} />

      <details className="hilfe" open>
        <summary>So kommt das Ergebnis zustande</summary>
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
        <p className="klein leise">Eine Heizschleife ist ein Rohrkreis im Boden, durch den warmes Wasser fliesst.</p>
      </details>

      <div className="aktionen">
        <button type="button" className="primaer" onClick={onWeiter}>Offertanfrage vorbereiten</button>
        <button type="button" className="sekundaer" onClick={onZurueck}>Eingaben ändern</button>
      </div>
    </section>
  );
}

function Knapp({ knapp, n }) {
  const g = knapp.grenze;
  const text = knapp.lage === 'genau'
    ? `Ihre Fläche liegt genau auf der Grenze von ${g} m². ${n} ${n === 1 ? 'Schleife reicht' : 'Schleifen reichen'} gerade noch; schon etwas mehr Fläche würde eine weitere Schleife nötig machen.`
    : knapp.lage === 'darueber'
      ? `Ihre Fläche liegt nur ${formatM2(knapp.abstand)} m² über der Grenze von ${g} m². Wäre sie etwas kleiner, würde eine Schleife weniger reichen.`
      : `Ihre Fläche liegt nur ${formatM2(knapp.abstand)} m² unter der Grenze von ${g} m². Wäre sie etwas grösser, bräuchte es eine Schleife mehr.`;
  return (
    <div className="meldung knapp" role="note">
      <strong>Knappes Ergebnis</strong>
      <p>{text}</p>
      <p>Kleine Messabweichungen können die Anzahl ändern. Messen Sie am besten nach. In der Offertanfrage wird der Hinweis mitgeschickt, damit der Betrieb vor Ort prüft.</p>
      <h4>Was heisst das für Sie?</h4>
      <ul>
        <li><strong>Eine Heizschleife mehr</strong> bedeutet mehr Rohr und etwas mehr Arbeitszeit beim Verlegen. Die Offerte fällt dann entsprechend höher aus.</li>
        <li><strong>Weniger Heizschleifen als nötig</strong> sind keine Sparmöglichkeit: Ein Teil des Bodens würde nicht ausreichend warm, der Raum bliebe stellenweise kühl.</li>
      </ul>
    </div>
  );
}

// Balken: Ausschnitt um das Ergebnis – die Heizschleife darunter, die benötigte und die darüber.
// Jeder Abschnitt = eine Heizschleife à 12 m², Füllung = Gesamtfläche, Knappzonen schraffiert.
function Kapazitaet({ gesamt, n }) {
  const erste = Math.max(1, n - 1);          // erste angezeigte Schleife
  const letzte = Math.max(n, 1) + 1;         // eine Schleife über dem Ergebnis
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
      <p className="klein leise legende"><span className="muster" aria-hidden="true" /> Knappzone: ±{String(KNAPPZONE)} m² um jede 12-m²-Grenze{von > 0 && ` · Ausschnitt ab ${von} m², die Schleifen 1 bis ${erste - 1} sind ebenfalls nötig`}</p>
    </figure>
  );
}

// Offertanfrage in drei Teilschritten: 1. PDF-Inhalt ansehen, 2. Versandart wählen, 3. erst dann Kontaktangaben
function Offertanfrage({ ergebnis, kontakt, setKontakt, phase, setPhase, onZurueck, onNeu, ueberschrift }) {
  const [versuch, setVersuch] = useState(false);
  const [aktion, setAktion] = useState('email'); // 'email' | 'download'
  const { eingaben, teilflaechen, gesamt } = ergebnis;
  const n = anzahlSchleifen(gesamt);
  const knapp = knappInfo(gesamt);
  const fehler = {
    name: !kontakt.name.trim() ? 'Bitte Ihren Namen eingeben.' : null,
    email: !/^\S+@\S+\.\S+$/.test(kontakt.email.trim()) ? 'Bitte eine gültige E-Mail-Adresse eingeben, z. B. name@beispiel.ch.' : null,
  };
  const namensteil = kontakt.name.trim().replace(/[^\p{L}\p{N}]+/gu, '_');
  const mitKontakt = phase === 'kontakt' || (phase === 'fertig' && aktion === 'email');
  const dateiname = `Offertanfrage_Fussbodenheizung${mitKontakt && namensteil ? `_${namensteil}` : ''}.pdf`;
  const pdf = (
    <PdfVorschau dateiname={dateiname} kontakt={mitKontakt ? kontakt : null}
      eingaben={eingaben} teilflaechen={teilflaechen} gesamt={gesamt} n={n} knapp={knapp} />
  );

  // Download braucht keine Kontaktangaben; nur für den E-Mail-Versand an den Betrieb sind sie nötig
  function waehlen(a) { setAktion(a); setVersuch(false); setPhase(a === 'download' ? 'fertig' : 'kontakt'); }
  function abschliessen(e) {
    e.preventDefault();
    setVersuch(true);
    if (fehler.name || fehler.email) {
      document.getElementById(fehler.name ? 'k-name' : 'k-email')?.focus();
      return;
    }
    setPhase('fertig');
  }

  if (phase === 'vorschau') {
    return (
      <section>
        <h2 tabIndex={-1} ref={ueberschrift}>So sieht Ihre Offertanfrage aus</h2>
        <p className="lead">Das PDF enthält Ihre Räume als Grundriss, die Abmessungen und das Ergebnis. Prüfen Sie den Inhalt und wählen Sie dann, wie Sie es verschicken möchten.</p>
        {pdf}
        <div className="aktionen">
          <button type="button" className="primaer" onClick={() => waehlen('email')}>PDF per E-Mail senden</button>
          <button type="button" className="sekundaer" onClick={() => waehlen('download')}>PDF herunterladen</button>
          <button type="button" className="link" onClick={onZurueck}>Zurück zum Ergebnis</button>
        </div>
        <p className="klein leise">Herunterladen geht ohne Angaben. Beim Senden per E-Mail ergänzen Sie Name und E-Mail-Adresse, damit der Betrieb Ihnen antworten kann.</p>
      </section>
    );
  }

  if (phase === 'fertig') {
    return (
      <section>
        <h2 tabIndex={-1} ref={ueberschrift}>{aktion === 'email' ? 'Ihre Offertanfrage ist bereit zum Senden' : 'Ihr PDF ist bereit'}</h2>
        <div className="meldung info" role="status">
          {aktion === 'email'
            ? <>Ihr E-Mail-Programm würde sich jetzt öffnen: an {BETRIEB_EMAIL}, Betreff «Offertanfrage Fussbodenheizung», mit «{dateiname}» im Anhang.</>
            : <>«{dateiname}» würde jetzt heruntergeladen.</>}
          <p className="klein">Prototyp: Dieser Schritt ist simuliert. Es wurde nichts erstellt oder versendet.</p>
        </div>
        {pdf}
        <div className="aktionen">
          {aktion === 'email'
            ? <button type="button" className="sekundaer" onClick={() => setAktion('download')}>PDF zusätzlich herunterladen</button>
            : <button type="button" className="sekundaer" onClick={() => waehlen('email')}>PDF per E-Mail an den Betrieb senden</button>}
          {aktion === 'email' && <button type="button" className="link" onClick={() => setPhase('kontakt')}>Kontaktangaben ändern</button>}
          <button type="button" className="link" onClick={onNeu}>Neue Schätzung</button>
        </div>
      </section>
    );
  }

  return (
    <form onSubmit={abschliessen} noValidate>
      <h2 tabIndex={-1} ref={ueberschrift}>Ihre Kontaktangaben</h2>
      <p className="lead">Name und E-Mail-Adresse kommen ins PDF, damit der Betrieb Ihnen die Offerte schicken kann.</p>
      <div className="formular">
        <Kontaktfeld id="k-name" label="Name" wert={kontakt.name} fehler={versuch && fehler.name} autoComplete="name"
          onChange={(v) => setKontakt((k) => ({ ...k, name: v }))} />
        <Kontaktfeld id="k-email" label="E-Mail" type="email" wert={kontakt.email} fehler={versuch && fehler.email} autoComplete="email"
          onChange={(v) => setKontakt((k) => ({ ...k, email: v }))} />
        <Kontaktfeld id="k-tel" label="Telefon (freiwillig)" type="tel" wert={kontakt.telefon} autoComplete="tel"
          onChange={(v) => setKontakt((k) => ({ ...k, telefon: v }))} />
        <label className="feld">
          <span>Nachricht (freiwillig)</span>
          <textarea rows={3} value={kontakt.nachricht} placeholder="z. B. gewünschter Zeitraum oder Bodenbelag"
            onChange={(e) => setKontakt((k) => ({ ...k, nachricht: e.target.value }))} />
        </label>
      </div>
      <div className="aktionen">
        <button type="submit" className="primaer">{aktion === 'email' ? 'PDF per E-Mail senden' : 'PDF herunterladen'}</button>
        <button type="button" className="sekundaer" onClick={() => setPhase('vorschau')}>Zurück zur Vorschau</button>
      </div>
    </form>
  );
}

function Kontaktfeld({ id, label, wert, fehler, onChange, type = 'text', autoComplete }) {
  return (
    <label className={`feld${fehler ? ' ungueltig' : ''}`}>
      <span>{label}</span>
      <input id={id} type={type} value={wert} autoComplete={autoComplete} onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!fehler} aria-describedby={fehler ? `${id}-f` : undefined} />
      {fehler && <span className="feldfehler" id={`${id}-f`}>{fehler}</span>}
    </label>
  );
}

// Massstäblicher Grundriss der eingegebenen Teilflächen – macht Eingabefehler sichtbar (z. B. Flur grösser als Küche)
function Grundriss({ teile, kompakt = false }) {
  const box = useRef(null);
  const [breitePx, setBreitePx] = useState(680);
  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setBreitePx(Math.max(240, e.contentRect.width)));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  const gueltig = teile.filter((t) => t.laenge > 0 && t.breite > 0);
  const fehlend = teile.length - gueltig.length;
  const fmt = (v) => v.toLocaleString('de-CH', { maximumFractionDigits: 2 });

  // Massstab: grösster Raum passt in die Breite, höchstens 56 px pro Meter
  const laengste = gueltig.length ? Math.max(...gueltig.map((t) => t.laenge)) : 1;
  const gesamtLaenge = gueltig.reduce((a, t) => a + t.laenge, 0) + 0.8 * Math.max(0, gueltig.length - 1);
  const m = Math.min(56, (breitePx - 4) / Math.max(laengste, Math.min(gesamtLaenge, 14)));
  const LABEL = 44, LUECKE = 20, MIN = 6;
  let x = 0, y = 0, zeile = 0;
  const lagen = gueltig.map((t) => {
    const w = Math.max(MIN, t.laenge * m), h = Math.max(MIN, t.breite * m);
    const platz = Math.max(w, 110);
    if (x > 0 && x + platz > breitePx) { x = 0; y += zeile + LABEL + LUECKE; zeile = 0; }
    const lage = { ...t, x, y, w, h };
    x += platz + LUECKE; zeile = Math.max(zeile, h);
    return lage;
  });
  const H = y + zeile + LABEL + 24;
  const W = breitePx;

  return (
    <figure className={`grundriss${kompakt ? ' kompakt' : ''}`} ref={box}>
      <figcaption>{kompakt ? 'Grundriss (massstäblich)' : 'Ihre Räume im Grundriss (massstäblich)'}</figcaption>
      {!gueltig.length ? (
        <p className="klein leise">Sobald Länge und Breite eingetragen sind, erscheinen Ihre Räume hier massstäblich.</p>
      ) : (
        <svg width={W} height={H} viewBox={`-1 -1 ${W + 2} ${H}`} role="img"
          aria-label={`Grundriss: ${gueltig.map((t) => `${t.raum} ${fmt(t.laenge)} mal ${fmt(t.breite)} Meter`).join(', ')}`}>
          <defs>
            <pattern id={kompakt ? 'raster-pdf' : 'raster'} width={m} height={m} patternUnits="userSpaceOnUse">
              <path d={`M ${m} 0 L 0 0 0 ${m}`} fill="none" className="raster-linie" />
            </pattern>
          </defs>
          {lagen.map((l, i) => (
            <g key={i}>
              <rect x={l.x} y={l.y} width={l.w} height={l.h} className="raum-flaeche" />
              {m >= 8 && <rect x={l.x} y={l.y} width={l.w} height={l.h} fill={kompakt ? 'url(#raster-pdf)' : 'url(#raster)'} />}
              <rect x={l.x} y={l.y} width={l.w} height={l.h} className="raum-rand" />
              <text x={l.x} y={l.y + l.h + 18} className="raum-name">{l.raum}</text>
              <text x={l.x} y={l.y + l.h + 35} className="raum-mass">{fmt(l.laenge)} × {fmt(l.breite)} m</text>
            </g>
          ))}
          <g transform={`translate(0 ${H - 8})`}>
            <line x1="0" x2={Math.max(m, 2)} y1="0" y2="0" className="massstab" />
            <text x={Math.max(m, 2) + 6} y="4" className="raum-mass">1 m</text>
          </g>
        </svg>
      )}
      {!kompakt && fehlend > 0 && gueltig.length > 0 && <p className="klein leise">{fehlend === 1 ? 'Eine Teilfläche wird' : `${fehlend} Teilflächen werden`} angezeigt, sobald Länge und Breite gültig sind.</p>}
      {!kompakt && gueltig.length > 0 && <p className="klein leise">Passen die Grössenverhältnisse nicht zu Ihren Räumen? Dann prüfen Sie die Abmessungen.</p>}
    </figure>
  );
}

// Vorschau des PDFs (im Prototyp nur dargestellt, nicht wirklich erzeugt)
function PdfVorschau({ dateiname, kontakt, eingaben, teilflaechen, gesamt, n, knapp }) {
  const datum = new Date().toLocaleDateString('de-CH', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const exakt = exakterWertFallsGerundet(gesamt);
  return (
    <figure className="pdf">
      <figcaption className="pdf-datei"><span aria-hidden="true" className="pdf-icon">PDF</span> {dateiname}</figcaption>
      <div className="pdf-seite">
        <div className="pdf-kopf">
          <strong>Haustechnik Muster AG</strong>
          <span>{datum}</span>
        </div>
        <h3>Offertanfrage Fussbodenheizung</h3>
        {kontakt ? (
          <dl className="pdf-kontakt">
            <dt>Name</dt><dd>{kontakt.name}</dd>
            <dt>E-Mail</dt><dd>{kontakt.email}</dd>
            {kontakt.telefon && <><dt>Telefon</dt><dd>{kontakt.telefon}</dd></>}
          </dl>
        ) : (
          <p className="pdf-platzhalter">Beim Senden per E-Mail werden hier Ihre Kontaktangaben ergänzt.</p>
        )}
        <Grundriss teile={eingaben} kompakt />
        <table className="aufstellung">
          <thead><tr><th>Raum / Teilbereich</th><th className="zahl">Abmessungen</th><th className="zahl">Fläche</th></tr></thead>
          <tbody>
            {eingaben.map((e, i) => <tr key={i}><td>{e.raum}</td><td className="zahl">{e.laenge} m × {e.breite} m</td><td className="zahl">{formatM2(teilflaechen[i])} m²</td></tr>)}
          </tbody>
          <tfoot>
            <tr><td colSpan={2}>Gesamtfläche</td><td className="zahl">{formatM2(gesamt)} m²{exakt && ` (genau ${exakt})`}</td></tr>
            <tr><td colSpan={2}>Geschätzte Heizschleifen</td><td className="zahl">{n}</td></tr>
          </tfoot>
        </table>
        {knapp && <p className="pdf-hinweis">Knappes Ergebnis (nahe {knapp.grenze} m²): Bitte Abmessungen vor Ort prüfen.</p>}
        {kontakt?.nachricht && <p><strong>Nachricht:</strong> {kontakt.nachricht}</p>}
        <p className="pdf-fuss">Unverbindliche Schätzung aus dem Online-Schätztool (1 Heizschleife deckt höchstens 12 m²).</p>
      </div>
    </figure>
  );
}
