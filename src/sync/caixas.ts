import type { Cofre, Item } from '../cofre/cofre'
import type { Envelope } from '../cofre/cripto'
import { caixaEncerrada, ClienteCaixa } from '../convite/caixa'
import { decifrarDoConvite, gerarChaveIds, gerarParConvite, gerarSegredoConvite, gerarTokenLeitura, hashDoToken, identidadeCaixa, idNoCofre, importarPrivada } from '../convite/cripto'
import { criarLinkConvite } from '../convite/link'
import type { ConteudoCaixa, Modulo } from '../convite/tipos'
import { episodiosDoDiario, planejarMenstruacoes, registroDaEntrada } from '../domain/diarioPaciente'
import type { Convite } from '../domain/tipos'

/**
 * Lado da psicóloga do diário da paciente: cria e encerra convites e recebe o que chegou nas caixas.
 * Ver docs/DIARIO.md.
 */

export interface OpcoesConvite {
  modulos: Modulo[]
  nomeProfissional?: string
  autorizacao: Convite['autorizacao']
  relay: string
  enderecoDiario: string
}

const metaCursor = (caixaId: string) => `caixa-cursor:${caixaId}`
const metaImportado = (caixaId: string) => `caixa-importado:${caixaId}`

/** Convite ativo da paciente, se houver (o mais recente). */
export function conviteAtivo(cofre: Cofre, pacienteId: string): Item<Convite> | undefined {
  return cofre
    .listar('convite')
    .filter((c) => c.dados.pacienteId === pacienteId && c.dados.status === 'ativo')
    .sort((a, b) => (a.dados.criadoEm < b.dados.criadoEm ? 1 : -1))[0]
}

/**
 * Chave dos ids opacos da paciente: a do primeiro convite dela (todos os seguintes herdam a mesma).
 * Assim um dia corrigido depois de um convite novo cai no mesmo registro.
 */
export function chaveIdsDoPaciente(cofre: Cofre, pacienteId: string): string | undefined {
  const primeiro = cofre
    .listar('convite')
    .filter((c) => c.dados.pacienteId === pacienteId)
    .sort((a, b) => (a.dados.criadoEm < b.dados.criadoEm ? -1 : a.dados.criadoEm > b.dados.criadoEm ? 1 : 0))[0]
  return primeiro && (primeiro.dados.chaveIds ?? primeiro.dados.segredo)
}

/** Gera o convite: cria a caixa no relay e guarda segredo e chave privada no cofre. Encerra o anterior. */
export async function criarConvite(cofre: Cofre, pacienteId: string, o: OpcoesConvite, buscar?: typeof fetch): Promise<Item<Convite>> {
  const anterior = conviteAtivo(cofre, pacienteId)
  const segredo = gerarSegredoConvite()
  const leitura = gerarTokenLeitura()
  const par = await gerarParConvite()
  const { caixaId, escrita } = await identidadeCaixa(segredo)
  await new ClienteCaixa(o.relay, caixaId, leitura, buscar).criar(await hashDoToken(escrita))
  const dados: Convite = {
    tipo: 'convite',
    pacienteId,
    segredo,
    leitura,
    chavePrivada: par.privada,
    chavePublica: par.publica,
    chaveIds: chaveIdsDoPaciente(cofre, pacienteId) ?? gerarChaveIds(),
    relay: o.relay,
    enderecoDiario: o.enderecoDiario,
    modulos: o.modulos,
    autorizacao: o.autorizacao,
    criadoEm: new Date().toISOString(),
    status: 'ativo',
  }
  const nome = o.nomeProfissional?.trim()
  if (nome) dados.nomeProfissional = nome
  const id = await cofre.salvar(dados)
  if (anterior) await encerrarConvite(cofre, anterior, buscar).catch(() => undefined)
  return cofre.obter(id, 'convite')!
}

export function linkDoConvite(c: Convite): string {
  return criarLinkConvite(c.enderecoDiario, {
    segredo: c.segredo,
    publica: c.chavePublica,
    relay: c.relay,
    modulos: c.modulos,
    nomeProfissional: c.nomeProfissional,
  })
}

/** Encerra o convite: apaga a caixa no relay (se ainda existir) e marca como encerrado no cofre. */
export async function encerrarConvite(cofre: Cofre, item: Item<Convite>, buscar?: typeof fetch): Promise<void> {
  const { caixaId } = await identidadeCaixa(item.dados.segredo)
  try {
    await new ClienteCaixa(item.dados.relay, caixaId, item.dados.leitura, buscar).encerrar()
  } catch (e) {
    if (!caixaEncerrada(e)) throw e
  }
  await cofre.salvar({ ...item.dados, status: 'encerrado', encerradoEm: new Date().toISOString() }, item.id)
  await cofre.arm.gravarMeta(metaCursor(caixaId), 0)
  await cofre.arm.gravarMeta(metaImportado(caixaId), 0)
}

export interface ResultadoDiarios {
  /** Dias novos ou alterados que entraram no prontuário. */
  recebidos: number
  ilegiveis: number
  /** Convites cuja caixa não existe mais no relay (encerrados em outro aparelho, por exemplo). */
  semCaixa: string[]
}

/** Aplica no cofre o que veio de uma caixa. Devolve quantos dias mudaram. */
export async function importarDaCaixa(cofre: Cofre, conviteId: string, itens: { env: Envelope; conteudo: ConteudoCaixa }[]): Promise<number> {
  const item = cofre.obter(conviteId, 'convite')
  if (!item) return 0
  const pacienteId = item.dados.pacienteId
  const chave = chaveIdsDoPaciente(cofre, pacienteId)!
  let dias = 0
  let mudouConvite = false
  const convite = { ...item.dados }
  for (const { env, conteudo } of itens) {
    if (conteudo.aparelho && !convite.aparelhos?.includes(conteudo.aparelho)) {
      convite.aparelhos = [...(convite.aparelhos ?? []), conteudo.aparelho]
      mudouConvite = true
    }
    if (conteudo.tipo === 'dia') {
      const id = await idNoCofre(chave, 'dia', pacienteId, conteudo.data)
      const atual = cofre.obter(id, 'diario')
      if (atual?.dados.origem && atual.dados.origem.hlc >= env.hlc) continue
      const { aparelho: _a, ...entrada } = conteudo
      await cofre.salvar(registroDaEntrada(pacienteId, conviteId, entrada, env.hlc), id)
      dias++
    } else if (conteudo.tipo === 'consentimento') {
      if (convite.consentimento?.aceitoEm !== conteudo.aceitoEm) {
        convite.consentimento = { versao: conteudo.versao, aceitoEm: conteudo.aceitoEm }
        mudouConvite = true
      }
    } else if (conteudo.tipo === 'saida') {
      if (convite.saidaEm !== conteudo.em) {
        convite.saidaEm = conteudo.em
        mudouConvite = true
      }
    }
  }
  if (mudouConvite) await cofre.salvar(convite, conviteId)
  if (dias > 0) await atualizarMenstruacoes(cofre, pacienteId)
  return dias
}

/** Recalcula as menstruações derivadas do diário da paciente e grava só o que mudou. */
export async function atualizarMenstruacoes(cofre: Cofre, pacienteId: string): Promise<void> {
  const chave = chaveIdsDoPaciente(cofre, pacienteId)
  if (!chave) return
  const registros = cofre.listar('diario').filter((r) => r.dados.pacienteId === pacienteId).map((r) => r.dados)
  const existentes = cofre.listar('menstruacao').filter((m) => m.dados.pacienteId === pacienteId)
  // O HMAC é assíncrono e o plano é puro: os ids de cada início possível são calculados antes.
  const ids = new Map<string, string>()
  for (const e of episodiosDoDiario(registros.filter((r) => r.origem))) ids.set(e.inicio, await idNoCofre(chave, 'menstruacao', pacienteId, e.inicio))
  const plano = planejarMenstruacoes(pacienteId, registros, existentes, (inicio) => ids.get(inicio)!)
  for (const { id, dados } of plano.salvar) await cofre.salvar(dados, id)
  for (const id of plano.excluir) await cofre.excluir(id)
}

/**
 * Recebe o que chegou nas caixas de todos os convites ativos. Antes, apaga do relay o que foi importado
 * na rodada anterior, mas só se o cofre já não tem nada pendente (o dia importado já subiu na
 * sincronização e chega aos outros aparelhos por ela).
 */
export function receberDiarios(cofre: Cofre, buscar?: typeof fetch): Promise<ResultadoDiarios> {
  // Uma busca por vez em cada cofre: a automática (diariosAuto), a da aba e o botão manual compartilham a mesma.
  let p = emAndamento.get(cofre)
  if (!p) {
    p = receberAgora(cofre, buscar).finally(() => emAndamento.delete(cofre))
    emAndamento.set(cofre, p)
  }
  return p
}

const emAndamento = new WeakMap<Cofre, Promise<ResultadoDiarios>>()

async function receberAgora(cofre: Cofre, buscar?: typeof fetch): Promise<ResultadoDiarios> {
  const resultado: ResultadoDiarios = { recebidos: 0, ilegiveis: 0, semCaixa: [] }
  const ativos = cofre.listar('convite').filter((c) => c.dados.status === 'ativo')
  for (const item of ativos) {
    const { caixaId } = await identidadeCaixa(item.dados.segredo)
    const cliente = new ClienteCaixa(item.dados.relay, caixaId, item.dados.leitura, buscar)
    try {
      const importado = (await cofre.arm.lerMeta<number>(metaImportado(caixaId))) ?? 0
      if (importado > 0 && (await cofre.pendentes()).length === 0) {
        await cliente.confirmar(importado)
        await cofre.arm.gravarMeta(metaImportado(caixaId), 0)
      }
      const privada = await importarPrivada(item.dados.chavePrivada)
      let cursor = (await cofre.arm.lerMeta<number>(metaCursor(caixaId))) ?? 0
      for (;;) {
        const pagina = await cliente.receber(cursor)
        const itens: { env: Envelope; conteudo: ConteudoCaixa }[] = []
        for (const env of pagina.envelopes) {
          try {
            itens.push({ env, conteudo: await decifrarDoConvite<ConteudoCaixa>(privada, caixaId, env) })
          } catch {
            resultado.ilegiveis++
          }
        }
        resultado.recebidos += await importarDaCaixa(cofre, item.id, itens)
        cursor = pagina.cursor
        if (!pagina.maisDados) break
      }
      await cofre.arm.gravarMeta(metaCursor(caixaId), cursor)
      if (cursor > 0) await cofre.arm.gravarMeta(metaImportado(caixaId), cursor)
    } catch (e) {
      if (caixaEncerrada(e)) resultado.semCaixa.push(item.id)
      else throw e
    }
  }
  return resultado
}
