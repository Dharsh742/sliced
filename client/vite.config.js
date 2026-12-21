import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // let the client import ../shared/splitMath.js (same maths as the server)
    fs: { allow: ['..'] },
    // during development, send /api calls to the Express server
    proxy: { '/api': 'http://localhost:5000' },
  },
});
