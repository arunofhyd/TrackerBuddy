import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Build target: ONE self-contained index.html for easy sharing / testing.
// All JS + CSS + assets are inlined. i18n is bundled at build time.
export default defineConfig({
  plugins: [viteSingleFile()],
  build: {
    outDir: 'dist-single',
    sourcemap: false,
    minify: 'terser',
    terserOptions: {
      compress: { drop_console: true, drop_debugger: true },
    },
    // Inline ALL assets regardless of size so nothing is left external.
    assetsInlineLimit: 100000000,
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        inlineDynamicImports: true, // collapse dynamic imports into one bundle
      },
    },
  },
});
