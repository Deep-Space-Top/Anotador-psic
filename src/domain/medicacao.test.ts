// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { suspensasRecentes } from './alertasMedicacao'
import { ajustarDose, nomeComparavel } from './medicacao'
import type { Medicacao } from './tipos'

const med = (m: Partial<Medicacao>): Medicacao => ({ tipo: 'medicacao', pacienteId: 'p', nome: 'Lamotrigina', dose: '100 mg', ...m })

describe('ajustarDose', () => {
  it('encerra a linha atual na véspera e abre outra na data, com o mesmo remédio, prescritor e observação', () => {
    const r = ajustarDose(med({ inicio: '2026-01-10', prescritor: 'Dra. A', frequencia: 'à noite', observacao: 'tomar com comida' }), {
      dose: '200 mg',
      frequencia: 'à noite',
      data: '2026-03-01',
    })
    if (r.tipo !== 'nova-linha') throw new Error('esperava linha nova')
    expect(r.antiga.fim).toBe('2026-02-28')
    expect(r.antiga.dose).toBe('100 mg')
    expect(r.nova).toMatchObject({ nome: 'Lamotrigina', dose: '200 mg', inicio: '2026-03-01', prescritor: 'Dra. A', frequencia: 'à noite', observacao: 'tomar com comida' })
    expect(r.nova.fim).toBeUndefined()
  })

  it('data igual ou anterior ao início: corrige a própria linha em vez de criar outra', () => {
    const r = ajustarDose(med({ inicio: '2026-03-01', frequencia: '2x ao dia' }), { dose: '50 mg', frequencia: '2x ao dia', data: '2026-03-01' })
    expect(r).toEqual({ tipo: 'mesma-linha', atualizada: expect.objectContaining({ dose: '50 mg', inicio: '2026-03-01', frequencia: '2x ao dia' }) })
  })

  it('frequência apagada no formulário fica vazia na linha nova', () => {
    const r = ajustarDose(med({ inicio: '2026-01-10', frequencia: 'à noite' }), { dose: '200 mg', frequencia: '  ', data: '2026-03-01' })
    if (r.tipo !== 'nova-linha') throw new Error('esperava linha nova')
    expect(r.nova.frequencia).toBeUndefined()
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
