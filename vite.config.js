import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [react()],
  // "@/..." = src/... (used by components added with shadcn / React Bits)
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    port: 5173,
    // /api/* → the auth server (server/index.js), so the browser never needs the OTP key
    proxy: { '/api': { target: 'http://localhost:8787', changeOrigin: true } },
  },
});
