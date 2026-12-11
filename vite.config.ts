// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync } from 'node:fs'

const versao = (JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }).version

// base relativa: o mesmo build serve em qualquer endereço e dentro do Tauri.
export default defineConfig({
  base: './',
  define: { __VERSAO_APP__: JSON.stringify(versao) },
  plugins: [
    react(),
    VitePWA({
      // 'prompt': a versão nova espera, e o app decide a hora de recarregar sem perder texto (src/ui/atualizacao.ts).
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Anotador: prontuário e ciclos',
        short_name: 'Anotador',
        description: 'Prontuário de psicologia com acompanhamento de ciclo menstrual, humor e sono. Dados cifrados no aparelho.',
        lang: 'pt-BR',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#f6f5f2',
        theme_color: '#2c5f8a',
        icons: [
          { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icone-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Na primeira visita, o service worker já controla a página (funciona sem internet sem recarregar).
        clientsClaim: true,
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // OCR (Tesseract, ~4 MB) e leitor de PDF só baixam quando alguém importa um arquivo; depois ficam
        // guardados para funcionar sem internet.
        globIgnores: ['ocr/**', '**/pdf.worker*', '**/assets/pdf-*.js'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/ocr/') || /\/assets\/pdf[-.]/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'leitores-de-arquivo', expiration: { maxEntries: 12 } },
          },
        ],
        navigateFallback: 'index.html',
        // /api é o servidor de sincronização (Worker da Cloudflare): nunca responder do cache.
        // /diario/ é o app da paciente (outra entrada): nunca cair no index.html do prontuário.
        navigateFallbackDenylist: [/^\/api\//, /\/diario\//],
      },
    }),
  ],
  build: {
    rollupOptions: {
      // Duas entradas: o prontuário (index.html) e o diário da paciente (diario/index.html). Ver docs/DIARIO.md.
      input: { main: 'index.html', diario: 'diario/index.html' },
    },
  },
  server: {
    // Tauri usa a porta fixa em desenvolvimento.
    port: 5173,
    strictPort: true,
    // Em desenvolvimento, /api vai para o relay local (npm run relay), como no site publicado.
    proxy: { '/api': 'http://127.0.0.1:8787' },
  },
  test: {
    environment: 'node',
  },
})
