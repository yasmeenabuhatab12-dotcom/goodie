import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: "Goodie | قوتي",
        short_name: 'قوتي',
        description: 'Rescue surplus food from Amman bakeries, restaurants and cafés at half price or less.',
        lang: 'ar', dir: 'rtl', start_url: '/explore', display: 'standalone',
        background_color: '#FBF6EC', theme_color: '#5A2D94',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        navigateFallbackDenylist: [/^\/api/],
        runtimeCaching: [
          { urlPattern: /^https:\/\/[a-d]\.basemaps\.cartocdn\.com\//, handler: 'CacheFirst', options: { cacheName: 'osm-tiles', expiration: { maxEntries: 300, maxAgeSeconds: 7 * 86400 } } },
          { urlPattern: /\/api\/bags/, handler: 'NetworkFirst', options: { cacheName: 'bags', networkTimeoutSeconds: 4 } },
        ],
      },
    }),
  ],
  server: { host: true, port: 5173, proxy: { '/api': 'http://localhost:4000' } },
  preview: { host: true, port: 4173, proxy: { '/api': 'http://localhost:4000' } },
});
