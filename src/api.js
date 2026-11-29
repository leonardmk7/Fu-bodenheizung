// Anbindung an die bereitgestellte REST-API zur Flächenberechnung.
// Alles, was von der echten API abhängt, steht in DIESER Datei.
//
// TODO Gruppe: Endpoint, Request- und Response-Format an die API-Dokumentation anpassen
// (Funktion liveBerechnen + mapAntwort). Der Rest der App erwartet nur:
//   { teilflaechen: [Zahl, ...]  // Fläche je Teilfläche in m², gleiche Reihenfolge
//     gesamt: Zahl }              // Summe in m² (exakter API-Wert)

export const STANDARD_KONFIG = {
  modus: 'demo', // 'demo' = simulierte API im Browser, 'live' = echte REST-API
  url: 'http://localhost:8080/api/flaeche', // Platzhalter – echte URL eintragen
  fehlerSimulieren: false,
};

const TIMEOUT_MS = 10000; // NFA2: spätestens nach 10 s eine Rückmeldung

export class ApiFehler extends Error {
  constructor(art) {
    super(art);
    this.art = art; // 'timeout' | 'nicht-erreichbar' | 'antwort-ungueltig'
  }
}

export async function berechneFlaeche(teilflaechen, konfig) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return konfig.modus === 'live'
      ? await liveBerechnen(teilflaechen, konfig.url, controller.signal)
      : await demoBerechnen(teilflaechen, konfig.fehlerSimulieren, controller.signal);
  } catch (e) {
    if (e instanceof ApiFehler) throw e;
    if (e.name === 'AbortError') throw new ApiFehler('timeout');
    throw new ApiFehler('nicht-erreichbar');
  } finally {
    clearTimeout(timer);
  }
}

async function liveBerechnen(teilflaechen, url, signal) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      flaechen: teilflaechen.map((t) => ({ laenge: t.laenge, breite: t.breite })),
    }),
    signal,
  });
  if (!res.ok) throw new ApiFehler('nicht-erreichbar');
  return mapAntwort(await res.json(), teilflaechen.length);
}

// Antwort der API in das interne Format übersetzen – an die echte Antwortstruktur anpassen.
function mapAntwort(daten, anzahl) {
  const teil = daten?.teilflaechen ?? daten?.flaechen ?? [];
  const werte = teil.map((x) => (typeof x === 'number' ? x : x?.flaeche));
  const gesamt = daten?.gesamt ?? daten?.gesamtflaeche ?? daten?.summe;
  const gueltig = werte.length === anzahl && werte.every(Number.isFinite) && Number.isFinite(gesamt);
  if (!gueltig) throw new ApiFehler('antwort-ungueltig');
  return { teilflaechen: werte, gesamt };
}

// Simulierte API: gleiche Schnittstelle, kleine Verzögerung, optional Ausfall.
function demoBerechnen(teilflaechen, fehler, signal) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => {
      if (fehler) return reject(new ApiFehler('nicht-erreichbar'));
      const werte = teilflaechen.map((x) => x.laenge * x.breite);
      resolve({ teilflaechen: werte, gesamt: werte.reduce((s, w) => s + w, 0) });
    }, 700);
    signal.addEventListener('abort', () => {
      clearTimeout(t);
      reject(Object.assign(new Error('abort'), { name: 'AbortError' }));
    });
  });
}
