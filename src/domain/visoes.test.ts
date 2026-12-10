// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { faseProjetada, historicoCiclos, matrizSonoHumor, medianaCiclos, semanasDoMes } from './visoes'
import type { RegistroDiario } from './tipos'

const reg = (data: string, p: Partial<RegistroDiario>): RegistroDiario => ({ tipo: 'diario', pacienteId: 'p', data, fonte: 'paciente', ...p })

describe('semanasDoMes', () => {
  it('posiciona o dia 1 no dia da semana certo e completa a última semana com vazios', () => {
    // 1 de dezembro de 2026 é terça-feira: duas células vazias antes.
    const dez = semanasDoMes(2026, 12)
    expect(dez).toHaveLength(5)
    expect(dez[0].slice(0, 3)).toEqual([null, null, '2026-12-01'])
    expect(dez[4][4]).toBe('2026-12-31')
    expect(dez[4][5]).toBeNull()
    expect(dez[4][6]).toBeNull()
  })

  it('fevereiro de 2026 começa no domingo e cabe em quatro semanas', () => {
    const fev = semanasDoMes(2026, 2)
    expect(fev).toHaveLength(4)
    expect(fev[0][0]).toBe('2026-02-01')
    expect(fev[3][6]).toBe('2026-02-28')
  })

  it('lista cada dia do mês uma única vez', () => {
    const dias = semanasDoMes(2028, 2).flat().filter((d) => d !== null)
    expect(dias).toHaveLength(29) // 2028 é bissexto
    expect(new Set(dias).size).toBe(29)
  })
})

describe('matrizSonoHumor', () => {
  const registros = [
    reg('2026-01-01', { elevado: 2, horasSono: 4.5 }),
    reg('2026-01-02', { elevado: 2, horasSono: 7.5 }),
    reg('2026-01-03', { horasSono: 7 }), // sem nível de humor: fica de fora
    reg('2026-01-04', { elevado: 0, horasSono: 9 }),
    reg('2026-01-05', { elevado: 1, horasSono: 0 }), // sono zero é não informado
    reg('2025-12-31', { elevado: 3, horasSono: 6 }), // fora do período
  ]

  it('cruza nível de humor com faixa de sono e ignora registros incompletos ou fora do período', () => {
    const m = matrizSonoHumor(registros, 'elevado', '2026-01-01', '2026-01-31')
    expect(m.total).toBe(3)
    expect(m.contagem[2][0]).toBe(1)
    expect(m.contagem[2][3]).toBe(1)
    expect(m.contagem[0][5]).toBe(1)
    expect(m.maximo).toBe(1)
  })
})

describe('historicoCiclos', () => {
  const menstruacoes = [{ inicio: '2026-01-01' }, { inicio: '2026-01-29' }, { inicio: '2026-02-26' }, { inicio: '2026-03-26' }, { inicio: '2026-04-01' }]

  it('calcula a duração entre inícios consecutivos e marca o que sai da faixa esperada', () => {
    const ciclos = historicoCiclos(menstruacoes)
    expect(ciclos).toHaveLength(4)
    expect(ciclos[0]).toEqual({ inicio: '2026-01-01', duracao: 28, dentroDaFaixa: true })
    expect(ciclos.at(-1)).toEqual({ inicio: '2026-03-26', duracao: 6, dentroDaFaixa: false })
  })

  it('devolve só os mais recentes quando há limite', () => {
    const ciclos = historicoCiclos(menstruacoes, 2)
    expect(ciclos.map((c) => c.inicio)).toEqual(['2026-02-26', '2026-03-26'])
  })

  it('sem duas menstruações não há ciclo fechado', () => {
    expect(historicoCiclos([{ inicio: '2026-01-01' }])).toEqual([])
  })
})

describe('medianaCiclos', () => {
  it('é null quando nenhum ciclo cai na faixa válida, em vez de inventar um padrão', () => {
    expect(medianaCiclos([{ inicio: '2026-01-01' }, { inicio: '2026-04-01' }])).toBeNull() // 90 dias
  })

  it('usa a mediana dos ciclos válidos quando há', () => {
    expect(medianaCiclos([{ inicio: '2026-01-01' }, { inicio: '2026-01-29' }, { inicio: '2026-02-26' }])).toBe(28)
  })
})

describe('faseProjetada', () => {
  // Dois ciclos de 29 dias; o último começou em 28/11/2026, então a próxima menstruação cai em 27/12.
  const menstruacoes = [{ inicio: '2026-10-01' }, { inicio: '2026-10-30' }, { inicio: '2026-11-28' }].map((m) => ({
    ...m,
    tipo: 'menstruacao' as const,
    pacienteId: 'p',
    fonte: 'sessao' as const,
  }))
  const hoje = '2026-12-10'

  it('não projeta dias até hoje, que vêm dos segmentos reais', () => {
    expect(faseProjetada(menstruacoes, '2026-12-10', hoje)).toBeNull()
  })

  it('marca a próxima menstruação como menstrual prevista, sem a regra de atraso', () => {
    expect(faseProjetada(menstruacoes, '2026-12-27', hoje)).toEqual({ fase: 'menstrual', previsto: true })
    expect(faseProjetada(menstruacoes, '2026-12-31', hoje)).toEqual({ fase: 'menstrual', previsto: true })
  })

  it('com a menstruação atrasada, o futuro fica indeterminado em vez de inventar um ciclo', () => {
    const atrasada = [{ inicio: '2026-10-01' }, { inicio: '2026-10-30' }, { inicio: '2026-11-01' }].map((m) => ({
      ...m,
      tipo: 'menstruacao' as const,
      pacienteId: 'p',
      fonte: 'sessao' as const,
    }))
    // Último início em 01/11 com ciclo de 29 dias: a previsão era 30/11, já passada em 10/12.
    expect(faseProjetada(atrasada, '2026-12-11', hoje)).toEqual({ fase: 'indeterminada', previsto: true })
  })

  it('no próprio dia previsto ainda não há atraso: o dia seguinte já é a fase do novo ciclo', () => {
    // Último início em 28/11 com 29 dias: a previsão é 27/12, que é hoje.
    expect(faseProjetada(menstruacoes, '2026-12-28', '2026-12-27')).toEqual({ fase: 'menstrual', previsto: true })
  })

  it('segue a sequência normal depois da menstruação prevista', () => {
    expect(faseProjetada(menstruacoes, '2027-01-01', hoje)).toEqual({ fase: 'folicular', previsto: true })
  })
})
