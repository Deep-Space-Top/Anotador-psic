// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { estadoAtual, estatisticaCiclo, faseNoDia, segmentosDeFase, faseNaData } from './ciclo'
import { somarDias } from './datas'
import type { Menstruacao } from './tipos'

const m = (inicio: string, fim?: string): Menstruacao => ({ tipo: 'menstruacao', pacienteId: 'p1', inicio, fim, fonte: 'sessao' })

/** Gera inícios com as durações dadas a partir de uma data. */
function ciclos(primeiro: string, duracoes: number[]): Menstruacao[] {
  const out = [m(primeiro)]
  let atual = primeiro
  for (const d of duracoes) {
    atual = somarDias(atual, d)
    out.push(m(atual))
  }
  return out
}

describe('faseNoDia', () => {
  it('divide um ciclo de 28 dias como no documento de projeto', () => {
    const fases = Array.from({ length: 28 }, (_, i) => faseNoDia(i + 1, 28))
    expect(fases.slice(0, 5).every((f) => f === 'menstrual')).toBe(true)
    expect(fases.slice(5, 12).every((f) => f === 'folicular')).toBe(true)
    expect(fases.slice(12, 16).every((f) => f === 'ovulatoria')).toBe(true)
    expect(fases.slice(16, 21).every((f) => f === 'lutea')).toBe(true)
    expect(fases.slice(21, 28).every((f) => f === 'premenstrual')).toBe(true)
  })

  it('mantém pré-menstrual por até 7 dias de atraso e depois fica indeterminada', () => {
    expect(faseNoDia(30, 28)).toBe('premenstrual')
    expect(faseNoDia(35, 28)).toBe('premenstrual')
    expect(faseNoDia(36, 28)).toBe('indeterminada')
  })

  it('respeita a duração registrada da menstruação', () => {
    expect(faseNoDia(7, 30, 7)).toBe('menstrual')
    expect(faseNoDia(8, 30, 7)).toBe('folicular')
  })

  it('em ciclo curto a ovulação vem mais cedo', () => {
    // 22 dias: ovulação estimada no dia 9
    expect(faseNoDia(8, 22)).toBe('ovulatoria')
    expect(faseNoDia(16, 22)).toBe('premenstrual')
  })
})

describe('estatisticaCiclo', () => {
  it('usa a mediana e ignora ciclos implausíveis', () => {
    const e = estatisticaCiclo(ciclos('2026-01-01', [28, 30, 90, 29, 27]))
    // válidos: 28, 30, 29, 27 (o de 90 dias fica de fora); mediana 28,5 arredonda para 29
    expect(e.duracaoTipica).toBe(29)
    expect(e.ciclosValidos).toBe(4)
    expect(e.duracoes).toContain(90)
  })

  it('arredonda a mediana e dá confiança alta com ciclos regulares', () => {
    const e = estatisticaCiclo(ciclos('2026-01-01', [28, 29, 28, 30]))
    expect(e.duracaoTipica).toBe(29)
    expect(e.ciclosValidos).toBe(4)
    expect(e.confianca).toBe('alta')
  })

  it('sem histórico usa 28 dias com confiança baixa', () => {
    const e = estatisticaCiclo([m('2026-03-01')])
    expect(e.duracaoTipica).toBe(28)
    expect(e.confianca).toBe('baixa')
  })

  it('ciclos muito irregulares baixam a confiança', () => {
    const e = estatisticaCiclo(ciclos('2026-01-01', [22, 40, 25, 45]))
    expect(e.confianca).toBe('baixa')
  })
})

describe('estadoAtual', () => {
  const historico = ciclos('2026-01-05', [28, 28, 28])
  // último início: 2026-03-30

  it('calcula dia, fase e previsão', () => {
    const e = estadoAtual(historico, '2026-04-22')
    expect(e.tipo).toBe('ativo')
    if (e.tipo !== 'ativo') return
    expect(e.dia).toBe(24)
    expect(e.fase).toBe('premenstrual')
    expect(e.proximaPrevista).toBe('2026-04-27')
    expect(e.ovulacaoEstimada).toBe('2026-04-13')
    expect(e.confianca).toBe('alta')
    expect(e.atraso).toBe(0)
  })

  it('marca atraso e baixa a confiança', () => {
    const e = estadoAtual(historico, '2026-05-01')
    if (e.tipo !== 'ativo') throw new Error('esperava ativo')
    expect(e.atraso).toBe(4)
    expect(e.confianca).toBe('baixa')
  })

  it('não nomeia fases naturais com contracepção hormonal', () => {
    const e = estadoAtual(historico, '2026-04-15', 'contracepcao-hormonal')
    if (e.tipo !== 'ativo') throw new Error('esperava ativo')
    expect(e.fase).toBe('indeterminada')
    expect(e.hormonal).toBe(true)
  })

  it('gestação e menopausa não têm ciclo', () => {
    expect(estadoAtual(historico, '2026-04-15', 'gestante').tipo).toBe('nao-se-aplica')
    expect(estadoAtual(historico, '2026-04-15', 'menopausa').tipo).toBe('nao-se-aplica')
  })

  it('sem registros', () => {
    expect(estadoAtual([], '2026-04-15').tipo).toBe('sem-dados')
  })

  it('ignora menstruações registradas no futuro', () => {
    const e = estadoAtual([...historico, m('2026-06-01')], '2026-04-22')
    if (e.tipo !== 'ativo') throw new Error('esperava ativo')
    expect(e.inicio).toBe('2026-03-30')
  })
})

describe('segmentosDeFase', () => {
  it('usa a duração real nos ciclos fechados', () => {
    // ciclo de 32 dias: ovulação estimada no dia 19 (32 + 1 - 14)
    const ms = [m('2026-01-01'), m('2026-02-02')]
    expect(faseNaData(ms, '2026-01-19')).toBe('ovulatoria')
    expect(faseNaData(ms, '2026-01-26')).toBe('premenstrual')
    expect(faseNaData(ms, '2026-02-02')).toBe('menstrual')
  })

  it('no ciclo aberto, dia até hoje é estimado e dia depois de hoje é previsto', () => {
    const ms = ciclos('2026-01-01', [28, 28])
    const seg = segmentosDeFase(ms, '2026-02-20', '2026-03-10', '2026-03-01')
    const emDia = (d: string) => seg.find((s) => s.inicio <= d && d <= s.fim)!
    expect(emDia('2026-02-20')).toMatchObject({ previsto: false, estimado: false })
    expect(emDia('2026-02-27')).toMatchObject({ previsto: false, estimado: true })
    expect(emDia('2026-03-01')).toMatchObject({ previsto: false, estimado: true })
    expect(emDia('2026-03-02')).toMatchObject({ previsto: true, estimado: false })
  })

  it('sem hoje, o fim do intervalo vale como hoje: nada é previsto', () => {
    const seg = segmentosDeFase(ciclos('2026-01-01', [28, 28]), '2026-02-20', '2026-03-10')
    expect(seg.some((s) => s.previsto)).toBe(false)
    expect(seg.some((s) => s.estimado)).toBe(true)
  })

  it('ciclo implausível (registro faltando) vira indeterminado depois da menstruação', () => {
    const ms = [m('2026-01-01'), m('2026-04-01')]
    expect(faseNaData(ms, '2026-01-03')).toBe('menstrual')
    expect(faseNaData(ms, '2026-02-15')).toBe('indeterminada')
  })

  it('agrupa dias contíguos da mesma fase', () => {
    const seg = segmentosDeFase(ciclos('2026-01-01', [28]), '2026-01-01', '2026-01-28')
    expect(seg.map((s) => s.fase)).toEqual(['menstrual', 'folicular', 'ovulatoria', 'lutea', 'premenstrual'])
  })
})
