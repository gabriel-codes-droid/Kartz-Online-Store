/// <reference types="node" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite dev server: proxies /api -> backend (port 8080) and serves uploaded
// images from the same origin.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5185, // Changed from 5174 to 5185 so it does not conflict
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
