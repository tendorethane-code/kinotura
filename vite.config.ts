import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';
// @ts-expect-error plain JS build helper
import { writeFallbackFonts } from './tools/fallback-fonts.mjs';
// @ts-expect-error plain JS build helper
import { i18nPlugin } from './tools/i18n.mjs';

// GitHub Pages serves the app at /kinotura/.
export default defineConfig({
  base: process.env.KINOTURA_BASE ?? '/kinotura/',
  plugins: [
    i18nPlugin(),
    // PDF fallback fonts (CJK, symbols, emoji) copied to public/fonts/fb before every build/dev start.
    { name: 'kinotura-fallback-fonts', buildStart: () => void writeFallbackFonts() },
    VitePWA({
      registerType: 'prompt', // save-gated update bar in main.ts, never an automatic reload
      workbox: {
        // + Courier Prime WOFF: embedded in every PDF (src/main.ts courierPrimeBytes), so export works offline.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}', 'assets/courier-prime-latin-*.woff', 'assets/inter-latin-700-normal-*.woff', 'assets/*.mjs'],
        // The introduction page is read online; it must not open the app in its place.
        globIgnores: ['fonts/fb/**', 'tentang/**'],
        navigateFallbackDenylist: [/\/tentang(\/|$)/],
        // Fallback fonts are fetched only when a PDF needs them, then kept for offline use.
        runtimeCaching: [{ urlPattern: /\/fonts\/fb\//, handler: 'CacheFirst', options: { cacheName: 'kinotura-pdf-fonts', expiration: { maxEntries: 300 } } }],
      },
      includeAssets: ['icon.svg', 'apple-touch-icon.png', 'icon-maskable-512.png'],
      manifest: {
        name: 'Kinotura',
        short_name: 'Kinotura',
        description: 'Nulis naskah film, series, dan teater. Buka/simpan .fdx.',
        lang: 'id',
        theme_color: '#16161c',
        background_color: '#16161c',
        display: 'standalone',
        // Installed on Windows, Mac or ChromeOS: "Buka dengan Kinotura" for script files.
        file_handlers: [
          { action: './', accept: { 'application/x-kinotura': ['.kinotura'], 'application/x-finaldraft': ['.fdx'], 'text/x-fountain': ['.fountain'] } },
        ],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    environment: 'node',
  },
});
