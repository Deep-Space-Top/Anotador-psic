// SPDX-FileCopyrightText: 2026 Space-Red-06 e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { criarRelay } from '../../relay/server.mjs'
import { caixaEncerrada, ClienteCaixa, ErroCaixa } from './caixa'
import {
  cifrarParaConvite,
  decifrarDoConvite,
  gerarParConvite,
  gerarSegredoConvite,
  gerarTokenLeitura,
  hashDoToken,
  identidadeCaixa,
  importarPrivada,
  publicaValida,
} from './cripto'
import { criarLinkConvite, enderecoDoDiario, lerLinkConvite } from './link'

describe('cifra do convite', () => {
  it('a paciente cifra para a pública e só a privada decifra', async () => {
    const par = await gerarParConvite()
    const env = await cifrarParaConvite(par.publica, 'caixa-1', 'd-20261210', '0000000001-00000-a', { humor: 'triste', nota: 'Nota secreta' })
    expect(env.ct).not.toContain('secreta')
    expect(await decifrarDoConvite(await importarPrivada(par.privada), 'caixa-1', env)).toEqual({ humor: 'triste', nota: 'Nota secreta' })

    const outro = await gerarParConvite()
    await expect(decifrarDoConvite(await importarPrivada(outro.privada), 'caixa-1', env)).rejects.toThrow()
  })

  it('recusa envelope com id, hlc ou caixa trocados', async () => {
    const par = await gerarParConvite()
    const privada = await importarPrivada(par.privada)
    const env = await cifrarParaConvite(par.publica, 'caixa-1', 'd-20261210', '0000000001-00000-a', { x: 1 })
    await expect(decifrarDoConvite(privada, 'caixa-1', { ...env, id: 'd-20261211' })).rejects.toThrow()
    await expect(decifrarDoConvite(privada, 'caixa-1', { ...env, hlc: '0000000002-00000-a' })).rejects.toThrow()
    await expect(decifrarDoConvite(privada, 'caixa-2', env)).rejects.toThrow()
  })

  it('cada envelope usa uma chave efêmera nova', async () => {
    const par = await gerarParConvite()
    const a = await cifrarParaConvite(par.publica, 'c', 'i', '0000000001-00000-a', { x: 1 })
    const b = await cifrarParaConvite(par.publica, 'c', 'i', '0000000001-00000-a', { x: 1 })
    expect(a.ct.slice(0, 80)).not.toBe(b.ct.slice(0, 80))
  })

  it('deriva id da caixa e token de escrita do segredo, sempre iguais', async () => {
    const segredo = gerarSegredoConvite()
    const a = await identidadeCaixa(segredo)
    expect(await identidadeCaixa(segredo)).toEqual(a)
    expect(a.caixaId).toMatch(/^[A-Za-z0-9_-]{22}$/)
    expect(a.escrita).not.toBe(a.caixaId)
    await expect(identidadeCaixa('curto')).rejects.toThrow()
  })

  it('valida a chave pública', async () => {
    expect(await publicaValida((await gerarParConvite()).publica)).toBe(true)
    expect(await publicaValida('A'.repeat(87))).toBe(false)
  })
})

describe('link do convite', () => {
  it('ida e volta, com módulos e nome', async () => {
    const par = await gerarParConvite()
    const dados = { segredo: gerarSegredoConvite(), publica: par.publica, relay: 'https://app.exemplo/api', modulos: ['sono', 'menstruacao'] as const, nomeProfissional: 'Ana Souza' }
    const link = criarLinkConvite('https://app.exemplo/diario/', { ...dados, modulos: [...dados.modulos] })
    expect(link.startsWith('https://app.exemplo/diario/#/convite?')).toBe(true)
    expect(lerLinkConvite(link)).toEqual({ ...dados, modulos: ['sono', 'menstruacao'] })
    expect(lerLinkConvite(link.slice(link.indexOf('#')))).not.toBeNull()
  })

  it('recusa links estranhos', async () => {
    expect(lerLinkConvite('https://app.exemplo/#/parear?k=abc')).toBeNull()
    expect(lerLinkConvite('#/convite?v=1&s=curto&p=x&r=https://a')).toBeNull()
    const par = await gerarParConvite()
    expect(lerLinkConvite(`#/convite?v=1&s=${gerarSegredoConvite()}&p=${par.publica}&r=javascript:alert(1)`)).toBeNull()
    // http só no próprio computador: na rede, o token de escrita iria aberto.
    expect(lerLinkConvite(`#/convite?v=1&s=${gerarSegredoConvite()}&p=${par.publica}&r=http://relay.exemplo/api`)).toBeNull()
    expect(lerLinkConvite(`#/convite?v=1&s=${gerarSegredoConvite()}&p=${par.publica}&r=http://127.0.0.1:8787`)).not.toBeNull()
  })

  it('acha o endereço do diário a partir do app', () => {
    expect(enderecoDoDiario('https://app.exemplo/')).toBe('https://app.exemplo/diario/')
    expect(enderecoDoDiario('https://app.exemplo/index.html#/paciente/1')).toBe('https://app.exemplo/diario/')
    expect(enderecoDoDiario('https://x.github.io/prontuario-livre/')).toBe('https://x.github.io/prontuario-livre/diario/')
  })
})

// RELAY_EXTERNO=http://127.0.0.1:8788/api roda os testes da caixa contra outro relay (por exemplo, o Worker em `wrangler dev`).
const externo = process.env.RELAY_EXTERNO
let servidor: Server | undefined
let dir: string
let url: string

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'relay-caixa-'))
  if (externo) {
    url = externo
    return
  }
  servidor = criarRelay({ dir })
  await new Promise<void>((ok) => servidor!.listen(0, '127.0.0.1', ok))
  url = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`
})

afterAll(async () => {
  if (servidor) await new Promise((ok) => servidor!.close(ok))
  await rm(dir, { recursive: true, force: true })
})

async function novaCaixa() {
  const segredo = gerarSegredoConvite()
  const { caixaId, escrita } = await identidadeCaixa(segredo)
  const leitura = gerarTokenLeitura()
  const psicologa = new ClienteCaixa(url, caixaId, leitura)
  await psicologa.criar(await hashDoToken(escrita))
  return { caixaId, escrita, leitura, psicologa, paciente: new ClienteCaixa(url, caixaId, escrita) }
}

const env = (id: string, hlc: string, ct = 'Y2lmcmFkbw') => ({ id, hlc, iv: 'aXZpdml2aXZpdml2', ct })

describe('caixa de entrada no relay', () => {
  it('a paciente escreve, a psicóloga lê, apaga o que importou e encerra', async () => {
    const { psicologa, paciente } = await novaCaixa()
    await paciente.enviar([env('d-20261209', '0000000001-00000-p'), env('d-20261210', '0000000002-00000-p')])
    const r = await psicologa.receber(0)
    expect(r.envelopes.map((e) => e.id)).toEqual(['d-20261209', 'd-20261210'])

    await paciente.enviar([env('d-20261210', '0000000003-00000-p')])
    await psicologa.confirmar(r.cursor)
    const depois = await psicologa.receber(0)
    expect(depois.envelopes.map((e) => [e.id, e.hlc])).toEqual([['d-20261210', '0000000003-00000-p']])

    await psicologa.encerrar()
    const erro = await paciente.enviar([env('d-20261211', '0000000004-00000-p')]).catch((e) => e)
    expect(caixaEncerrada(erro)).toBe(true)
    await expect(psicologa.receber(0)).rejects.toMatchObject({ status: 410 })
  })

  it('vence o HLC maior por id', async () => {
    const { psicologa, paciente } = await novaCaixa()
    await paciente.enviar([env('d-1', '0000000005-00000-p', 'bm92bw')])
    await paciente.enviar([env('d-1', '0000000004-00000-p', 'dmVsaG8')])
    expect((await psicologa.receber(0)).envelopes.map((e) => e.ct)).toEqual(['bm92bw'])
  })

  it('separa leitura de escrita', async () => {
    const { psicologa, paciente, caixaId, escrita } = await novaCaixa()
    await expect(paciente.receber(0)).rejects.toMatchObject({ status: 403 })
    await expect(paciente.encerrar()).rejects.toMatchObject({ status: 403 })
    await expect(paciente.confirmar(10)).rejects.toMatchObject({ status: 403 })
    await expect(psicologa.enviar([env('d-1', '0000000001-00000-p')])).rejects.toMatchObject({ status: 403 })
    // Ninguém toma a caixa de outra pessoa com um PUT.
    const intruso = new ClienteCaixa(url, caixaId, gerarTokenLeitura())
    await expect(intruso.criar(await hashDoToken(escrita))).rejects.toBeInstanceOf(ErroCaixa)
  })

  it('escrever numa caixa que não existe dá 410', async () => {
    const { caixaId, escrita } = await identidadeCaixa(gerarSegredoConvite())
    await expect(new ClienteCaixa(url, caixaId, escrita).enviar([env('d-1', '0000000001-00000-p')])).rejects.toMatchObject({ status: 410 })
  })

  it('valida os envelopes e o tamanho', async () => {
    const { paciente } = await novaCaixa()
    await expect(paciente.enviar([{ id: '../x', hlc: 'h', iv: '', ct: '' }])).rejects.toMatchObject({ status: 400 })
    await expect(paciente.enviar([env('d-1', '0000000001-00000-p', 'a'.repeat(100_000))])).rejects.toMatchObject({ status: 400 })
    await expect(paciente.enviar([])).rejects.toMatchObject({ status: 400 })
  })

  it('recusa registro com horário mais de 1 dia no futuro', async () => {
    const { psicologa, paciente } = await novaCaixa()
    const hlc = (ms: number) => `${ms.toString(36).padStart(10, '0')}-00000-p`
    const erro = await paciente.enviar([env('d-1', hlc(Date.now() + 2 * 24 * 3600_000))]).catch((e) => e)
    expect(erro).toMatchObject({ status: 400 })
    expect(String(erro.message)).toMatch(/futuro/)
    // Algumas horas adiantado ainda passa (fuso ou relógio do celular um pouco errado).
    await paciente.enviar([env('d-2', hlc(Date.now() + 6 * 3600_000))])
    expect((await psicologa.receber(0)).envelopes.map((e) => e.id)).toEqual(['d-2'])
  })

  it.skipIf(externo)('guarda só os hashes dos tokens e texto cifrado', async () => {
    const { paciente, leitura, escrita, caixaId } = await novaCaixa()
    await paciente.enviar([env('d-1', '0000000001-00000-p')])
    const texto = await readFile(join(dir, 'caixas', `${caixaId}.json`), 'utf8')
    expect(texto).not.toContain(leitura)
    expect(texto).not.toContain(escrita)
    expect(await readdir(join(dir, 'caixas'))).toContain(`${caixaId}.json`)
  })
})
