// Anbindung an die bereitgestellte REST-API zur Flächenberechnung.
// Alles, was von der echten API abhängt, steht in DIESER Datei.
//
// Bereitgestellte API: Docker-Image container-registry.gugel.dev/group12/math-formulas:v1.2 (Quarkus, Port 8888).
//   POST /v1/rectangle/area   Body {"a": Länge in m, "b": Breite in m}   Antwort {"area": m²}
//   Basic-Auth restUser:changeit (so in der API selbst beschrieben).
//   Fachliche Fehler kommen mit HTTP 200 und {"messageOutputList":[{message, messageType}]} zurück,
//   z. B. "RectangleInput.a.isNegativeOrZero" (ERROR) oder "RectangleInput.a.isNull" (MANDATORY).
// Die API hat keinen Summen-Endpunkt: pro Teilfläche ein Aufruf, die Summe bildet der Client aus den
// exakten API-Werten (ohne Zwischenrundung). Die API sendet keine CORS-Header, darum läuft der Aufruf
// im Dev-Server über den Proxy /mathapi (siehe vite.config.js).
//
// Der Rest der App erwartet nur:
//   { teilflaechen: [Zahl, ...]  // Fläche je Teilfläche in m², gleiche Reihenfolge (von der API)
//     gesamt: Zahl,               // Summe der API-Werte in m² (nicht gerundet)
//     nachweis: {...} }           // Belege, dass die Werte von der API stammen (für die Anzeige)
//
// Die App berechnet KEINE Fläche selbst: Es gibt keine simulierte API mehr. Ohne laufende API
// erscheint die Fehlermeldung «Der Berechnungsdienst ist nicht erreichbar».

export const API_URL = '/mathapi/v1/rectangle/area';
const API_AUTH = 'Basic ' + btoa('restUser:changeit');

export const STANDARD_KONFIG = {
  url: API_URL, // läuft über den Proxy des Dev-Servers ("npm run dev"), siehe vite.config.js
};

const TIMEOUT_MS = 10000; // NFA2: spätestens nach 10 s eine Rückmeldung

export class ApiFehler extends Error {
  constructor(art) {
    super(art);
    this.art = art; // 'timeout' | 'nicht-erreichbar' | 'antwort-ungueltig' | 'eingabe-abgelehnt'
  }
}

export async function berechneFlaeche(teilflaechen, konfig) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await liveBerechnen(teilflaechen, konfig.url, controller.signal);
  } catch (e) {
    if (e instanceof ApiFehler) throw e;
    if (e.name === 'AbortError') throw new ApiFehler('timeout');
    throw new ApiFehler('nicht-erreichbar');
  } finally {
    clearTimeout(timer);
  }
}

async function liveBerechnen(teilflaechen, url, signal) {
  const start = performance.now();
  const antworten = await Promise.all(teilflaechen.map((t) => rechteckFlaeche(t, url, signal)));
  const werte = antworten.map((a) => a.flaeche);
  return {
    teilflaechen: werte,
    gesamt: werte.reduce((s, w) => s + w, 0), // Summe der API-Werte (die API hat keinen Summen-Endpunkt)
    nachweis: {
      quelle: 'REST-API',
      endpunkt: 'POST /v1/rectangle/area',
      url,
      aufrufe: antworten.length,
      dauerMs: Math.round(performance.now() - start),
      zeitpunkt: new Date().toISOString(),
      rohantworten: antworten.map((a) => a.roh), // Antworttext der API, unverändert
    },
  };
}

async function rechteckFlaeche(t, url, signal) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: API_AUTH },
    body: JSON.stringify({ a: t.laenge, b: t.breite }),
    signal,
  });
  // 5xx/404 bzw. Proxy-Fehler (Container gestoppt) = Dienst nicht erreichbar; 401/403 = falsch konfiguriert.
  if (!res.ok) throw new ApiFehler(res.status === 401 || res.status === 403 ? 'antwort-ungueltig' : 'nicht-erreichbar');
  const roh = await res.text();
  let daten;
  try { daten = JSON.parse(roh); } catch { throw new ApiFehler('antwort-ungueltig'); }
  return { flaeche: mapAntwort(daten), roh };
}

// Antwort der API ({"area": m²} oder {"messageOutputList": [...]}) in eine Zahl übersetzen.
export function mapAntwort(daten) {
  const meldungen = daten?.messageOutputList ?? [];
  if (meldungen.some((m) => m?.messageType === 'ERROR' || m?.messageType === 'MANDATORY')) {
    throw new ApiFehler('eingabe-abgelehnt');
  }
  const flaeche = daten?.area;
  if (!Number.isFinite(flaeche) || flaeche <= 0) throw new ApiFehler('antwort-ungueltig');
  return flaeche;
}
