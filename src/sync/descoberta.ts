// SPDX-FileCopyrightText: 2026 Space-Red-06 e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Cofre } from '../cofre/cofre'
import { relayPermitido } from './enderecoRelay'
import { configurarRelay, relayConfigurado, relayDesligado } from './sincronizar'

/** Nome que o relay devolve em /saude, para não confundir com uma página qualquer que responda 200. */
const SERVICO = 'prontuario-livre-relay'
const ESPERA_MS = 8_000

/** Tira hash, consulta e nome de arquivo do fim: "https://x.dev/index.html#/a" vira "https://x.dev". */
function normalizar(endereco: string): string | null {
  let url: URL
  try {
    url = new URL(endereco.trim())
  } catch {
    return null
  }
  // http só no próprio computador: fora dele, o token do cofre passaria aberto pela rede.
  if (!relayPermitido(url.href)) return null
  url.hash = ''
  url.search = ''
  url.pathname = url.pathname.replace(/\/[^/]*\.[^/]*$/, '/')
  return url.href.replace(/\/+$/, '')
}

/**
 * Acha o relay a partir do endereço do app ou do próprio relay.
 * No site publicado pela Cloudflare o relay fica em /api; um relay próprio responde na raiz.
 * Devolve a base que respondeu, ou null.
 */
export async function descobrirRelay(endereco: string, buscar: typeof fetch = (...a) => fetch(...a)): Promise<string | null> {
  const base = normalizar(endereco)
  if (!base) return null
  const candidatos = base.endsWith('/api') ? [base] : [`${base}/api`, base]
  for (const c of candidatos) {
    try {
      const r = await buscar(`${c}/saude`, { signal: AbortSignal.timeout(ESPERA_MS) })
      if (!r.ok) continue
      const corpo = (await r.json()) as { servico?: unknown }
      if (corpo?.servico === SERVICO) return c
    } catch {
      /* não respondeu ou não é JSON: tenta o próximo */
    }
  }
  return null
}

/** Endereço do site de onde o app foi aberto, ou null no programa de desktop. */
export function enderecoDoSite(): string | null {
  if (typeof window === 'undefined' || '__TAURI_INTERNALS__' in window) return null
  const { protocol, hostname, href } = window.location
  if (protocol !== 'https:' && protocol !== 'http:') return null
  if (hostname === 'tauri.localhost') return null
  return new URL('./', href.split('#')[0]).href
}

/** Endereço do app gravado no build do programa de desktop (variável VITE_ENDERECO_APP), se houver. */
export function enderecoDoBuild(): string | null {
  const v = import.meta.env.VITE_ENDERECO_APP as string | undefined
  return v && /^https?:\/\//.test(v) ? v : null
}

/** Endereço público do app para o QR code: o site atual, o do build ou o deduzido do relay. */
export function enderecoPublicoPadrao(relay: string | undefined): string {
  const doRelay = relay?.endsWith('/api') ? `${relay.slice(0, -4)}/` : null
  return enderecoDoSite() ?? enderecoDoBuild() ?? doRelay ?? ''
}

/**
 * Se o cofre ainda não tem relay (e a pessoa não desligou a sincronização), procura um no próprio
 * site ou no endereço gravado no build. Devolve o relay em uso depois disso.
 */
export async function configurarRelayAutomatico(cofre: Cofre, buscar?: typeof fetch): Promise<string | undefined> {
  const atual = await relayConfigurado(cofre)
  if (atual || (await relayDesligado(cofre))) return atual
  for (const endereco of [enderecoDoSite(), enderecoDoBuild()]) {
    if (!endereco) continue
    const achado = await descobrirRelay(endereco, buscar)
    if (achado) {
      await configurarRelay(cofre, achado)
      return achado
    }
  }
  return undefined
}
