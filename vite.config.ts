/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { resolveBase } from './config/base.ts'
import { cspPlugin } from './config/csp.ts'

// BASE_PATH no es secreto: solo indica la ruta de publicación (p. ej. /ArmarIA/).
// No se usan variables VITE_* para nada sensible: Vite las incrusta en el bundle.
const base = resolveBase(process.env.BASE_PATH)

export default defineConfig({
  base,
  plugins: [
    react(),
    cspPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // se registra desde main.tsx (sin <script> inline, compatible con la CSP)
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'ArmarIA',
        short_name: 'ArmarIA',
        description: 'Armario virtual personal',
        lang: 'es',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html}'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'config/**/*.test.ts'],
  },
})
