import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

import pkg from './package.json' with { type: 'json' };

// "npm run dev:mock" starts Vite in mode "mock": the app then uses a fake backend with sample data.
export default defineConfig(({ mode }) => ({
  // base './' makes the build work in any sub-folder (e.g. GitHub Pages: /michel-mil-web-app/)
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    'import.meta.env.VITE_MOCK': JSON.stringify(mode === 'mock' ? '1' : '')
  },
  // Older iPhones: generate code that Safari 14+ (iOS 14+) understands.
  build: { target: ['es2020', 'safari14'] },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png', 'icons/favicon.svg'],
      manifest: {
        name: 'Michelmil',
        short_name: 'Michelmil',
        description: 'Tu guía personal de restaurantes: ranking, notas y mapa.',
        lang: 'es',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0E1014',
        theme_color: '#0E1014',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Map tiles are not stored by the app: they always come from OpenStreetMap (see the guide).
        navigateFallback: 'index.html'
      }
    })
  ]
}));
