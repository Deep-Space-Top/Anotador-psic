// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { aplicarAparencia, lerAparencia } from './ui/preferenciasAparencia'
import { marcarAtualizacao } from './ui/atualizacao'
import './estilos.css'
import './ui/aparencia.css'

// Antes do primeiro desenho, para a tela não piscar no tema ou tamanho errado.
aplicarAparencia(lerAparencia())

// No programa de desktop (Tauri) o service worker não é necessário: os arquivos já vêm no instalador.
const noTauri = '__TAURI_INTERNALS__' in window
if (!noTauri && 'serviceWorker' in navigator) {
  // Versão nova fica em espera até não haver nada a perder (ui/atualizacao.ts).
  void import('virtual:pwa-register').then(({ registerSW }) => {
    const atualizar = registerSW({ immediate: true, onNeedRefresh: () => marcarAtualizacao(() => void atualizar(true)) })
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
