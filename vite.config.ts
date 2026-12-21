import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' keeps the built site working on GitHub Pages project subpaths
// (https://<user>.github.io/<repo>/) as well as at a domain root on Vercel.
export default defineConfig({
  plugins: [react()],
  base: './',
});
