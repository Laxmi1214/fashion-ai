import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:8787',
      '/generated': 'http://localhost:8787',
      '/uploads': 'http://localhost:8787',
      '/garments': 'http://localhost:8787',
    },
  },
});
