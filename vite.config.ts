import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Use '/' during local dev server so public/ assets serve cleanly,
// and relative './' for production builds on GitHub Pages.
export default defineConfig(({ command }) => ({
  base: command === 'serve' ? '/' : './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
}));
