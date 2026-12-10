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

export interface ResultadoCicloPM {
  inicioCiclo: DiaISO
  proximoInicio: DiaISO
  dimensoes: Record<Dimensao, ResultadoDimensao>
  alterado: boolean
  avaliavel: boolean
}

export interface AnalisePreMenstrual {
  ciclos: ResultadoCicloPM[]
  ciclosAvaliaveis: number
  ciclosAlterados: number
  padraoConsistente: boolean
  dimensoesAlteradas: Dimensao[]
}

function valoresNaJanela(porDia: Map<DiaISO, RegistroDiario>, de: DiaISO, dias: number, dim: Dimensao): number[] {
  const out: number[] = []
  for (let i = 0; i < dias; i++) {
    const v = porDia.get(somarDias(de, i))?.[dim]
    if (typeof v === 'number') out.push(v)
  }
  return out
}

const media = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length

export function analisarPreMenstrual(menstruacoes: Menstruacao[], registros: RegistroDiario[]): AnalisePreMenstrual {
  const p = PARAMETROS_CPASS
  const porDia = new Map(registros.map((r) => [r.data, r]))
  const inicios = iniciosOrdenados(menstruacoes)
  const ciclos: ResultadoCicloPM[] = []

  for (let i = 0; i + 1 < inicios.length; i++) {
    const proximo = inicios[i + 1]
    const inicioPre = somarDias(proximo, -7)
    const inicioPos = somarDias(proximo, 3)
    const dimensoes = {} as Record<Dimensao, ResultadoDimensao>
    let avaliavel = false
    let alterado = false
    for (const dim of DIMENSOES) {
      const pre = valoresNaJanela(porDia, inicioPre, 7, dim)
      const pos = valoresNaJanela(porDia, inicioPos, 7, dim)
      const dadosSuficientes = pre.length >= p.minimoRegistrosPorSemana && pos.length >= p.minimoRegistrosPorSemana
      if (!dadosSuficientes) {
        dimensoes[dim] = { mediaPre: pre.length ? media(pre) : null, mediaPos: pos.length ? media(pos) : null, mudanca: null, dadosSuficientes, alterado: false }
        continue
      }
      avaliavel = true
      const mediaPre = media(pre)
      const mediaPos = media(pos)
      const mudanca = (mediaPre - mediaPos) / p.amplitudeEscala
      const dimAlterada = mudanca >= p.mudancaRelativa && Math.max(...pre) >= p.picoPreMinimo && Math.max(...pos) <= p.picoPosMaximo
      if (dimAlterada) alterado = true
      dimensoes[dim] = { mediaPre, mediaPos, mudanca, dadosSuficientes, alterado: dimAlterada }
    }
    ciclos.push({ inicioCiclo: inicios[i], proximoInicio: proximo, dimensoes, alterado, avaliavel })
  }

  const ciclosAlterados = ciclos.filter((c) => c.alterado).length
  const dimensoesAlteradas = DIMENSOES.filter((d) => ciclos.filter((c) => c.dimensoes[d].alterado).length >= p.ciclosParaPadrao)
  return {
    ciclos,
    ciclosAvaliaveis: ciclos.filter((c) => c.avaliavel).length,
    ciclosAlterados,
    padraoConsistente: ciclosAlterados >= p.ciclosParaPadrao,
    dimensoesAlteradas,
  }
}
