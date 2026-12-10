/** Programa de desktop (Tauri) em vez do navegador: ali não há instalação de PWA nem service worker. */
export function ehDesktop(): boolean {
  return '__TAURI_INTERNALS__' in window
}
