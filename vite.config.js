import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// "npm run dev" für die Entwicklung, "npm run build" erzeugt eine einzelne HTML-Datei in dist/
// Proxy: Die Rechen-API (Docker, Port 8888) sendet keine CORS-Header. Der Dev-Server leitet darum
// /mathapi/... an die API weiter, so bleibt der Aufruf aus Sicht des Browsers auf derselben Origin.
// Andere API-Adresse: MATHAPI_URL=http://host:port npm run dev
const API_ZIEL = process.env.MATHAPI_URL || 'http://localhost:8888';

export default defineConfig({
  plugins: [react(), viteSingleFile()],
  server: {
    proxy: {
      '/mathapi': { target: API_ZIEL, changeOrigin: true, rewrite: (p) => p.replace(/^\/mathapi/, '') },
    },
  },
});
