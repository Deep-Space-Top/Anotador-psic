// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { analisarPreMenstrual } from './premenstrual'
import { somarDias } from './datas'
import type { Menstruacao, Nivel, RegistroDiario } from './tipos'

const m = (inicio: string): Menstruacao => ({ tipo: 'menstruacao', pacienteId: 'p1', inicio, fonte: 'diario' })
const r = (data: string, deprimido: Nivel, irritavel: Nivel = 0): RegistroDiario => ({ tipo: 'diario', pacienteId: 'p1', data, deprimido, irritavel, ansioso: 0, elevado: 0, fonte: 'paciente' })

/** Registros diários de um período, com humor deprimido alto na semana pré-menstrual se `piora`. */
function cicloComRegistros(inicio: string, duracao: number, piora: boolean): RegistroDiario[] {
  const out: RegistroDiario[] = []
  for (let dia = 1; dia <= duracao; dia++) {
    const data = somarDias(inicio, dia - 1)
    const preMenstrual = dia > duracao - 7
    out.push(r(data, piora && preMenstrual ? 3 : 0, piora && preMenstrual ? 2 : 0))
  }
  return out
}

describe('analisarPreMenstrual', () => {
  const inicios = ['2026-01-01', '2026-01-29', '2026-02-26', '2026-03-26']
  const ms = inicios.map(m)

  it('encontra padrão consistente quando a semana pré-menstrual piora em 2 ciclos', () => {
    const registros = [
      ...cicloComRegistros('2026-01-01', 28, true),
      ...cicloComRegistros('2026-01-29', 28, true),
      ...cicloComRegistros('2026-02-26', 28, false),
      ...cicloComRegistros('2026-03-26', 14, false),
    ]
    const a = analisarPreMenstrual(ms, registros)
    expect(a.ciclos).toHaveLength(3)
    expect(a.ciclosAlterados).toBe(2)
    expect(a.padraoConsistente).toBe(true)
    expect(a.dimensoesAlteradas).toEqual(['deprimido', 'irritavel'])
    expect(a.ciclos[0].dimensoes.deprimido.mudanca).toBe(1)
  })

  it('não sinaliza quando a semana pós-menstrual também está ruim', () => {
    const registros = [...cicloComRegistros('2026-01-01', 28, true), ...cicloComRegistros('2026-01-29', 28, true)].map((x) => ({ ...x, deprimido: 3 as Nivel, irritavel: 2 as Nivel }))
    const a = analisarPreMenstrual(ms.slice(0, 3), registros)
    expect(a.ciclosAlterados).toBe(0)
  })

  it('exige pelo menos 3 registros em cada semana', () => {
    const poucos = [r('2026-01-25', 3), r('2026-01-26', 3), r('2026-02-02', 0), r('2026-02-03', 0), r('2026-02-04', 0)]
    const a = analisarPreMenstrual(ms.slice(0, 2), poucos)
    expect(a.ciclos[0].avaliavel).toBe(false)
    expect(a.ciclosAvaliaveis).toBe(0)
  })

  it('um ciclo alterado só não forma padrão', () => {
    const registros = [...cicloComRegistros('2026-01-01', 28, true), ...cicloComRegistros('2026-01-29', 28, false), ...cicloComRegistros('2026-02-26', 14, false)]
    const a = analisarPreMenstrual(ms.slice(0, 3), registros)
    expect(a.ciclosAlterados).toBe(1)
    expect(a.padraoConsistente).toBe(false)
  })
})
