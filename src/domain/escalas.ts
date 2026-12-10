// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { formatarDia, paraNumero, somarDias, type DiaISO } from './datas'
import type { FaseOuIndeterminada, SegmentoFase } from './ciclo'
import type { AplicacaoEscala } from './tipos'

/**
 * Escalas de rastreio de domínio público (PHQ-9 e GAD-7, Spitzer, Kroenke, Williams e Löwe).
 * Não são testes psicológicos do SATEPSI: entram como fonte complementar de informação
 * (Res. CFP 31/2022, art. 4º) e servem para acompanhar a evolução, nunca para diagnosticar.
 * A pontuação nunca é gravada: é sempre recalculada a partir das respostas.
 */

export type IdEscala = AplicacaoEscala['escala']

export interface FaixaGravidade {
  minimo: number
  rotulo: string
  /** 0 = mínima ... 4 = grave; serve para a cor e para a ordem. */
  grau: 0 | 1 | 2 | 3 | 4
}

export interface DefinicaoEscala {
  id: IdEscala
  sigla: string
  nome: string
  enunciado: string
  itens: string[]
  opcoes: [string, string, string, string]
  perguntaDificuldade: string
  opcoesDificuldade: [string, string, string, string]
  maximo: number
  faixas: FaixaGravidade[]
  /** Variação mínima para chamar a mudança de confiável (NHS Talking Therapies). */
  mudancaConfiavel: number
  /** Índice (a partir de 0) do item que dispara alerta de risco quando pontua acima de 0. */
  itemRisco: number | null
}

const OPCOES: [string, string, string, string] = ['Nenhuma vez', 'Vários dias', 'Mais da metade dos dias', 'Quase todos os dias']
const DIFICULDADE: [string, string, string, string] = ['Nenhuma dificuldade', 'Alguma dificuldade', 'Muita dificuldade', 'Extrema dificuldade']
const PERGUNTA_DIFICULDADE =
  'Se você assinalou qualquer um dos problemas, indique o grau de dificuldade que eles lhe causaram para realizar seu trabalho, tomar conta das coisas em casa ou para se dar bem com as pessoas.'

/** Janela de recordação das duas escalas: as últimas 2 semanas, contando o dia da aplicação. */
export const DIAS_JANELA = 14

export const ESCALAS: Record<IdEscala, DefinicaoEscala> = {
  phq9: {
    id: 'phq9',
    sigla: 'PHQ-9',
    nome: 'Sintomas depressivos',
    enunciado: 'Durante as últimas 2 semanas, com que frequência você foi incomodado/a por qualquer um dos problemas abaixo?',
    itens: [
      'Pouco interesse ou pouco prazer em fazer as coisas',
      'Se sentir “para baixo”, deprimido/a ou sem perspectiva',
      'Dificuldade para pegar no sono ou permanecer dormindo, ou dormir mais do que de costume',
      'Se sentir cansado/a ou com pouca energia',
      'Falta de apetite ou comendo demais',
      'Se sentir mal consigo mesmo/a, ou achar que você é um fracasso ou que decepcionou sua família ou você mesmo/a',
      'Dificuldade para se concentrar nas coisas, como ler o jornal ou ver televisão',
      'Lentidão para se movimentar ou falar, a ponto das outras pessoas perceberem; ou o oposto, estar tão agitado/a ou irrequieto/a que você fica andando de um lado para o outro muito mais do que de costume',
      'Pensar em se ferir de alguma maneira ou que seria melhor estar morto/a',
    ],
    opcoes: OPCOES,
    perguntaDificuldade: PERGUNTA_DIFICULDADE,
    opcoesDificuldade: DIFICULDADE,
    maximo: 27,
    faixas: [
      { minimo: 0, rotulo: 'mínima', grau: 0 },
      { minimo: 5, rotulo: 'leve', grau: 1 },
      { minimo: 10, rotulo: 'moderada', grau: 2 },
      { minimo: 15, rotulo: 'moderadamente grave', grau: 3 },
      { minimo: 20, rotulo: 'grave', grau: 4 },
    ],
    mudancaConfiavel: 6,
    itemRisco: 8,
  },
  gad7: {
    id: 'gad7',
    sigla: 'GAD-7',
    nome: 'Sintomas de ansiedade',
    enunciado: 'Durante as últimas 2 semanas, com que frequência você foi incomodado/a pelos problemas abaixo?',
    itens: [
      'Sentir-se nervoso/a, ansioso/a ou muito tenso/a',
      'Não ser capaz de impedir ou de controlar as preocupações',
      'Preocupar-se muito com diversas coisas',
      'Dificuldade para relaxar',
      'Ficar tão agitado/a que se torna difícil permanecer sentado/a',
      'Ficar facilmente aborrecido/a ou irritado/a',
      'Sentir medo como se algo horrível fosse acontecer',
    ],
    opcoes: OPCOES,
    perguntaDificuldade: PERGUNTA_DIFICULDADE,
    opcoesDificuldade: DIFICULDADE,
    maximo: 21,
    faixas: [
      { minimo: 0, rotulo: 'mínima', grau: 0 },
      { minimo: 5, rotulo: 'leve', grau: 1 },
      { minimo: 10, rotulo: 'moderada', grau: 2 },
      { minimo: 15, rotulo: 'grave', grau: 4 },
    ],
    mudancaConfiavel: 4,
    itemRisco: null,
  },
}

export const ORDEM_ESCALAS: IdEscala[] = ['phq9', 'gad7']

export function faixaDe(escala: IdEscala, total: number): FaixaGravidade {
  const faixas = ESCALAS[escala].faixas
  let atual = faixas[0]
  for (const f of faixas) if (total >= f.minimo) atual = f
  return atual
}

export interface Resultado {
  /** null quando falta resposta: o app não estima item faltando. */
  total: number | null
  faixa: FaixaGravidade | null
  completa: boolean
  /** Item de risco (9 do PHQ-9) acima de 0. */
  risco: boolean
  valorItemRisco: number | null
}

export function pontuar(a: Pick<AplicacaoEscala, 'escala' | 'respostas'>): Resultado {
  const def = ESCALAS[a.escala]
  const validas = a.respostas.slice(0, def.itens.length).filter((r) => r === 0 || r === 1 || r === 2 || r === 3)
  const completa = validas.length === def.itens.length
  const total = completa ? validas.reduce<number>((s, r) => s + r, 0) : null
  const valorItemRisco = def.itemRisco === null ? null : (a.respostas[def.itemRisco] ?? null)
  return {
    total,
    faixa: total === null ? null : faixaDe(a.escala, total),
    completa,
    risco: valorItemRisco !== null && valorItemRisco > 0,
    valorItemRisco,
  }
}

export type Mudanca = 'melhora' | 'piora' | 'estavel'

export interface PontoEscala<A extends AplicacaoEscala = AplicacaoEscala> extends Resultado {
  aplicacao: A
  data: DiaISO
  /** Diferença para a aplicação completa anterior da mesma escala. */
  variacao: number | null
  mudanca: Mudanca | null
}

/** Aplicações de uma escala em ordem de data, com a variação em relação à anterior. */
export function serieEscala<A extends AplicacaoEscala>(aplicacoes: A[], escala: IdEscala): PontoEscala<A>[] {
  const def = ESCALAS[escala]
  const ordenadas = aplicacoes.filter((a) => a.escala === escala).sort((x, y) => (x.data < y.data ? -1 : x.data > y.data ? 1 : 0))
  let anterior: number | null = null
  return ordenadas.map((aplicacao) => {
    const r = pontuar(aplicacao)
    let variacao: number | null = null
    let mudanca: Mudanca | null = null
    if (r.total !== null && anterior !== null) {
      variacao = r.total - anterior
      mudanca = variacao <= -def.mudancaConfiavel ? 'melhora' : variacao >= def.mudancaConfiavel ? 'piora' : 'estavel'
    }
    if (r.total !== null) anterior = r.total
    return { ...r, aplicacao, data: aplicacao.data, variacao, mudanca }
  })
}

export function janelaDeRecordacao(data: DiaISO): { de: DiaISO; ate: DiaISO } {
  return { de: somarDias(data, -(DIAS_JANELA - 1)), ate: data }
}

export type ContagemFases = Record<FaseOuIndeterminada, number>

const zerada = (): ContagemFases => ({ menstrual: 0, folicular: 0, ovulatoria: 0, lutea: 0, premenstrual: 0, indeterminada: 0 })

/** Quantos dias de cada fase cabem nas 2 semanas que a escala pergunta. Dia sem fase conhecida conta como indeterminada. */
export function composicaoJanela(data: DiaISO, segmentos: SegmentoFase[]): ContagemFases {
  const out = zerada()
  const { de, ate } = janelaDeRecordacao(data)
  const nDe = paraNumero(de)
  const nAte = paraNumero(ate)
  let conhecidos = 0
  for (const s of segmentos) {
    const ini = Math.max(nDe, paraNumero(s.inicio))
    const fim = Math.min(nAte, paraNumero(s.fim))
    if (fim < ini) continue
    out[s.fase] += fim - ini + 1
    conhecidos += fim - ini + 1
  }
  out.indeterminada += DIAS_JANELA - conhecidos
  return out
}

export type Metade = 'lutea' | 'folicular' | 'mista' | 'indeterminada'

/** Dias de uma metade do ciclo na janela para a aplicação contar como daquela metade (mais da metade dos 14). */
export const MINIMO_DIAS_METADE = 8

/**
 * Metade do ciclo que ocupou a maior parte da janela de 2 semanas.
 * Lútea = lútea inicial + pré-menstrual; folicular = menstrual + folicular. A ovulatória fica de fora,
 * por ser a transição. Classificar pela janela, e não pelo dia da aplicação, evita chamar de
 * "menstrual" uma resposta dada no dia 2 que fala das duas semanas pré-menstruais.
 */
export function metadeDaJanela(c: ContagemFases): Metade {
  if (c.indeterminada > DIAS_JANELA - MINIMO_DIAS_METADE) return 'indeterminada'
  if (c.lutea + c.premenstrual >= MINIMO_DIAS_METADE) return 'lutea'
  if (c.menstrual + c.folicular >= MINIMO_DIAS_METADE) return 'folicular'
  return 'mista'
}

export const ROTULO_METADE: Record<Metade, string> = {
  lutea: 'Metade lútea (lútea inicial + pré-menstrual)',
  folicular: 'Metade folicular (menstrual + folicular)',
  mista: 'Mista',
  indeterminada: 'Sem fase estimada',
}

export interface GrupoMetade {
  n: number
  media: number | null
}

export interface ComparacaoMetades {
  escala: IdEscala
  lutea: GrupoMetade
  folicular: GrupoMetade
  mista: number
  indeterminada: number
  /** Média lútea − média folicular; só com pelo menos `MINIMO_POR_GRUPO` aplicações em cada metade. */
  diferenca: number | null
}

export const MINIMO_POR_GRUPO = 2

/** Compara a pontuação média das aplicações cuja janela caiu na metade lútea com as da metade folicular. */
export function compararMetades(aplicacoes: AplicacaoEscala[], escala: IdEscala, segmentos: SegmentoFase[]): ComparacaoMetades {
  const somas = { lutea: [0, 0], folicular: [0, 0] }
  let mista = 0
  let indeterminada = 0
  for (const p of serieEscala(aplicacoes, escala)) {
    if (p.total === null) continue
    const m = metadeDaJanela(composicaoJanela(p.data, segmentos))
    if (m === 'mista') mista++
    else if (m === 'indeterminada') indeterminada++
    else {
      somas[m][0] += p.total
      somas[m][1]++
    }
  }
  const grupo = ([soma, n]: number[]): GrupoMetade => ({ n, media: n ? soma / n : null })
  const lutea = grupo(somas.lutea)
  const folicular = grupo(somas.folicular)
  const diferenca =
    lutea.n >= MINIMO_POR_GRUPO && folicular.n >= MINIMO_POR_GRUPO && lutea.media !== null && folicular.media !== null ? lutea.media - folicular.media : null
  return { escala, lutea, folicular, mista, indeterminada, diferenca }
}

export interface UltimaPontuacao {
  escala: IdEscala
  sigla: string
  data: DiaISO
  total: number | null
  faixa: string | null
  risco: boolean
  variacao: number | null
  mudanca: Mudanca | null
}

/** Última aplicação de cada escala, para o resumo da paciente e para relatórios. */
export function resumoEscalas(aplicacoes: AplicacaoEscala[]): UltimaPontuacao[] {
  const out: UltimaPontuacao[] = []
  for (const id of ORDEM_ESCALAS) {
    const ultimo = serieEscala(aplicacoes, id).at(-1)
    if (!ultimo) continue
    out.push({
      escala: id,
      sigla: ESCALAS[id].sigla,
      data: ultimo.data,
      total: ultimo.total,
      faixa: ultimo.faixa?.rotulo ?? null,
      risco: ultimo.risco,
      variacao: ultimo.variacao,
      mudanca: ultimo.mudanca,
    })
  }
  return out
}

/** Linhas de texto para relatórios: "PHQ-9 em 03/12/2026: 14 de 27 (moderada)". */
export function textoResumoEscalas(aplicacoes: AplicacaoEscala[]): string[] {
  return resumoEscalas(aplicacoes).map((u) => {
    const def = ESCALAS[u.escala]
    const valor = u.total === null ? 'incompleta' : `${u.total} de ${def.maximo} (${u.faixa})`
    return `${u.sigla} em ${formatarDia(u.data)}: ${valor}`
  })
}

export function textoAlertaRisco(data: DiaISO, valor: number): string {
  return `PHQ-9 de ${formatarDia(data)}: item 9 (pensar em se ferir ou que seria melhor estar morto/a) marcado como "${OPCOES[valor].toLowerCase()}". Avaliar o risco e registrar a avaliação na sessão.`
}
