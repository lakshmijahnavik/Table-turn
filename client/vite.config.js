import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // In development, any request to /api is forwarded to Express.
    // The browser sees one origin, so we do not need CORS.
    proxy: { '/api': 'http://localhost:5050' },
  },
});
