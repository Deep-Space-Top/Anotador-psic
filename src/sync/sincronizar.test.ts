// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import 'fake-indexeddb/auto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { criarRelay } from '../../relay/server.mjs'
import { ArmazenamentoIndexedDB } from '../cofre/armazenamento'
import { Cofre } from '../cofre/cofre'
import type { Paciente, Sessao } from '../domain/tipos'
import { ClienteRelay, ErroRelay } from './cliente'
import { apagarCofreNoRelay, configurarRelay, dividirEmLotes, relayConfigurado, relayDesligado, sincronizar } from './sincronizar'
import { criarLinkPareamento, lerLinkPareamento } from './pareamento'

const rapido = { iteracoes: 1000 }
let n = 0
const novoArm = () => new ArmazenamentoIndexedDB(`teste-sync-${n++}`)
const paciente = (nome: string): Paciente => ({ tipo: 'paciente', nome, acompanharCiclo: true, situacaoReprodutiva: 'ciclando', status: 'ativa' })

// RELAY_EXTERNO=http://127.0.0.1:8788/api roda os mesmos testes contra outro relay (por exemplo, o Worker em `wrangler dev`).
const externo = process.env.RELAY_EXTERNO
let servidor: Server | undefined
let dir: string
let url: string

beforeAll(async () => {
  if (externo) {
    url = externo
    return
  }
  dir = await mkdtemp(join(tmpdir(), 'relay-'))
  servidor = criarRelay({ dir })
  await new Promise<void>((ok) => servidor!.listen(0, '127.0.0.1', ok))
  url = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`
})

afterAll(async () => {
  if (!servidor) return
  await new Promise((ok) => servidor!.close(ok))
  await rm(dir, { recursive: true, force: true })
})

/** Computador cria o cofre; celular pareia lendo o link do QR code. */
async function parear() {
  const computador = await Cofre.criar(novoArm(), 'senha pc', rapido)
  await configurarRelay(computador, url)
  const link = criarLinkPareamento('https://app.exemplo/#/', await computador.chaveParaPareamento('senha pc'), url)
  const dados = lerLinkPareamento(link)!
  const celular = await Cofre.instalarChave(novoArm(), dados.chave, 'pin celular', rapido)
  await configurarRelay(celular, dados.relay)
  return { computador, celular }
}

describe('sincronização pelo relay', () => {
  it('leva os registros do computador para o celular e de volta', async () => {
    const { computador, celular } = await parear()
    const id = await computador.salvar(paciente('Joana'))
    expect(await sincronizar(computador)).toMatchObject({ enviados: 1 })
    expect(await sincronizar(celular)).toMatchObject({ recebidos: 1 })
    expect(celular.obter(id, 'paciente')?.dados.nome).toBe('Joana')

    const sessao: Sessao = { tipo: 'sessao', pacienteId: id, data: '2026-12-09', modalidade: 'online', resumo: 'Primeira sessão', risco: 'ausente' }
    const idSessao = await celular.salvar(sessao)
    await sincronizar(celular)
    await sincronizar(computador)
    expect(computador.obter(idSessao, 'sessao')?.dados.resumo).toBe('Primeira sessão')
  })

  it('vence a edição mais recente e a exclusão também sincroniza', async () => {
    const { computador, celular } = await parear()
    const id = await computador.salvar(paciente('Versão 1'))
    await sincronizar(computador)
    await sincronizar(celular)
    await computador.salvar(paciente('Versão do computador'), id)
    await new Promise((r) => setTimeout(r, 5))
    await celular.salvar(paciente('Versão do celular'), id)
    await sincronizar(computador)
    await sincronizar(celular)
    await sincronizar(computador)
    expect(computador.obter(id, 'paciente')?.dados.nome).toBe('Versão do celular')
    expect(celular.obter(id, 'paciente')?.dados.nome).toBe('Versão do celular')

    await celular.excluir(id)
    await sincronizar(celular)
    await sincronizar(computador)
    expect(computador.obter(id)).toBeUndefined()
  })

  it('não envia de novo o que já foi enviado', async () => {
    const { computador } = await parear()
    await computador.salvar(paciente('X'))
    await sincronizar(computador)
    expect(await sincronizar(computador)).toMatchObject({ enviados: 0, recebidos: 0 })
  })

  it.skipIf(externo)('o relay guarda só texto cifrado', async () => {
    const { computador } = await parear()
    await computador.salvar(paciente('Nome Secreto Da Paciente'))
    await sincronizar(computador)
    const arquivo = join(dir, `${computador.identidade.cofreId}.json`)
    expect(await readFile(arquivo, 'utf8')).not.toContain('Nome Secreto')
    expect((await readdir(dir)).length).toBeGreaterThan(0)
  })

  it('o relay recusa token errado', async () => {
    const { computador } = await parear()
    await computador.salvar(paciente('Y'))
    await sincronizar(computador)
    const intruso = new ClienteRelay(url, { cofreId: computador.identidade.cofreId, token: 'token-errado-mas-bem-formado' })
    await expect(intruso.receber(0)).rejects.toMatchObject({ status: 403 })
    await expect(intruso.receber(0)).rejects.toBeInstanceOf(ErroRelay)
  })

  it('apaga o cofre no relay com o mesmo token, e um envio novo registra de novo', async () => {
    const { computador, celular } = await parear()
    await computador.salvar(paciente('Para apagar'))
    await sincronizar(computador)
    const intruso = new ClienteRelay(url, { cofreId: computador.identidade.cofreId, token: 'token-errado-mas-bem-formado' })
    await expect(intruso.apagarCofre()).rejects.toMatchObject({ status: 403 })

    expect(await apagarCofreNoRelay(computador)).toBe(true)
    expect(await relayDesligado(computador)).toBe(true)
    expect(computador.listar('paciente')).toHaveLength(1)
    const vazio = await new ClienteRelay(url, celular.identidade).receber(0)
    expect(vazio.envelopes).toHaveLength(0)
    if (!externo) await expect(readFile(join(dir, `${computador.identidade.cofreId}.json`))).rejects.toMatchObject({ code: 'ENOENT' })
    // Já apagado: responde que não existia.
    expect(await new ClienteRelay(url, celular.identidade).apagarCofre()).toBe(false)

    // O celular continua ligado: a próxima alteração dele registra o cofre de novo.
    await celular.salvar(paciente('Depois'))
    await sincronizar(celular)
    expect((await new ClienteRelay(url, celular.identidade).receber(0)).envelopes).toHaveLength(1)
    expect(await relayConfigurado(celular)).toBe(url)
  })

  it('o relay valida os envelopes', async () => {
    const resp = await fetch(`${url}/v1/cofres/abcdefghijklmnopqrstuv/envelopes`, {
      method: 'POST',
      headers: { Authorization: 'Bearer abcdefghijklmnopqrstuv', 'Content-Type': 'application/json' },
      body: JSON.stringify({ envelopes: [{ id: '../x', hlc: 'h', iv: '', ct: '' }] }),
    })
    expect(resp.status).toBe(400)
  })

  it('pagina quando há muitos envelopes', async () => {
    const { computador, celular } = await parear()
    for (let i = 0; i < 520; i++) await computador.salvar(paciente(`P${i}`))
    await sincronizar(computador)
    const r = await sincronizar(celular)
    expect(r.recebidos).toBe(520)
    expect(celular.listar('paciente')).toHaveLength(520)
  })
})

describe('link de pareamento', () => {
  it('ida e volta', () => {
    const chave = new Uint8Array(32).fill(7)
    const link = criarLinkPareamento('https://app.exemplo/', chave, 'https://relay.exemplo')
    expect(link.startsWith('https://app.exemplo/#/parear?')).toBe(true)
    expect(lerLinkPareamento(link)).toEqual({ chave, relay: 'https://relay.exemplo' })
  })

  it('recusa links estranhos', () => {
    expect(lerLinkPareamento('#/pacientes')).toBeNull()
    expect(lerLinkPareamento('#/parear?k=curta')).toBeNull()
  })
})

describe('lotes de envio', () => {
  const env = (i: number, ct: string) => ({ id: `id${i}`, hlc: '0000000001-00000-a', iv: 'iv', ct })

  it('limita a quantidade por lote', () => {
    const lotes = dividirEmLotes(Array.from({ length: 250 }, (_, i) => env(i, 'x')))
    expect(lotes.map((l) => l.length)).toEqual([100, 100, 50])
  })

  it('separa anotações grandes para não passar do limite do relay', () => {
    const grande = 'a'.repeat(600_000)
    const lotes = dividirEmLotes([env(1, grande), env(2, grande), env(3, 'x'), env(4, grande)])
    expect(lotes.map((l) => l.map((e) => e.id))).toEqual([['id1'], ['id2', 'id3'], ['id4']])
  })
})
