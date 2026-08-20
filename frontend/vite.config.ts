/// <reference types="node" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite dev server: proxies /api -> backend (port 8080) and serves uploaded
// images from the same origin.
export default defineConfig({
  plugins: [react()],
    server: {
    // 🚀 THE FIX: Forces absolute IPv4 resolution so ports overlap & trigger auto-incrementing
    host: '127.0.0.1', 
    strictPort: false,
    open: true, // Keep this if you want it to auto-open your browser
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
