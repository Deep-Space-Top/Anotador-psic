// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { deBase64Url } from '../cofre/base64'
import { relayPermitido } from '../sync/enderecoRelay'
import { MODULOS, type Modulo } from './tipos'

/**
 * Link do convite: abre o app da paciente (<site>/diario/) com os dados depois do "#", parte que o
 * navegador não envia ao servidor. Formato: #/convite?v=1&s=<segredo>&p=<pública>&r=<relay>&m=<módulos>&n=<nome>
 */

export interface DadosConvite {
  segredo: string
  publica: string
  relay: string
  modulos: Modulo[]
  nomeProfissional?: string
}

const NOME_MAXIMO = 60

/** Endereço do app da paciente a partir do endereço do app da psicóloga. */
export function enderecoDoDiario(baseApp: string): string {
  const base = baseApp.split('#')[0].split('?')[0].replace(/\/[^/]*\.[^/]*$/, '/')
  return `${base.replace(/\/+$/, '')}/diario/`
}

export function criarLinkConvite(baseDiario: string, d: DadosConvite): string {
  const params = new URLSearchParams({ v: '1', s: d.segredo, p: d.publica, r: d.relay })
  const codigos = MODULOS.filter((m) => d.modulos.includes(m.id)).map((m) => m.codigo).join('')
  if (codigos) params.set('m', codigos)
  const nome = d.nomeProfissional?.trim().slice(0, NOME_MAXIMO)
  if (nome) params.set('n', nome)
  return `${baseDiario.split('#')[0]}#/convite?${params.toString()}`
}

/** Lê o link (ou só o trecho depois do #). Devolve null se não for um convite válido. */
export function lerLinkConvite(hashOuLink: string): DadosConvite | null {
  const texto = hashOuLink.trim()
  const hash = texto.includes('#') ? texto.slice(texto.indexOf('#') + 1) : texto
  const [rota, consulta = ''] = hash.split('?')
  if (rota !== '/convite') return null
  const p = new URLSearchParams(consulta)
  if (p.get('v') !== '1') return null
  const segredo = p.get('s') ?? ''
  const publica = p.get('p') ?? ''
  const relay = p.get('r') ?? ''
  try {
    if (deBase64Url(segredo).length !== 16 || deBase64Url(publica).length !== 65) return null
  } catch {
    return null
  }
  if (!relayPermitido(relay)) return null
  const codigos = p.get('m') ?? ''
  const modulos = MODULOS.filter((m) => codigos.includes(m.codigo)).map((m) => m.id)
  const nome = p.get('n')?.trim().slice(0, NOME_MAXIMO) || undefined
  return { segredo, publica, relay: relay.replace(/\/+$/, ''), modulos, nomeProfissional: nome }
}
