import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// "npm run dev" für die Entwicklung, "npm run build" erzeugt eine einzelne HTML-Datei in dist/
export default defineConfig({ plugins: [react(), viteSingleFile()] });
