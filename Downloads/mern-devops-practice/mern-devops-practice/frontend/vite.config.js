import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In local development (npm run dev) Vite forwards /api calls to the backend,
// so the frontend code uses the same relative /api paths as production.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
});
