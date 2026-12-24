import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // /api/* → the auth server (server/index.js), so the browser never needs the OTP key
    proxy: { '/api': { target: 'http://localhost:8787', changeOrigin: true } },
  },
});
