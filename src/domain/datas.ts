// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Datas clínicas são guardadas como dia local no formato AAAA-MM-DD.
 * Todas as contas usam UTC internamente para não sofrer com fuso e horário de verão.
 */
export type DiaISO = string

const MS_DIA = 86_400_000

export function paraNumero(dia: DiaISO): number {
  const [a, m, d] = dia.split('-').map(Number)
  return Math.round(Date.UTC(a, m - 1, d) / MS_DIA)
}

export function deNumero(n: number): DiaISO {
  return new Date(n * MS_DIA).toISOString().slice(0, 10)
}

export function somarDias(dia: DiaISO, n: number): DiaISO {
  return deNumero(paraNumero(dia) + n)
}

/** Quantos dias `a` está depois de `b` (negativo se antes). */
export function diferencaDias(a: DiaISO, b: DiaISO): number {
  return paraNumero(a) - paraNumero(b)
}

export function hojeLocal(agora = new Date()): DiaISO {
  const a = agora.getFullYear()
  const m = String(agora.getMonth() + 1).padStart(2, '0')
  const d = String(agora.getDate()).padStart(2, '0')
  return `${a}-${m}-${d}`
}

export function ehDiaValido(dia: string): dia is DiaISO {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return false
  return deNumero(paraNumero(dia)) === dia
}

export function formatarDia(dia: DiaISO): string {
  const [a, m, d] = dia.split('-')
  return `${d}/${m}/${a}`
}

export function mediana(valores: number[]): number | null {
  if (valores.length === 0) return null
  const ord = [...valores].sort((x, y) => x - y)
  const meio = Math.floor(ord.length / 2)
  return ord.length % 2 ? ord[meio] : (ord[meio - 1] + ord[meio]) / 2
}

export function desvioPadrao(valores: number[]): number | null {
  if (valores.length < 2) return null
  const media = valores.reduce((s, v) => s + v, 0) / valores.length
  const variancia = valores.reduce((s, v) => s + (v - media) ** 2, 0) / (valores.length - 1)
  return Math.sqrt(variancia)
}
