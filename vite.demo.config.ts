import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';

// Offline demo build (file://): relative base + single inlined chunk so
// no external module files are needed (module scripts are blocked on
// file://). Atlas/rigs/fonts are embedded by build-demo-v4.py.
export default defineConfig(() => {
  return {
    base: './',
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': new URL('.', import.meta.url).pathname,
      },
    },
    build: {
      outDir: 'dist-demo',
      emptyOutDir: true,
      chunkSizeWarningLimit: 100000,
      rollupOptions: {
        output: {
          inlineDynamicImports: true,
        },
      },
    },
  };
});
