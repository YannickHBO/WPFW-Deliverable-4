import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import imageSizes from './imageSizes.js';

export default defineConfig(({ mode }) => ({
  plugins: [react(), imageSizes()],
  server: {
    port: 5173,
    // Forward /api/* to the ASP.NET Core Portfolio API during development,
    // so the browser sees one origin and no CORS configuration is needed.
    // Is your API on another port? Put VITE_API_TARGET=http://localhost:... in client/.env.local.
    proxy: {
      '/api': loadEnv(mode, process.cwd()).VITE_API_TARGET ?? 'http://localhost:5080'
    }
  }
}));
