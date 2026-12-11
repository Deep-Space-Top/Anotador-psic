// SPDX-FileCopyrightText: 2026 Space-Red-06 e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import Dexie, { type Table } from 'dexie'
import type { Envelope } from './cripto'

/** Envelope como fica no disco: `pendente` = 1 enquanto não foi enviado ao relay. */
export interface EnvelopeLocal extends Envelope {
  pendente: 0 | 1
}

interface Meta {
  chave: string
  valor: unknown
}

export interface Armazenamento {
  lerMeta<T>(chave: string): Promise<T | undefined>
  gravarMeta(chave: string, valor: unknown): Promise<void>
  todos(): Promise<EnvelopeLocal[]>
  obter(id: string): Promise<EnvelopeLocal | undefined>
  gravar(envelopes: EnvelopeLocal[]): Promise<void>
  pendentes(): Promise<EnvelopeLocal[]>
  /** Tira a marca de pendente só se o envelope não mudou desde o envio. */
  marcarEnviados(enviados: Pick<Envelope, 'id' | 'hlc'>[]): Promise<void>
  /** Marca tudo como pendente, para mandar de novo a um relay que não tem os envelopes. */
  marcarTodosPendentes(): Promise<void>
  apagarTudo(): Promise<void>
}

class BancoProntuario extends Dexie {
  envelopes!: Table<EnvelopeLocal, string>
  meta!: Table<Meta, string>

  constructor(nome: string) {
    super(nome)
    this.version(1).stores({ envelopes: 'id, pendente', meta: 'chave' })
  }
}

export class ArmazenamentoIndexedDB implements Armazenamento {
  private db: BancoProntuario

  constructor(nome = 'prontuario-livre') {
    this.db = new BancoProntuario(nome)
  }

  async lerMeta<T>(chave: string) {
    return (await this.db.meta.get(chave))?.valor as T | undefined
  }

  async gravarMeta(chave: string, valor: unknown) {
    await this.db.meta.put({ chave, valor })
  }

  todos() {
    return this.db.envelopes.toArray()
  }

  obter(id: string) {
    return this.db.envelopes.get(id)
  }

  async gravar(envelopes: EnvelopeLocal[]) {
    await this.db.envelopes.bulkPut(envelopes)
  }

  pendentes() {
    return this.db.envelopes.where('pendente').equals(1).toArray()
  }

  async marcarEnviados(enviados: Pick<Envelope, 'id' | 'hlc'>[]) {
    await this.db.transaction('rw', this.db.envelopes, async () => {
      for (const e of enviados) {
        const atual = await this.db.envelopes.get(e.id)
        if (atual && atual.hlc === e.hlc) await this.db.envelopes.update(e.id, { pendente: 0 })
      }
    })
  }

  async marcarTodosPendentes() {
    await this.db.envelopes.where('pendente').equals(0).modify({ pendente: 1 })
  }

  async apagarTudo() {
    await this.db.transaction('rw', this.db.envelopes, this.db.meta, async () => {
      await this.db.envelopes.clear()
      await this.db.meta.clear()
    })
  }
}
