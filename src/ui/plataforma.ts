// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

/** Programa de desktop (Tauri) em vez do navegador: ali não há instalação de PWA nem service worker. */
export function ehDesktop(): boolean {
  return '__TAURI_INTERNALS__' in window
}

/** App já instalado na tela inicial (Android, computador) ou aberto pela tela inicial do iPhone. */
export function ehInstalado(): boolean {
  const modoApp = typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches
  return modoApp || (navigator as Navigator & { standalone?: boolean }).standalone === true
}
