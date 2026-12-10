import 'fake-indexeddb/auto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { criarRelay } from '../../relay/server.mjs'
import { ArmazenamentoIndexedDB } from '../cofre/armazenamento'
import { Cofre } from '../cofre/cofre'
import { lerLinkConvite } from '../convite/link'
import { idRegistroDoDia } from '../domain/diarioPaciente'
import type { Paciente } from '../domain/tipos'
import { configurarRelay, sincronizar } from '../sync/sincronizar'
import { conviteAtivo, criarConvite, encerrarConvite, linkDoConvite, receberDiarios } from '../sync/caixas'
import { Aparelho, diasParaCsv, ErroPin } from './nucleo'

const externo = process.env.RELAY_EXTERNO
let servidor: Server | undefined
let dir: string
let url: string
let n = 0

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'relay-diario-'))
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

const rapido = { iteracoes: 1000 }
const paciente: Paciente = { tipo: 'paciente', nome: 'Joana', acompanharCiclo: true, situacaoReprodutiva: 'ciclando', status: 'ativa' }

async function cenario() {
  const cofre = await Cofre.criar(new ArmazenamentoIndexedDB(`psi-${n++}`), 'senha', rapido)
  await configurarRelay(cofre, url)
  const pacienteId = await cofre.salvar(paciente)
  const convite = await criarConvite(cofre, pacienteId, {
    modulos: ['sono', 'menstruacao', 'sintomas'],
    nomeProfissional: 'Ana',
    autorizacao: 'maior',
    relay: url,
    enderecoDiario: 'https://app.exemplo/diario/',
  })
  const dados = lerLinkConvite(linkDoConvite(convite.dados))!
  const aparelho = new Aparelho({ nomeBanco: `pac-${n++}`, ...rapido })
  return { cofre, pacienteId, convite, dados, aparelho }
}

describe('diário da paciente de ponta a ponta', () => {
  it('a paciente registra, a psicóloga recebe no prontuário com menstruação e aceite', async () => {
    const { cofre, pacienteId, convite, dados, aparelho } = await cenario()
    expect(dados.nomeProfissional).toBe('Ana')
    const diario = await aparelho.aceitar(dados, null)
    await diario.salvarDia({ data: '2026-12-01', deprimido: 2, irritavel: 1, sangramento: 'moderado', sintomas: { cansaco: 2 }, nota: '  dia difícil ' })
    await diario.salvarDia({ data: '2026-12-02', deprimido: 1, sangramento: 'leve', horasSono: 6.5 })
    await diario.salvarDia({ data: '2026-12-03', deprimido: 0, sangramento: 'nenhum' })
    expect(await diario.enviar()).toBe('enviado')

    const r = await receberDiarios(cofre)
    expect(r.recebidos).toBe(3)
    const dia = cofre.obter(idRegistroDoDia(pacienteId, '2026-12-01'), 'diario')!
    expect(dia.dados).toMatchObject({ fonte: 'paciente', deprimido: 2, sangramento: 'moderado', sintomas: { cansaco: 2 }, nota: 'dia difícil' })
    expect(dia.dados.origem?.convite).toBe(convite.id)
    const ms = cofre.listar('menstruacao').map((m) => m.dados)
    expect(ms).toEqual([expect.objectContaining({ inicio: '2026-12-01', fim: '2026-12-02', fluxo: 'moderado', fonte: 'diario' })])
    expect(cofre.obter(convite.id, 'convite')?.dados.consentimento?.versao).toBe(1)

    // Edição de um dia: vence a versão nova e a anterior não volta.
    await diario.salvarDia({ data: '2026-12-02', deprimido: 3, sangramento: 'leve', horasSono: 6.5 })
    await diario.enviar()
    expect((await receberDiarios(cofre)).recebidos).toBe(1)
    expect(cofre.obter(idRegistroDoDia(pacienteId, '2026-12-02'), 'diario')?.dados.deprimido).toBe(3)
    expect((await receberDiarios(cofre)).recebidos).toBe(0)
  })

  it('apaga da caixa o que já foi importado depois que o cofre sincronizou', async () => {
    const { cofre, dados, aparelho, convite } = await cenario()
    const diario = await aparelho.aceitar(dados, null)
    await diario.salvarDia({ data: '2026-12-05', ansioso: 2 })
    await diario.enviar()
    await receberDiarios(cofre)
    await sincronizar(cofre)
    await receberDiarios(cofre)

    // Um segundo aparelho da psicóloga, pareado depois, recebe o dia pela sincronização do cofre.
    const outro = await Cofre.instalarChave(new ArmazenamentoIndexedDB(`psi-${n++}`), await cofre.chaveParaPareamento('senha'), 'x', rapido)
    await configurarRelay(outro, url)
    await sincronizar(outro)
    expect(outro.listar('diario')).toHaveLength(1)
    expect((await receberDiarios(outro)).recebidos).toBe(0)
    expect(conviteAtivo(outro, convite.dados.pacienteId)?.id).toBe(convite.id)
  })

  it('encerrar o convite para o envio da paciente', async () => {
    const { cofre, dados, aparelho, convite } = await cenario()
    const diario = await aparelho.aceitar(dados, null)
    await encerrarConvite(cofre, convite)
    expect(cofre.obter(convite.id, 'convite')?.dados.status).toBe('encerrado')
    await diario.salvarDia({ data: '2026-12-06', deprimido: 1 })
    expect(await diario.enviar()).toBe('encerrado')
    expect(await diario.encerrado()).toBe(true)
  })

  it('a saída da paciente chega ao prontuário e apaga o aparelho', async () => {
    const { cofre, dados, aparelho, convite } = await cenario()
    const diario = await aparelho.aceitar(dados, null)
    await diario.sair()
    expect(await aparelho.situacao()).toBe('sem-convite')
    await receberDiarios(cofre)
    expect(cofre.obter(convite.id, 'convite')?.dados.saidaEm).toBeTruthy()
  })

  it('guarda com PIN e recusa PIN errado; o histórico volta ao abrir', async () => {
    const { dados, aparelho } = await cenario()
    const diario = await aparelho.aceitar(dados, '4321')
    await diario.salvarDia({ data: '2026-12-07', elevado: 1, nota: 'texto local' })
    expect(await aparelho.situacao()).toBe('pede-pin')
    await expect(aparelho.abrir('0000')).rejects.toBeInstanceOf(ErroPin)
    const reaberto = await aparelho.abrir('4321')
    expect(reaberto.dia('2026-12-07')?.nota).toBe('texto local')
    const guardado = await aparelho.db.dias.get('2026-12-07')
    expect(JSON.stringify(guardado)).not.toContain('texto local')
  })

  it('sem internet, fica na fila e sai depois', async () => {
    const { cofre, dados } = await cenario()
    let online = false
    const buscar: typeof fetch = (...a) => (online ? fetch(...a) : Promise.reject(new TypeError('Failed to fetch')))
    const aparelho = new Aparelho({ nomeBanco: `pac-${n++}`, ...rapido, buscar })
    const diario = await aparelho.aceitar(dados, null)
    await diario.salvarDia({ data: '2026-12-08', deprimido: 1 })
    await expect(diario.enviar()).rejects.toThrow()
    expect(await diario.pendentes()).toBe(2)
    online = true
    expect(await diario.enviar()).toBe('enviado')
    expect((await receberDiarios(cofre)).recebidos).toBe(1)
  })
})

describe('exportação da paciente', () => {
  it('gera CSV com ponto e vírgula e sintomas em colunas', () => {
    const csv = diasParaCsv([
      { tipo: 'dia', data: '2026-12-01', deprimido: 2, alcool: true, nota: 'um; dois', sintomas: { cansaco: 1 }, preenchidoEm: '2026-12-01T22:00:00.000Z' },
    ])
    const [cab, linha] = csv.split('\n')
    expect(cab.endsWith('sintoma_cansaco')).toBe(true)
    expect(linha).toContain('"um; dois"')
    expect(linha).toContain(';sim;')
  })
})
