import { defineConfig } from 'vite';

// Modes:
//   (default)    builds both pages (Geopolitik + Tower Defense) into dist/
//   spielhalle   builds only Geopolitik into dist-spielhalle/ for the web arcade
//                (packed as ZIP by `npm run pack:spielhalle`)
export default defineConfig(({ mode }) => {
  const spielhalle = mode === 'spielhalle';
  return {
    root: '.',
    base: './',
    build: {
      outDir: spielhalle ? 'dist-spielhalle' : 'dist',
      emptyOutDir: true,
      assetsDir: 'assets',
      // produce self-contained build for direct HTML opening
      rollupOptions: {
        input: spielhalle
          ? { main: 'index.html' }
          : { main: 'index.html', tower: 'old-index.html' },
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
    },
  };
});
