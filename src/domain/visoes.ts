// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { estatisticaCiclo, faseNoDia, iniciosOrdenados, PARAMETROS_CICLO, type FaseOuIndeterminada } from './ciclo'
import { diferencaDias, somarDias, type DiaISO } from './datas'
import type { Menstruacao, RegistroDiario } from './tipos'

/**
 * Montagens de dados para as visões dos gráficos (calendário, sono × humor, duração dos ciclos).
 * Só contas puras: sem React, para poder testar as regras separadamente da tela.
 */

/** Campos de humor e ansiedade mostrados nas visões, todos com níveis de 0 a 3. */
export type CampoNivel = 'elevado' | 'deprimido' | 'irritavel' | 'ansioso'

export const ROTULO_CAMPO: Record<CampoNivel, string> = {
  elevado: 'Humor elevado',
  deprimido: 'Humor deprimido',
  irritavel: 'Irritabilidade',
  ansioso: 'Ansiedade',
}

const dois = (n: number) => String(n).padStart(2, '0')

/** Semanas de um mês, de domingo a sábado. Células fora do mês ficam null. `mes` vai de 1 a 12. */
export function semanasDoMes(ano: number, mes: number): (DiaISO | null)[][] {
  const total = new Date(Date.UTC(ano, mes, 0)).getUTCDate()
  const inicio = new Date(Date.UTC(ano, mes - 1, 1)).getUTCDay()
  const celulas: (DiaISO | null)[] = Array.from({ length: inicio }, () => null)
  for (let d = 1; d <= total; d++) celulas.push(`${ano}-${dois(mes)}-${dois(d)}`)
  while (celulas.length % 7 !== 0) celulas.push(null)
  const semanas: (DiaISO | null)[][] = []
  for (let i = 0; i < celulas.length; i += 7) semanas.push(celulas.slice(i, i + 7))
  return semanas
}

/** Faixas de horas de sono da matriz sono × humor. A última é aberta. */
export const FAIXAS_SONO = [
  { rotulo: '< 5 h', min: 0, max: 5 },
  { rotulo: '5–6 h', min: 5, max: 6 },
  { rotulo: '6–7 h', min: 6, max: 7 },
  { rotulo: '7–8 h', min: 7, max: 8 },
  { rotulo: '8–9 h', min: 8, max: 9 },
  { rotulo: '9 h +', min: 9, max: Infinity },
] as const

export interface MatrizSonoHumor {
  /** contagem[nivel][faixa]: quantos dias caíram nessa combinação. Níveis de 0 a 3. */
  contagem: number[][]
  total: number
  maximo: number
}

/** Dias com sono informado e o campo de humor também informado, cruzados por faixa de sono. */
export function matrizSonoHumor(registros: RegistroDiario[], campo: CampoNivel, de: DiaISO, ate: DiaISO): MatrizSonoHumor {
  const contagem = [0, 1, 2, 3].map(() => FAIXAS_SONO.map(() => 0))
  let total = 0
  for (const r of registros) {
    if (r.data < de || r.data > ate) continue
    const nivel = r[campo]
    const sono = r.horasSono
    if (nivel === undefined || typeof sono !== 'number' || sono <= 0) continue
    const faixa = FAIXAS_SONO.findIndex((f) => sono >= f.min && sono < f.max)
    if (faixa < 0) continue
    contagem[nivel][faixa]++
    total++
  }
  return { contagem, total, maximo: Math.max(0, ...contagem.flat()) }
}

export interface CicloHistorico {
  /** Início do ciclo (dia 1). */
  inicio: DiaISO
  duracao: number
  dentroDaFaixa: boolean
}

/**
 * Duração de cada ciclo fechado, do início de uma menstruação até a seguinte.
 * Devolve só os `maximo` mais recentes, em ordem cronológica.
 */
export function historicoCiclos(menstruacoes: Pick<Menstruacao, 'inicio'>[], maximo = 12): CicloHistorico[] {
  const inicios = iniciosOrdenados(menstruacoes)
  const { duracaoMinima, duracaoMaxima } = PARAMETROS_CICLO
  const ciclos: CicloHistorico[] = []
  for (let i = 1; i < inicios.length; i++) {
    const duracao = diferencaDias(inicios[i], inicios[i - 1])
    ciclos.push({ inicio: inicios[i - 1], duracao, dentroDaFaixa: duracao >= duracaoMinima && duracao <= duracaoMaxima })
  }
  return ciclos.slice(-maximo)
}

/** Mediana da duração dos ciclos válidos, ou null quando não há nenhum (a estatística devolve um padrão nesse caso). */
export function medianaCiclos(menstruacoes: Pick<Menstruacao, 'inicio'>[]): number | null {
  const e = estatisticaCiclo(menstruacoes)
  return e.ciclosValidos > 0 ? e.duracaoTipica : null
}

/**
 * Fase de um dia depois de hoje, projetada a partir do último início e da duração típica.
 * A regra de atraso de `segmentosDeFase` vale para o passado; no futuro o ciclo recomeça
 * a cada `duracaoTipica` dias. Devolve null para dias até hoje (use os segmentos reais).
 */
export function faseProjetada(
  menstruacoes: Menstruacao[],
  dia: DiaISO,
  hoje: DiaISO,
): { fase: FaseOuIndeterminada; previsto: true } | null {
  if (dia <= hoje) return null
  const passadas = menstruacoes.filter((m) => m.inicio <= hoje)
  const inicios = iniciosOrdenados(passadas)
  if (inicios.length === 0) return null
  const ultimo = inicios[inicios.length - 1]
  const registro = passadas.find((m) => m.inicio === ultimo)
  const L = estatisticaCiclo(passadas).duracaoTipica
  const diasMenstruacao = registro?.fim ? diferencaDias(registro.fim, ultimo) + 1 : PARAMETROS_CICLO.menstruacaoPadrao
  // Atrasada: a data prevista já passou, então o futuro não tem ciclo para projetar até uma nova menstruação.
  // Só é atraso depois do dia previsto: no próprio dia a menstruação ainda é esperada.
  if (somarDias(ultimo, L) < hoje) return { fase: 'indeterminada', previsto: true }
  const posicao = ((diferencaDias(dia, ultimo) % L) + L) % L
  return { fase: faseNoDia(posicao + 1, L, diasMenstruacao), previsto: true }
}
