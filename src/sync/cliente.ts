// SPDX-FileCopyrightText: 2026 Space-Red-06 e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Envelope, IdentidadeRelay } from '../cofre/cripto'

export interface RespostaRecebimento {
  envelopes: Envelope[]
  cursor: number
  maisDados: boolean
  /** Muda quando o cofre é apagado no relay e registrado de novo (relays antigos não mandam). */
  epoca?: string
}

export class ErroRelay extends Error {
  readonly status: number
  constructor(status: number, mensagem: string) {
    super(mensagem)
    this.status = status
  }
}

/** Fala com o relay por HTTP. O token e o id do cofre vêm da chave do cofre via HKDF. */
export class ClienteRelay {
  private readonly base: string
  private readonly identidade: IdentidadeRelay
  private readonly buscar: typeof fetch

  constructor(base: string, identidade: IdentidadeRelay, buscar: typeof fetch = (...a) => fetch(...a)) {
    this.base = base.replace(/\/+$/, '')
    this.identidade = identidade
    this.buscar = buscar
  }

  private url(sufixo = '') {
    return `${this.base}/v1/cofres/${this.identidade.cofreId}/envelopes${sufixo}`
  }

  private urlCofre() {
    return `${this.base}/v1/cofres/${this.identidade.cofreId}`
  }

  private async pedir<T>(url: string, init: RequestInit = {}): Promise<T> {
    const resp = await this.buscar(url, {
      ...init,
      headers: { Authorization: `Bearer ${this.identidade.token}`, 'Content-Type': 'application/json', ...init.headers },
    })
    if (!resp.ok) {
      let mensagem = `Relay respondeu ${resp.status}`
      try {
        mensagem = ((await resp.json()) as { erro?: string }).erro ?? mensagem
      } catch {
        /* corpo sem JSON */
      }
      throw new ErroRelay(resp.status, mensagem)
    }
    return (await resp.json()) as T
  }

  async enviar(envelopes: Envelope[]): Promise<number> {
    const r = await this.pedir<{ cursor: number }>(this.url(), { method: 'POST', body: JSON.stringify({ envelopes }) })
    return r.cursor
  }

  receber(desde: number): Promise<RespostaRecebimento> {
    return this.pedir<RespostaRecebimento>(this.url(`?desde=${desde}`))
  }

  /** Apaga o cofre inteiro no relay. Devolve false se ele já não existia lá. */
  async apagarCofre(): Promise<boolean> {
    return (await this.pedir<{ existia: boolean }>(this.urlCofre(), { method: 'DELETE' })).existia
  }
}
