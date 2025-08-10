import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  plugins: [
    svelte({
      compilerOptions: {
        // compile components to a pure render() (SSR) function
        generate: 'ssr',
        hydratable: false,
        dev: false
      }
    })
  ],
  optimizeDeps: { exclude: ['neo-blessed','blessed', 'node-html-parser'] },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    minify: false,
    sourcemap: true,
    lib: {
      entry: 'src/console/main.js',
      formats: ['cjs'],
      fileName: () => 'console.cjs'
    },
    rollupOptions: {
      external: ['neo-blessed','blessed', 'node-html-parser']
    }
  }
});
