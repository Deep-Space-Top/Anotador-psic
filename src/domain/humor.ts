// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { diferencaDias, mediana, paraNumero, deNumero, somarDias, type DiaISO } from './datas'
import type { RegistroDiario } from './tipos'
import type { SegmentoFase, FaseOuIndeterminada } from './ciclo'

/**
 * Sinais de humor, sono e adesão a partir do registro diário (formato inspirado no NIMH Life Chart).
 * As durações vêm dos critérios mínimos do DSM-5 (hipomania 4 dias, mania 7, depressão 14);
 * a queda de sono de 3 h vem do ChronoRecord. Todo sinal é "para avaliar", não diagnóstico.
 */

export type TipoSinal = 'hipomania' | 'mania' | 'depressao' | 'misto' | 'ciclagem-rapida' | 'queda-sono' | 'falha-adesao'

export interface Sinal {
  tipo: TipoSinal
  inicio: DiaISO
  fim: DiaISO
  descricao: string
}

export interface Limiares {
  nivelElevacao: number
  diasHipomania: number
  diasMania: number
  nivelDepressao: number
  diasDepressao: number
  diasMisto: number
  quedaSonoHoras: number
  janelaSonoDias: number
  minimoNoitesReferencia: number
  diasSemAdesao: number
  janelaAdesaoDias: number
  episodiosCiclagem: number
}

export const LIMIARES_PADRAO: Limiares = {
  nivelElevacao: 2,
  diasHipomania: 4,
  diasMania: 7,
  nivelDepressao: 2,
  diasDepressao: 14,
  diasMisto: 3,
  quedaSonoHoras: 3,
  janelaSonoDias: 14,
  minimoNoitesReferencia: 5,
  diasSemAdesao: 3,
  janelaAdesaoDias: 7,
  episodiosCiclagem: 4,
}

export const ROTULO_SINAL: Record<TipoSinal, string> = {
  hipomania: 'Padrão hipomaníaco',
  mania: 'Padrão maníaco',
  depressao: 'Padrão depressivo',
  misto: 'Dias mistos',
  'ciclagem-rapida': 'Possível ciclagem rápida',
  'queda-sono': 'Queda de sono',
  'falha-adesao': 'Falha de adesão',
}

/** Sequências de dias consecutivos (sem buracos) em que `cond` vale. */
function sequencias(porDia: Map<DiaISO, RegistroDiario>, cond: (r: RegistroDiario) => boolean): { inicio: DiaISO; fim: DiaISO; dias: number }[] {
  const dias = [...porDia.keys()].sort()
  const out: { inicio: DiaISO; fim: DiaISO; dias: number }[] = []
  let atual: { inicio: DiaISO; fim: DiaISO; dias: number } | null = null
  for (const dia of dias) {
    const r = porDia.get(dia)!
    if (cond(r)) {
      if (atual && diferencaDias(dia, atual.fim) === 1) {
        atual.fim = dia
        atual.dias++
      } else {
        atual = { inicio: dia, fim: dia, dias: 1 }
        out.push(atual)
      }
    } else {
      atual = null
    }
  }
  return out
}

/** Junta dias marcados em intervalos contínuos. */
function intervalos(dias: DiaISO[]): { inicio: DiaISO; fim: DiaISO }[] {
  const ord = [...new Set(dias)].sort()
  const out: { inicio: DiaISO; fim: DiaISO }[] = []
  for (const d of ord) {
    const ultimo = out.at(-1)
    if (ultimo && diferencaDias(d, ultimo.fim) === 1) ultimo.fim = d
    else out.push({ inicio: d, fim: d })
  }
  return out
}

export function detectarSinais(registros: RegistroDiario[], hoje: DiaISO, limiares: Partial<Limiares> = {}): Sinal[] {
  const L = { ...LIMIARES_PADRAO, ...limiares }
  const porDia = new Map(registros.filter((r) => r.data <= hoje).map((r) => [r.data, r]))
  const sinais: Sinal[] = []
  const episodios: Sinal[] = []

  for (const s of sequencias(porDia, (r) => (r.elevado ?? 0) >= L.nivelElevacao)) {
    if (s.dias >= L.diasMania) episodios.push({ tipo: 'mania', inicio: s.inicio, fim: s.fim, descricao: `${s.dias} dias seguidos com elevação moderada ou grave` })
    else if (s.dias >= L.diasHipomania) episodios.push({ tipo: 'hipomania', inicio: s.inicio, fim: s.fim, descricao: `${s.dias} dias seguidos com elevação moderada ou grave` })
  }
  for (const s of sequencias(porDia, (r) => (r.deprimido ?? 0) >= L.nivelDepressao)) {
    if (s.dias >= L.diasDepressao) episodios.push({ tipo: 'depressao', inicio: s.inicio, fim: s.fim, descricao: `${s.dias} dias seguidos com humor deprimido moderado ou grave` })
  }
  sinais.push(...episodios)

  for (const s of sequencias(porDia, (r) => (r.elevado ?? 0) >= 1 && (r.deprimido ?? 0) >= 1)) {
    // Sem número na descrição: cada período traz os próprios dias na interface.
    if (s.dias >= L.diasMisto) sinais.push({ tipo: 'misto', inicio: s.inicio, fim: s.fim, descricao: 'elevação e depressão no mesmo dia' })
  }

  const umAnoAtras = somarDias(hoje, -365)
  const recentes = episodios.filter((e) => e.fim >= umAnoAtras).sort((a, b) => (a.inicio < b.inicio ? -1 : 1))
  if (recentes.length >= L.episodiosCiclagem) {
    sinais.push({ tipo: 'ciclagem-rapida', inicio: recentes[0].inicio, fim: hoje, descricao: `${recentes.length} episódios nos últimos 12 meses` })
  }

  // Queda de sono em relação à mediana pessoal das noites anteriores.
  const diasComSono = [...porDia.values()].filter((r) => typeof r.horasSono === 'number').sort((a, b) => (a.data < b.data ? -1 : 1))
  const diasQueda: DiaISO[] = []
  for (const r of diasComSono) {
    const anteriores = diasComSono.filter((x) => x.data < r.data && diferencaDias(r.data, x.data) <= L.janelaSonoDias).map((x) => x.horasSono!)
    if (anteriores.length < L.minimoNoitesReferencia) continue
    const ref = mediana(anteriores)!
    if (ref - r.horasSono! >= L.quedaSonoHoras) diasQueda.push(r.data)
  }
  for (const i of intervalos(diasQueda)) {
    sinais.push({ tipo: 'queda-sono', inicio: i.inicio, fim: i.fim, descricao: `Sono ${L.quedaSonoHoras} h ou mais abaixo da mediana das ${L.janelaSonoDias} noites anteriores` })
  }

  // Falha de adesão: N dias sem tomar a medicação dentro de uma janela móvel.
  const semAdesao = new Set([...porDia.values()].filter((r) => r.adesao === 'nenhuma').map((r) => r.data))
  const diasFalha: DiaISO[] = []
  for (const d of semAdesao) {
    const n = paraNumero(d)
    let conta = 0
    let primeiro = n
    for (let k = 0; k < L.janelaAdesaoDias; k++) {
      if (semAdesao.has(deNumero(n - k))) {
        conta++
        primeiro = n - k
      }
    }
    // Marca da primeira falha da janela até o dia atual, para virar um intervalo contínuo.
    if (conta >= L.diasSemAdesao) for (let x = primeiro; x <= n; x++) diasFalha.push(deNumero(x))
  }
  for (const i of intervalos(diasFalha)) {
    sinais.push({ tipo: 'falha-adesao', inicio: i.inicio, fim: i.fim, descricao: `${L.diasSemAdesao} dias ou mais sem medicação em ${L.janelaAdesaoDias}` })
  }

  return sinais.sort((a, b) => (a.fim < b.fim ? 1 : a.fim > b.fim ? -1 : 0))
}

export interface MediaPorFase {
  fase: FaseOuIndeterminada
  dias: number
  deprimido: number | null
  elevado: number | null
  irritavel: number | null
  ansioso: number | null
  horasSono: number | null
}

/** Médias de humor e sono em cada fase do ciclo, para comparar fases lado a lado. */
export function mediasPorFase(registros: RegistroDiario[], segmentos: SegmentoFase[]): MediaPorFase[] {
  const acc = new Map<FaseOuIndeterminada, RegistroDiario[]>()
  for (const r of registros) {
    const seg = segmentos.find((s) => s.inicio <= r.data && r.data <= s.fim)
    if (!seg) continue
    const lista = acc.get(seg.fase) ?? []
    lista.push(r)
    acc.set(seg.fase, lista)
  }
  const med = (lista: RegistroDiario[], campo: 'deprimido' | 'elevado' | 'irritavel' | 'ansioso' | 'horasSono') => {
    const v = lista.map((r) => r[campo]).filter((x): x is number => typeof x === 'number')
    return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null
  }
  const ordem: FaseOuIndeterminada[] = ['menstrual', 'folicular', 'ovulatoria', 'lutea', 'premenstrual', 'indeterminada']
  return ordem
    .filter((f) => acc.has(f))
    .map((fase) => {
      const lista = acc.get(fase)!
      return {
        fase,
        dias: lista.length,
        deprimido: med(lista, 'deprimido'),
        elevado: med(lista, 'elevado'),
        irritavel: med(lista, 'irritavel'),
        ansioso: med(lista, 'ansioso'),
        horasSono: med(lista, 'horasSono'),
      }
    })
}

/** Dias mínimos numa fase para mostrar a proporção; abaixo disso a interface mostra "poucos dados". */
export const MIN_DIAS_PROPORCAO = 5

export interface ProporcaoPorFase {
  fase: FaseOuIndeterminada
  /** Dias com o campo registrado nesta fase. */
  dias: number
  /** Dias com sintoma: humor no limiar ou acima; sono abaixo do limiar em horas. */
  comSintoma: number
  /** Proporção de dias com sintoma (0 a 1), ou null com poucos dados. */
  proporcao: number | null
}

/**
 * Proporção de dias com sintoma em cada fase do ciclo. Humor: nível igual ou maior que `limiar` (2 = moderado).
 * Sono (horasSono): noites com menos de `limiar` horas. A interface só mostra; o cálculo fica aqui.
 */
export function proporcaoPorFase(
  registros: RegistroDiario[],
  segmentos: SegmentoFase[],
  campo: 'deprimido' | 'elevado' | 'irritavel' | 'ansioso' | 'horasSono',
  limiar = 2,
): ProporcaoPorFase[] {
  const sintoma = (v: number) => (campo === 'horasSono' ? v < limiar : v >= limiar)
  const acc = new Map<FaseOuIndeterminada, { dias: number; comSintoma: number }>()
  for (const r of registros) {
    const v = r[campo]
    if (typeof v !== 'number') continue
    const seg = segmentos.find((s) => s.inicio <= r.data && r.data <= s.fim)
    if (!seg) continue
    const atual = acc.get(seg.fase) ?? { dias: 0, comSintoma: 0 }
    atual.dias += 1
    if (sintoma(v)) atual.comSintoma += 1
    acc.set(seg.fase, atual)
  }
  const ordem: FaseOuIndeterminada[] = ['menstrual', 'folicular', 'ovulatoria', 'lutea', 'premenstrual', 'indeterminada']
  return ordem
    .filter((f) => acc.has(f))
    .map((fase) => {
      const { dias, comSintoma } = acc.get(fase)!
      return { fase, dias, comSintoma, proporcao: dias >= MIN_DIAS_PROPORCAO ? comSintoma / dias : null }
    })
}

/** Dias sem registro diário entre `desde` (excluído) e `ate` (incluído). */
export function diasSemRegistro(desde: DiaISO, ate: DiaISO, datasRegistradas: string[]): number {
  const com = new Set(datasRegistradas)
  let n = 0
  for (let d = somarDias(desde, 1); d <= ate; d = somarDias(d, 1)) if (!com.has(d)) n += 1
  return n
}
