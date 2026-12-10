// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

// Worker da Cloudflare: serve o app (arquivos estáticos de dist/) e o relay de sincronização em /api,
// no mesmo endereço. Cada cofre vira um Durable Object com seu próprio SQLite, o que deixa as gravações
// de um cofre em fila naturalmente. Tudo cabe no plano gratuito da Cloudflare.
//
// Só as requisições a /api passam por aqui (run_worker_first no wrangler.jsonc). O resto é arquivo
// estático, servido direto pela Cloudflare sem contar no limite de requisições.

import { DurableObject } from 'cloudflare:workers'
import { tratarRequisicao, type ArmazemRelay, type EnvelopeRelay, type PaginaRelay } from '../relay/nucleo.mjs'

interface Env {
  ASSETS: Fetcher
  COFRES: DurableObjectNamespace<CofreRelay>
}

export class CofreRelay extends DurableObject<Env> {
  private readonly sql: SqlStorage

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    this.sql = ctx.storage.sql
  }

  /** Um cofre só passa a existir no primeiro envio; uma leitura antes disso não cria nada. */
  private existe(): boolean {
    return this.sql.exec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'envelopes'").toArray().length > 0
  }

  private criarTabelas(): void {
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS meta (chave TEXT PRIMARY KEY, valor TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS envelopes (
        id TEXT PRIMARY KEY,
        seq INTEGER NOT NULL,
        hlc TEXT NOT NULL,
        iv TEXT NOT NULL,
        ct TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS envelopes_seq ON envelopes (seq);
    `)
  }

  private meta(chave: string): string | null {
    const linha = this.sql.exec<{ valor: string }>('SELECT valor FROM meta WHERE chave = ?', chave).toArray()[0]
    return linha?.valor ?? null
  }

  private gravarMeta(chave: string, valor: string): void {
    this.sql.exec('INSERT INTO meta (chave, valor) VALUES (?, ?) ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor', chave, valor)
  }

  private confere(tokenHash: string): boolean {
    const salvo = this.meta('token')
    if (!salvo || salvo.length !== tokenHash.length) return false
    let dif = 0
    for (let i = 0; i < salvo.length; i++) dif |= salvo.charCodeAt(i) ^ tokenHash.charCodeAt(i)
    return dif === 0
  }

  ler(tokenHash: string, desde: number, limite: number): PaginaRelay | 'proibido' | null {
    if (!this.existe()) return null
    if (!this.confere(tokenHash)) return 'proibido'
    const linhas = this.sql
      .exec<{ id: string; seq: number; hlc: string; iv: string; ct: string }>('SELECT id, seq, hlc, iv, ct FROM envelopes WHERE seq > ? ORDER BY seq LIMIT ?', desde, limite + 1)
      .toArray()
    const pagina = linhas.slice(0, limite)
    return {
      envelopes: pagina.map(({ id, hlc, iv, ct }) => ({ id, hlc, iv, ct })),
      cursor: pagina.length ? pagina[pagina.length - 1].seq : desde,
      maisDados: linhas.length > limite,
    }
  }

  gravar(tokenHash: string, envelopes: EnvelopeRelay[]): number | 'proibido' {
    return this.ctx.storage.transactionSync(() => {
      if (!this.existe()) {
        // Primeiro envio registra o token deste cofre.
        this.criarTabelas()
        this.gravarMeta('token', tokenHash)
        this.gravarMeta('seq', '0')
      } else if (!this.confere(tokenHash)) {
        return 'proibido' as const
      }
      let seq = Number(this.meta('seq') ?? 0)
      for (const { id, hlc, iv, ct } of envelopes) {
        const atual = this.sql.exec<{ hlc: string }>('SELECT hlc FROM envelopes WHERE id = ?', id).toArray()[0]
        if (atual && atual.hlc >= hlc) continue
        seq++
        this.sql.exec(
          'INSERT INTO envelopes (id, seq, hlc, iv, ct) VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET seq = excluded.seq, hlc = excluded.hlc, iv = excluded.iv, ct = excluded.ct',
          id,
          seq,
          hlc,
          iv,
          ct,
        )
      }
      this.gravarMeta('seq', String(seq))
      return seq
    })
  }
}

function armazem(env: Env): ArmazemRelay {
  const cofre = (cofreId: string) => env.COFRES.get(env.COFRES.idFromName(cofreId))
  return {
    ler: (cofreId, tokenHash, desde, limite) => cofre(cofreId).ler(tokenHash, desde, limite),
    gravar: (cofreId, tokenHash, envelopes) => cofre(cofreId).gravar(tokenHash, envelopes),
  }
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url)
    if (pathname === '/api' || pathname.startsWith('/api/')) return tratarRequisicao(request, armazem(env))
    return env.ASSETS.fetch(request)
  },
} satisfies ExportedHandler<Env>
