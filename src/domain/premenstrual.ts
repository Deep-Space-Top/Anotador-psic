// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { somarDias, type DiaISO } from './datas'
import { iniciosOrdenados } from './ciclo'
import type { Menstruacao, Nivel, RegistroDiario } from './tipos'

/**
 * Triagem de piora pré-menstrual adaptada do C-PASS (Eisenlohr-Moul et al., 2017).
 *
 * Para cada ciclo fechado compara a semana pré-menstrual (dias −7 a −1 antes da menstruação seguinte)
 * com a semana pós-menstrual seguinte (dias 4 a 10 do novo ciclo).
 * O C-PASS original usa os 21 itens da DRSP numa escala de 1 a 6; aqui são 4 dimensões de 0 a 3,
 * então o resultado é um sinal para investigação, nunca um diagnóstico.
 */

export type Dimensao = 'deprimido' | 'irritavel' | 'ansioso' | 'elevado'
export const DIMENSOES: Dimensao[] = ['deprimido', 'irritavel', 'ansioso', 'elevado']

export const ROTULO_DIMENSAO: Record<Dimensao, string> = {
  deprimido: 'Humor deprimido',
  irritavel: 'Irritabilidade',
  ansioso: 'Ansiedade',
  elevado: 'Humor elevado',
}

export const PARAMETROS_CPASS = {
  minimoRegistrosPorSemana: 3,
  /** Aumento mínimo da média, como fração da escala (0 a 3). */
  mudancaRelativa: 0.3,
  /** Pico pré-menstrual precisa chegar a moderado. */
  picoPreMinimo: 2 as Nivel,
  /** Semana pós-menstrual não pode passar de leve. */
  picoPosMaximo: 1 as Nivel,
  ciclosParaPadrao: 2,
  amplitudeEscala: 3,
}

export interface ResultadoDimensao {
  mediaPre: number | null
  mediaPos: number | null
  mudanca: number | null
  dadosSuficientes: boolean
  alterado: boolean
}

export interface ResultadoCicloPM<K extends string = Dimensao> {
  inicioCiclo: DiaISO
  proximoInicio: DiaISO
  dimensoes: Record<K, ResultadoDimensao>
  alterado: boolean
  avaliavel: boolean
}

export interface AnalisePreMenstrual<K extends string = Dimensao> {
  ciclos: ResultadoCicloPM<K>[]
  ciclosAvaliaveis: number
  ciclosAlterados: number
  padraoConsistente: boolean
  dimensoesAlteradas: K[]
}

/** Um item comparado entre as duas semanas: de onde vem o valor (0 a 3) de cada dia. */
export interface ItemComparado<K extends string> {
  id: K
  valor: (r: RegistroDiario) => number | undefined
}

function valoresNaJanela(porDia: Map<DiaISO, RegistroDiario>, de: DiaISO, dias: number, valor: (r: RegistroDiario) => number | undefined): number[] {
  const out: number[] = []
  for (let i = 0; i < dias; i++) {
    const r = porDia.get(somarDias(de, i))
    const v = r ? valor(r) : undefined
    if (typeof v === 'number') out.push(v)
  }
  return out
}

const media = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length

/** Compara a semana pré-menstrual com a pós-menstrual para qualquer conjunto de itens de 0 a 3. */
export function compararSemanas<K extends string>(menstruacoes: Menstruacao[], registros: RegistroDiario[], itens: ItemComparado<K>[]): AnalisePreMenstrual<K> {
  const p = PARAMETROS_CPASS
  const porDia = new Map(registros.map((r) => [r.data, r]))
  const inicios = iniciosOrdenados(menstruacoes)
  const ciclos: ResultadoCicloPM<K>[] = []

  for (let i = 0; i + 1 < inicios.length; i++) {
    const proximo = inicios[i + 1]
    const inicioPre = somarDias(proximo, -7)
    const inicioPos = somarDias(proximo, 3)
    const dimensoes = {} as Record<K, ResultadoDimensao>
    let avaliavel = false
    let alterado = false
    for (const item of itens) {
      const pre = valoresNaJanela(porDia, inicioPre, 7, item.valor)
      const pos = valoresNaJanela(porDia, inicioPos, 7, item.valor)
      const dadosSuficientes = pre.length >= p.minimoRegistrosPorSemana && pos.length >= p.minimoRegistrosPorSemana
      if (!dadosSuficientes) {
        dimensoes[item.id] = { mediaPre: pre.length ? media(pre) : null, mediaPos: pos.length ? media(pos) : null, mudanca: null, dadosSuficientes, alterado: false }
        continue
      }
      avaliavel = true
      const mediaPre = media(pre)
      const mediaPos = media(pos)
      const mudanca = (mediaPre - mediaPos) / p.amplitudeEscala
      const dimAlterada = mudanca >= p.mudancaRelativa && Math.max(...pre) >= p.picoPreMinimo && Math.max(...pos) <= p.picoPosMaximo
      if (dimAlterada) alterado = true
      dimensoes[item.id] = { mediaPre, mediaPos, mudanca, dadosSuficientes, alterado: dimAlterada }
    }
    ciclos.push({ inicioCiclo: inicios[i], proximoInicio: proximo, dimensoes, alterado, avaliavel })
  }

  const ciclosAlterados = ciclos.filter((c) => c.alterado).length
  const dimensoesAlteradas = itens.map((x) => x.id).filter((d) => ciclos.filter((c) => c.dimensoes[d].alterado).length >= p.ciclosParaPadrao)
  return {
    ciclos,
    ciclosAvaliaveis: ciclos.filter((c) => c.avaliavel).length,
    ciclosAlterados,
    padraoConsistente: ciclosAlterados >= p.ciclosParaPadrao,
    dimensoesAlteradas,
  }
}

export function analisarPreMenstrual(menstruacoes: Menstruacao[], registros: RegistroDiario[]): AnalisePreMenstrual {
  return compararSemanas(
    menstruacoes,
    registros,
    DIMENSOES.map((d) => ({ id: d, valor: (r: RegistroDiario) => r[d] })),
  )
}
