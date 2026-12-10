// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { desvioPadrao, diferencaDias, mediana, paraNumero, deNumero, somarDias, type DiaISO } from './datas'
import type { Menstruacao, SituacaoReprodutiva } from './tipos'

/**
 * Estimativa de fase do ciclo menstrual a partir apenas das datas de início da menstruação.
 *
 * A ovulação é contada para trás a partir da próxima menstruação (fase lútea assumida de 14 dias),
 * porque é a fase folicular que mais varia entre ciclos (Fehring et al., 2006).
 * Tudo aqui é estimativa e sai sempre acompanhado do grau de confiança.
 */

export type Fase = 'menstrual' | 'folicular' | 'ovulatoria' | 'lutea' | 'premenstrual'
export type FaseOuIndeterminada = Fase | 'indeterminada'
export type Confianca = 'alta' | 'media' | 'baixa'

export const ROTULO_FASE: Record<FaseOuIndeterminada, string> = {
  menstrual: 'Menstrual',
  folicular: 'Folicular',
  ovulatoria: 'Ovulatória',
  lutea: 'Lútea inicial',
  premenstrual: 'Pré-menstrual',
  indeterminada: 'Indeterminada',
}

export const PARAMETROS_CICLO = {
  /** Ciclos fora desta faixa são tratados como registro faltando ou amenorreia, não entram na mediana. */
  duracaoMinima: 18,
  duracaoMaxima: 60,
  /** Quantos ciclos recentes entram na mediana. */
  ciclosConsiderados: 6,
  duracaoPadrao: 28,
  faseLutea: 14,
  menstruacaoPadrao: 5,
  /** Dias de tolerância depois da data prevista antes de chamar a fase de indeterminada. */
  toleranciaAtraso: 7,
}

export interface EstatisticaCiclo {
  duracaoTipica: number
  ciclosValidos: number
  desvio: number | null
  duracoes: number[]
  confianca: Confianca
}

export type EstadoCiclo =
  | { tipo: 'sem-dados' }
  | { tipo: 'nao-se-aplica'; motivo: string }
  | {
      tipo: 'ativo'
      inicio: DiaISO
      dia: number
      fase: FaseOuIndeterminada
      proximaPrevista: DiaISO
      ovulacaoEstimada: DiaISO
      estatistica: EstatisticaCiclo
      confianca: Confianca
      atraso: number
      diasMenstruacao: number
      /** Contracepção hormonal: o dia do ciclo vale, as fases hormonais naturais não. */
      hormonal: boolean
    }

export function iniciosOrdenados(menstruacoes: Pick<Menstruacao, 'inicio'>[]): DiaISO[] {
  return [...new Set(menstruacoes.map((m) => m.inicio))].sort()
}

export function estatisticaCiclo(menstruacoes: Pick<Menstruacao, 'inicio'>[]): EstatisticaCiclo {
  const inicios = iniciosOrdenados(menstruacoes)
  const todas: number[] = []
  for (let i = 1; i < inicios.length; i++) todas.push(diferencaDias(inicios[i], inicios[i - 1]))
  const p = PARAMETROS_CICLO
  const validas = todas.filter((d) => d >= p.duracaoMinima && d <= p.duracaoMaxima).slice(-p.ciclosConsiderados)
  const duracaoTipica = Math.round(mediana(validas) ?? p.duracaoPadrao)
  const desvio = desvioPadrao(validas)
  let confianca: Confianca = 'baixa'
  if (validas.length >= 3 && desvio !== null && desvio <= 3) confianca = 'alta'
  else if (validas.length >= 1 && (desvio === null || desvio <= 7)) confianca = 'media'
  return { duracaoTipica, ciclosValidos: validas.length, desvio, duracoes: todas, confianca }
}

/**
 * Fase de um dia do ciclo (dia 1 = início da menstruação) num ciclo de `duracao` dias.
 * Dias além da duração ficam na fase pré-menstrual até a tolerância e depois indeterminados.
 */
export function faseNoDia(dia: number, duracao: number, diasMenstruacao = PARAMETROS_CICLO.menstruacaoPadrao): FaseOuIndeterminada {
  const p = PARAMETROS_CICLO
  if (dia < 1) return 'indeterminada'
  if (dia <= diasMenstruacao) return 'menstrual'
  if (dia > duracao + p.toleranciaAtraso) return 'indeterminada'
  if (dia > duracao) return 'premenstrual'
  const ovulacao = duracao + 1 - p.faseLutea
  if (dia >= duracao - 6) return 'premenstrual'
  if (dia >= ovulacao + 2) return 'lutea'
  if (dia >= ovulacao - 2) return 'ovulatoria'
  return 'folicular'
}

const SITUACOES_SEM_CICLO: Partial<Record<SituacaoReprodutiva, string>> = {
  gestante: 'Gestante: sem ciclo menstrual a acompanhar.',
  menopausa: 'Menopausa: sem ciclo menstrual a acompanhar.',
  'nao-se-aplica': 'Acompanhamento de ciclo não se aplica.',
}

export function estadoAtual(
  menstruacoes: Menstruacao[],
  hoje: DiaISO,
  situacao: SituacaoReprodutiva = 'ciclando',
): EstadoCiclo {
  const motivo = SITUACOES_SEM_CICLO[situacao]
  if (motivo) return { tipo: 'nao-se-aplica', motivo }
  const passadas = menstruacoes.filter((m) => m.inicio <= hoje)
  if (passadas.length === 0) return { tipo: 'sem-dados' }

  const estatistica = estatisticaCiclo(passadas)
  const ultima = [...passadas].sort((a, b) => (a.inicio < b.inicio ? 1 : -1))[0]
  const dia = diferencaDias(hoje, ultima.inicio) + 1
  const diasMenstruacao = ultima.fim ? diferencaDias(ultima.fim, ultima.inicio) + 1 : PARAMETROS_CICLO.menstruacaoPadrao
  const L = estatistica.duracaoTipica
  const proximaPrevista = somarDias(ultima.inicio, L)
  const ovulacaoEstimada = somarDias(proximaPrevista, -PARAMETROS_CICLO.faseLutea)
  const atraso = Math.max(0, dia - L - 1)
  const hormonal = situacao === 'contracepcao-hormonal'
  let fase = faseNoDia(dia, L, diasMenstruacao)
  let confianca = estatistica.confianca
  if (atraso > 0 || situacao === 'pos-parto' || situacao === 'perimenopausa') confianca = 'baixa'
  if (hormonal && fase !== 'menstrual') fase = 'indeterminada'
  return { tipo: 'ativo', inicio: ultima.inicio, dia, fase, proximaPrevista, ovulacaoEstimada, estatistica, confianca, atraso, diasMenstruacao, hormonal }
}

export interface SegmentoFase {
  inicio: DiaISO
  fim: DiaISO
  fase: FaseOuIndeterminada
  /** Ciclo ainda aberto e dia depois de `hoje`: fase prevista. */
  previsto: boolean
  /** Ciclo ainda aberto e dia até `hoje`, sem a menstruação seguinte para confirmar: fase estimada. */
  estimado: boolean
}

/**
 * Fases dia a dia entre `de` e `ate`, agrupadas em segmentos.
 * Ciclos já fechados usam a data real da menstruação seguinte (mais preciso);
 * o ciclo aberto usa a duração típica. No ciclo aberto, dia até `hoje` é estimado e dia depois é previsto
 * (DESIGN.md, regra clínica 2). Sem `hoje`, vale `ate`.
 */
export function segmentosDeFase(menstruacoes: Menstruacao[], de: DiaISO, ate: DiaISO, hoje: DiaISO = ate): SegmentoFase[] {
  const ordenadas = [...menstruacoes].sort((a, b) => (a.inicio < b.inicio ? -1 : 1))
  const inicios = iniciosOrdenados(ordenadas)
  if (inicios.length === 0) return []
  const { duracaoTipica } = estatisticaCiclo(ordenadas.filter((m) => m.inicio <= ate))
  const p = PARAMETROS_CICLO
  const segmentos: SegmentoFase[] = []
  const nDe = paraNumero(de)
  const nAte = paraNumero(ate)

  for (let n = nDe; n <= nAte; n++) {
    const dia = deNumero(n)
    let idx = -1
    for (let i = inicios.length - 1; i >= 0; i--) {
      if (inicios[i] <= dia) {
        idx = i
        break
      }
    }
    if (idx < 0) continue
    const inicio = inicios[idx]
    const registro = ordenadas.find((m) => m.inicio === inicio)
    const diasMenstruacao = registro?.fim ? diferencaDias(registro.fim, inicio) + 1 : p.menstruacaoPadrao
    const proxima = inicios[idx + 1]
    const duracaoReal = proxima ? diferencaDias(proxima, inicio) : null
    const aberto = duracaoReal === null
    const previsto = aberto && dia > hoje
    const estimado = aberto && dia <= hoje
    const diaDoCiclo = diferencaDias(dia, inicio) + 1
    let fase: FaseOuIndeterminada
    if (duracaoReal !== null && (duracaoReal < p.duracaoMinima || duracaoReal > p.duracaoMaxima)) {
      fase = diaDoCiclo <= diasMenstruacao ? 'menstrual' : 'indeterminada'
    } else {
      fase = faseNoDia(diaDoCiclo, duracaoReal ?? duracaoTipica, diasMenstruacao)
    }
    const ultimo = segmentos.at(-1)
    if (ultimo && ultimo.fase === fase && ultimo.previsto === previsto && ultimo.estimado === estimado && paraNumero(ultimo.fim) === n - 1) {
      ultimo.fim = dia
    } else {
      segmentos.push({ inicio: dia, fim: dia, fase, previsto, estimado })
    }
  }
  return segmentos
}

/** Fase (estimada) de uma data qualquer, útil para mostrar ao lado de cada sessão. */
export function faseNaData(menstruacoes: Menstruacao[], dia: DiaISO): FaseOuIndeterminada | null {
  const seg = segmentosDeFase(menstruacoes, dia, dia)
  return seg[0]?.fase ?? null
}
