import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The voice API runs as its own tiny Node process (server/voice.mjs) so the
// Deepgram key never enters the bundle. In dev and preview we proxy /api to it,
// which keeps the front end on one origin (no CORS, no mixed content).
const proxy = {
  '/api': { target: 'http://127.0.0.1:8787', changeOrigin: true },
};

export default defineConfig({
  plugins: [react()],
  base: './',
  server: { host: '0.0.0.0', port: 5173, allowedHosts: true, proxy },
  preview: { host: '0.0.0.0', port: 4173, allowedHosts: true, proxy },
  build: { chunkSizeWarningLimit: 2200 },
});
