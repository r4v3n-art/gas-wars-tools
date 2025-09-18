import { defineConfig } from 'vite';
import fs from 'fs';

export default defineConfig({
  root: '.',
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
  server: {
    port: 3000,
    open: true,
    // Enable HTTPS for WebUSB if certificates exist
    https: fs.existsSync('certs/cert.pem') && fs.existsSync('certs/key.pem') ? {
      key: fs.readFileSync('certs/key.pem'),
      cert: fs.readFileSync('certs/cert.pem')
    } : false,
  },
  optimizeDeps: {
    include: ['three'],
  },
});
