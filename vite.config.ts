import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves the app at /kinotura/.
export default defineConfig({
  base: process.env.KINOTURA_BASE ?? '/kinotura/',
  plugins: [
    VitePWA({
      registerType: 'prompt', // save-gated update bar in main.ts, never an automatic reload
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
      includeAssets: ['icon.svg', 'apple-touch-icon.png', 'icon-maskable-512.png'],
      manifest: {
        name: 'Kinotura',
        short_name: 'Kinotura',
        description: 'Nulis naskah film, series, dan teater. Buka/simpan .fdx.',
        lang: 'id',
        theme_color: '#16161c',
        background_color: '#16161c',
        display: 'standalone',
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
