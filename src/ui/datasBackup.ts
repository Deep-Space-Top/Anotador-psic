// SPDX-FileCopyrightText: 2026 Space-Red-06 e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Lembrete discreto de backup. Os dados só existem nos aparelhos: se o navegador apagar os dados do site,
 * o aparelho sumir ou a senha for esquecida, só um backup ou outro aparelho pareado traz tudo de volta.
 * As datas ficam no localStorage deste aparelho (não são dado clínico).
 */
const CHAVE = 'prontuario-livre.backup'
const DIA_MS = 86_400_000
/** Dias sem backup até lembrar. */
export const INTERVALO_DIAS = 30
/** Dias de uso antes do primeiro lembrete (quem acabou de instalar ainda não tem o que perder). */
export const CARENCIA_DIAS = 7

export interface DatasBackup {
  /** Primeira vez que o cofre foi aberto neste aparelho (ms). */
  inicio?: number
  ultimo?: number
  adiadoAte?: number
}

export function precisaLembrar(d: DatasBackup, agora: number): boolean {
  if (d.adiadoAte !== undefined && agora < d.adiadoAte) return false
  if (d.ultimo !== undefined) return agora - d.ultimo >= INTERVALO_DIAS * DIA_MS
  return d.inicio !== undefined && agora - d.inicio >= CARENCIA_DIAS * DIA_MS
}

export function diasDesde(ms: number, agora: number): number {
  return Math.floor((agora - ms) / DIA_MS)
}

function numero(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined
}

export function lerDatasBackup(): DatasBackup {
  try {
    const o = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as Record<string, unknown> | null
    if (!o || typeof o !== 'object') return {}
    return { inicio: numero(o.inicio), ultimo: numero(o.ultimo), adiadoAte: numero(o.adiadoAte) }
  } catch {
    return {}
  }
}

function salvar(d: DatasBackup): void {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(d))
  } catch {
    /* armazenamento cheio ou bloqueado: o lembrete só deixa de funcionar */
  }
}

/** Marca o início do uso neste aparelho, se ainda não houver. */
export function registrarUso(agora = Date.now()): DatasBackup {
  const d = lerDatasBackup()
  if (d.inicio === undefined) salvar({ ...d, inicio: agora })
  return lerDatasBackup()
}

export function registrarBackup(agora = Date.now()): void {
  salvar({ ...lerDatasBackup(), ultimo: agora, adiadoAte: undefined })
}

export function adiarLembrete(agora = Date.now()): void {
  salvar({ ...lerDatasBackup(), adiadoAte: agora + INTERVALO_DIAS * DIA_MS })
}
