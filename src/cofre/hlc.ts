// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Relógio lógico híbrido (HLC): ordena versões de um registro entre aparelhos
 * mesmo quando os relógios estão um pouco dessincronizados.
 * Formato de largura fixa, comparável como texto: mmmmmmmmmm-ccccc-aparelho
 */

const LARGURA_MS = 10
const LARGURA_CONTADOR = 5

export function formatarHLC(ms: number, contador: number, aparelho: string): string {
  return `${ms.toString(36).padStart(LARGURA_MS, '0')}-${contador.toString(36).padStart(LARGURA_CONTADOR, '0')}-${aparelho}`
}

export function lerHLC(hlc: string): { ms: number; contador: number; aparelho: string } {
  const [ms, contador, ...resto] = hlc.split('-')
  return { ms: parseInt(ms, 36), contador: parseInt(contador, 36), aparelho: resto.join('-') }
}

/** Folga para relógio adiantado. Um HLC além disso foi forjado ou veio de um aparelho com a data errada. */
export const FUTURO_MAXIMO_MS = 24 * 60 * 60 * 1000

/** true se o horário do HLC passa de 1 dia à frente de `agora` (ou se não dá para ler o horário). */
export function hlcNoFuturo(hlc: string, agora: number = Date.now()): boolean {
  const { ms } = lerHLC(hlc)
  return !Number.isFinite(ms) || ms > agora + FUTURO_MAXIMO_MS
}

export class RelogioHLC {
  private ms = 0
  private contador = 0
  private readonly aparelho: string
  private readonly agora: () => number

  constructor(aparelho: string, agora: () => number = Date.now) {
    this.aparelho = aparelho
    this.agora = agora
  }

  gerar(): string {
    const fisico = this.agora()
    if (fisico > this.ms) {
      this.ms = fisico
      this.contador = 0
    } else {
      this.contador++
    }
    return formatarHLC(this.ms, this.contador, this.aparelho)
  }

  /** Avança o relógio local ao ver um HLC vindo de outro aparelho. */
  receber(hlc: string): void {
    const r = lerHLC(hlc)
    const fisico = this.agora()
    const novo = Math.max(this.ms, r.ms, fisico)
    if (novo === this.ms && novo === r.ms) this.contador = Math.max(this.contador, r.contador) + 1
    else if (novo === this.ms) this.contador++
    else if (novo === r.ms) this.contador = r.contador + 1
    else this.contador = 0
    this.ms = novo
  }
}
