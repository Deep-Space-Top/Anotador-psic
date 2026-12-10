// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { interpretarMenstrua, respostasDe } from './cadastro'

describe('interpretarMenstrua', () => {
  it('Sim liga o ciclo e usa a situação escolhida', () => {
    expect(interpretarMenstrua('sim', 'contracepcao-hormonal')).toEqual({
      menstrua: 'sim',
      acompanharCiclo: true,
      situacaoReprodutiva: 'contracepcao-hormonal',
    })
    expect(interpretarMenstrua('sim', 'perimenopausa').situacaoReprodutiva).toBe('perimenopausa')
  })

  it('Sim sem situação válida fica em ciclando', () => {
    expect(interpretarMenstrua('sim', undefined).situacaoReprodutiva).toBe('ciclando')
    expect(interpretarMenstrua('sim', 'gestante').situacaoReprodutiva).toBe('ciclando')
  })

  it('Não desliga o ciclo e usa o motivo; "Outro" vira nao-se-aplica', () => {
    expect(interpretarMenstrua('nao', 'gestante')).toEqual({ menstrua: 'nao', acompanharCiclo: false, situacaoReprodutiva: 'gestante' })
    expect(interpretarMenstrua('nao', 'outro').situacaoReprodutiva).toBe('nao-se-aplica')
    expect(interpretarMenstrua('nao', '').situacaoReprodutiva).toBe('nao-se-aplica')
  })

  it('Não informado e falta de resposta nunca ligam o ciclo', () => {
    expect(interpretarMenstrua('nao-informado', 'gestante')).toEqual({ menstrua: 'nao-informado', acompanharCiclo: false, situacaoReprodutiva: 'nao-se-aplica' })
    expect(interpretarMenstrua(undefined, undefined)).toMatchObject({ menstrua: 'nao-informado', acompanharCiclo: false })
  })
})

describe('respostasDe', () => {
  it('lê o campo novo quando existe', () => {
    expect(respostasDe({ menstrua: 'nao', acompanharCiclo: false, situacaoReprodutiva: 'menopausa' })).toEqual({ menstrua: 'nao', escolha: 'menopausa' })
    expect(respostasDe({ menstrua: 'sim', acompanharCiclo: true, situacaoReprodutiva: 'perimenopausa' })).toEqual({ menstrua: 'sim', escolha: 'perimenopausa' })
  })

  it('cadastro antigo com ciclo ligado vira Sim', () => {
    expect(respostasDe({ acompanharCiclo: true, situacaoReprodutiva: 'ciclando' })).toEqual({ menstrua: 'sim', escolha: 'ciclando' })
  })

  it('cadastro antigo com situação de gestação vira Não com o motivo, sem perder o dado', () => {
    expect(respostasDe({ acompanharCiclo: false, situacaoReprodutiva: 'pos-parto' })).toEqual({ menstrua: 'nao', escolha: 'pos-parto' })
  })

  it('cadastro antigo sem ciclo e sem situação útil fica em Não informado', () => {
    expect(respostasDe({ acompanharCiclo: false, situacaoReprodutiva: 'nao-se-aplica' })).toEqual({ menstrua: 'nao-informado', escolha: '' })
  })

  it('o que o formulário mostra volta ao mesmo modelo ao salvar', () => {
    const antes = { menstrua: 'sim' as const, acompanharCiclo: true, situacaoReprodutiva: 'contracepcao-hormonal' as const }
    const r = respostasDe(antes)
    expect(interpretarMenstrua(r.menstrua, r.escolha)).toEqual(antes)
  })
})
