// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Endereços de relay aceitos: https em qualquer lugar e http só no próprio computador (localhost,
 * 127.0.0.1 ou [::1]), para desenvolvimento. Em http, o token do cofre viajaria aberto pela rede.
 */
export function relayPermitido(endereco: string): boolean {
  let url: URL
  try {
    url = new URL(endereco.trim())
  } catch {
    return false
  }
  if (url.protocol === 'https:') return true
  return url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]')
}

export const ERRO_RELAY_HTTP = 'O servidor de sincronização precisa de um endereço https. Endereço http só funciona no próprio computador (localhost).'
