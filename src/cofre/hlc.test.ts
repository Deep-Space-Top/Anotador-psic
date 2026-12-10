// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { formatarHLC, hlcNoFuturo, lerHLC, RelogioHLC } from './hlc'
import { hlcNoFuturo as hlcNoFuturoRelay } from '../../relay/nucleo.mjs'

describe('RelogioHLC', () => {
  it('gera valores crescentes mesmo com o relógio parado', () => {
    const r = new RelogioHLC('a', () => 1000)
    const v = [r.gerar(), r.gerar(), r.gerar()]
    expect([...v].sort()).toEqual(v)
    expect(new Set(v).size).toBe(3)
  })

  it('passa à frente de um HLC remoto adiantado', () => {
    const local = new RelogioHLC('a', () => 1000)
    const remoto = new RelogioHLC('b', () => 5000).gerar()
    local.receber(remoto)
    expect(local.gerar() > remoto).toBe(true)
  })

  it('compara como texto na mesma ordem que o tempo', () => {
    const r1 = new RelogioHLC('a', () => 9).gerar()
    const r2 = new RelogioHLC('a', () => 10).gerar()
    expect(r1 < r2).toBe(true)
    expect(lerHLC(r2)).toEqual({ ms: 10, contador: 0, aparelho: 'a' })
  })
})

describe('HLC no futuro', () => {
  const agora = Date.UTC(2026, 11, 10)
  const dia = 24 * 3600_000
  it('aceita até 1 dia adiantado e recusa além disso, igual no app e no relay', () => {
    for (const [ms, esperado] of [
      [agora, false],
      [agora + dia - 1, false],
      [agora + dia + 1, true],
      [agora + 30 * dia, true],
    ] as const) {
      const hlc = formatarHLC(ms, 3, 'aparelho')
      expect(hlcNoFuturo(hlc, agora)).toBe(esperado)
      expect(hlcNoFuturoRelay(hlc, agora)).toBe(esperado)
    }
    expect(hlcNoFuturo('???-lixo', agora)).toBe(true)
  })
})
