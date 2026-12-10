// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { suspensasRecentes } from './alertasMedicacao'
import { ajustarDose, nomeComparavel } from './medicacao'
import type { Medicacao } from './tipos'

const med = (m: Partial<Medicacao>): Medicacao => ({ tipo: 'medicacao', pacienteId: 'p', nome: 'Lamotrigina', dose: '100 mg', ...m })

describe('ajustarDose', () => {
  it('encerra a linha atual na véspera e abre outra na data, com o mesmo remédio e prescritor', () => {
    const { antiga, nova } = ajustarDose(med({ inicio: '2026-01-10', prescritor: 'Dra. A', frequencia: 'à noite' }), { dose: '200 mg', data: '2026-03-01' })
    expect(antiga.fim).toBe('2026-02-28')
    expect(antiga.dose).toBe('100 mg')
    expect(nova).toMatchObject({ nome: 'Lamotrigina', dose: '200 mg', inicio: '2026-03-01', prescritor: 'Dra. A', frequencia: 'à noite' })
    expect(nova.fim).toBeUndefined()
  })

  it('data igual ao início da atual: a atual dura um dia em vez de terminar antes de começar', () => {
    const { antiga } = ajustarDose(med({ inicio: '2026-03-01' }), { dose: '50 mg', data: '2026-03-01' })
    expect(antiga.fim).toBe('2026-03-01')
  })
})

describe('suspensasRecentes e ajuste de dose', () => {
  it('a linha encerrada por ajuste de dose não conta como suspensão', () => {
    const lista = [med({ inicio: '2026-01-10', fim: '2026-02-28' }), med({ nome: 'lamotrigina ', dose: '200 mg', inicio: '2026-03-01' })]
    expect(suspensasRecentes(lista, '2026-03-05')).toEqual([])
  })

  it('remédio parado de fato continua aparecendo', () => {
    const lista = [med({ nome: 'Carbamazepina', inicio: '2026-01-10', fim: '2026-02-28' })]
    expect(suspensasRecentes(lista, '2026-03-05')).toHaveLength(1)
  })

  it('compara nomes sem acento e sem caixa', () => {
    expect(nomeComparavel('  Lítio  Carbonato')).toBe('litio carbonato')
  })
})
