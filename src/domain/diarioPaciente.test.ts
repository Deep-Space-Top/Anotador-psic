// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import type { Sangramento } from '../convite/tipos'
import { analisarSintomasCiclo, APARELHO_SEM_ID, episodiosDoDiario, sanearEntrada, situacaoAparelhos, planejarMenstruacoes, preenchidoDepois, resumoTdpm, unificarDiario } from './diarioPaciente'
import { somarDias } from './datas'
import { analisarPreMenstrual } from './premenstrual'
import type { Menstruacao, RegistroDiario } from './tipos'

const P = 'p1'
/** Nos testes de domínio o id é legível; no app ele vem de Cofre.idDeterministico. */
const idM = (inicio: string) => `mp-${inicio}`
const dia = (data: string, sangramento?: Sangramento, extra: Partial<RegistroDiario> = {}): RegistroDiario => ({
  tipo: 'diario',
  pacienteId: P,
  data,
  fonte: 'paciente',
  sangramento,
  origem: { convite: 'c1', hlc: `000000000${data.slice(-1)}-00000-a`, preenchidoEm: `${data}T20:00:00.000Z` },
  ...extra,
})

describe('menstruações a partir do diário', () => {
  it('junta dias seguidos e fecha quando a paciente marca "não"', () => {
    const e = episodiosDoDiario([dia('2026-12-01', 'intenso'), dia('2026-12-02', 'moderado'), dia('2026-12-03', 'leve'), dia('2026-12-04', 'nenhum')])
    expect(e).toEqual([{ inicio: '2026-12-01', fim: '2026-12-03', fluxo: 'intenso' }])
  })

  it('deixa em aberto enquanto não há anotação depois', () => {
    expect(episodiosDoDiario([dia('2026-12-01', 'leve'), dia('2026-12-02', 'moderado')])).toEqual([{ inicio: '2026-12-01', fluxo: 'moderado' }])
  })

  it('um dia esquecido no meio não separa; escape não inicia', () => {
    const e = episodiosDoDiario([dia('2026-11-28', 'escape'), dia('2026-12-01', 'leve'), dia('2026-12-03', 'leve'), dia('2026-12-04', 'escape'), dia('2026-12-05', 'escape')])
    expect(e).toEqual([{ inicio: '2026-12-01', fim: '2026-12-03', fluxo: 'leve' }])
  })

  it('"não" no meio separa dois episódios', () => {
    const e = episodiosDoDiario([dia('2026-11-01', 'leve'), dia('2026-11-02', 'nenhum'), dia('2026-11-03', 'leve')])
    expect(e.map((x) => x.inicio)).toEqual(['2026-11-01', '2026-11-03'])
  })

  it('não duplica a menstruação registrada na sessão e remove a derivada que sumiu', () => {
    const manual = { id: 'm1', dados: { tipo: 'menstruacao', pacienteId: P, inicio: '2026-11-02', fonte: 'sessao' } as Menstruacao }
    const velha = { id: idM('2026-10-05'), dados: { tipo: 'menstruacao', pacienteId: P, inicio: '2026-10-05', fonte: 'diario', derivadaDoDiario: true } as Menstruacao }
    const regs = [dia('2026-11-01', 'leve'), dia('2026-11-02', 'nenhum'), dia('2026-11-29', 'moderado'), dia('2026-11-30', 'nenhum')]
    const plano = planejarMenstruacoes(P, regs, [manual, velha], idM)
    expect(plano.salvar).toEqual([{ id: idM('2026-11-29'), dados: { tipo: 'menstruacao', pacienteId: P, inicio: '2026-11-29', fim: '2026-11-29', fluxo: 'moderado', fonte: 'diario', derivadaDoDiario: true } }])
    expect(plano.excluir).toEqual([velha.id])
  })

  it('não regrava o que não mudou', () => {
    const regs = [dia('2026-11-29', 'moderado'), dia('2026-11-30', 'nenhum')]
    const id = idM('2026-11-29')
    const atual = { id, dados: { tipo: 'menstruacao', pacienteId: P, inicio: '2026-11-29', fim: '2026-11-29', fluxo: 'moderado', fonte: 'diario', derivadaDoDiario: true } as Menstruacao }
    expect(planejarMenstruacoes(P, regs, [atual], idM)).toEqual({ salvar: [], excluir: [] })
  })
})

describe('união do registro da paciente com o da sessão', () => {
  it('vale o da paciente e o da sessão completa', () => {
    const sessao: RegistroDiario = { tipo: 'diario', pacienteId: P, data: '2026-12-01', fonte: 'retrospectivo', deprimido: 1, adesao: 'total', nota: 'na sessão' }
    const u = unificarDiario([sessao, dia('2026-12-01', undefined, { deprimido: 3 }), dia('2026-12-02', undefined, { ansioso: 2 })])
    expect(u).toHaveLength(2)
    expect(u[0]).toMatchObject({ deprimido: 3, adesao: 'total', fonte: 'paciente' })
    expect(u[1].ansioso).toBe(2)
  })

  it('marca o dia preenchido depois', () => {
    expect(preenchidoDepois(dia('2026-12-01', undefined, { origem: { convite: 'c', hlc: 'h', preenchidoEm: '2026-12-05T10:00:00Z' } }))).toBe(true)
    expect(preenchidoDepois(dia('2026-12-01'))).toBe(false)
  })

  it('usa a data local de quando foi preenchido, não a de UTC', () => {
    const noite = new Date(2026, 11, 10, 22, 40) // 22:40 do dia 10 no fuso do aparelho
    const r = dia('2026-12-09', undefined, { origem: { convite: 'c', hlc: 'h', preenchidoEm: noite.toISOString() } })
    expect(preenchidoDepois(r)).toBe(false)
  })
})

describe('sintomas do ciclo: semana pré × pós-menstrual', () => {
  const inicios = ['2026-01-01', '2026-01-29', '2026-02-26']
  const ms: Menstruacao[] = inicios.map((inicio) => ({ tipo: 'menstruacao', pacienteId: P, inicio, fonte: 'diario' }))
  /** 28 dias por ciclo; na semana antes da menstruação seguinte, oscilação e prejuízo fortes e irritação alta, se `piora`. */
  function ciclo(inicio: string, piora: boolean, comSintomas = true): RegistroDiario[] {
    return Array.from({ length: 28 }, (_, k) => {
      const pre = piora && k >= 21
      return dia(somarDias(inicio, k), undefined, {
        deprimido: 0,
        irritavel: pre ? 3 : 0,
        ansioso: 0,
        elevado: 0,
        sintomas: comSintomas ? { oscilacao: pre ? 3 : 0, cansaco: pre ? 1 : 0, prejuizo: pre ? 2 : 0 } : undefined,
      })
    })
  }

  it('acha os sintomas que pioram em 2 ciclos e resume para TDPM', () => {
    const regs = [...ciclo('2026-01-01', true), ...ciclo('2026-01-29', true), ...ciclo('2026-02-26', false)]
    const s = analisarSintomasCiclo(ms, regs)!
    expect(s.ciclos).toHaveLength(2)
    expect(s.ciclosAvaliaveis).toBe(2)
    expect(s.dimensoesAlteradas).toEqual(['oscilacao', 'prejuizo'])
    // Cansaço leve (1) antes não chega a moderado: não conta.
    expect(s.ciclos[0].dimensoes.cansaco.alterado).toBe(false)
    expect(resumoTdpm(analisarPreMenstrual(ms, regs), s)).toEqual({ itens: ['irritavel', 'oscilacao'], algumAfetivo: true, prejuizo: true })
  })

  it('sem resposta não vira zero: dias sem sintomas marcados não bastam', () => {
    const regs = [...ciclo('2026-01-01', true, false), ...ciclo('2026-01-29', true, false), ...ciclo('2026-02-26', false, false)]
    expect(analisarSintomasCiclo(ms, regs)).toBeNull()
    const soAntes = regs.map((r, k) => (k % 28 >= 21 ? { ...r, sintomas: { oscilacao: 3 as const } } : r))
    const s = analisarSintomasCiclo(ms, soAntes)!
    expect(s.ciclosAvaliaveis).toBe(0)
    expect(s.dimensoesAlteradas).toEqual([])
  })
})

describe('entrada vinda do diário da paciente', () => {
  it('descarta campos fora do formato e recusa dia sem data válida', () => {
    const e = sanearEntrada({ tipo: 'dia', data: '2026-03-01', preenchidoEm: '2026-03-01T22:00:00Z', deprimido: 99, ansioso: 2, horasSono: -5, sangramento: 'muito', nota: { x: 1 } })
    expect(e).toEqual({ tipo: 'dia', data: '2026-03-01', preenchidoEm: '2026-03-01T22:00:00Z', ansioso: 2 })
    expect(sanearEntrada({ tipo: 'dia', data: 'não-é-data', preenchidoEm: '2026-03-01T22:00:00Z' })).toBeNull()
  })

  it('com os módulos do convite, tira o que não foi ligado (humor e nota ficam)', () => {
    const bruta = { tipo: 'dia', data: '2026-03-01', preenchidoEm: '2026-03-01T22:00:00Z', deprimido: 1, nota: 'ok', horasSono: 7, deitar: '23:00', sangramento: 'leve', sintomas: { cansaco: 2 }, adesao: 'total', alcool: false, drogas: true }
    expect(sanearEntrada(bruta, [])).toEqual({ tipo: 'dia', data: '2026-03-01', preenchidoEm: '2026-03-01T22:00:00Z', deprimido: 1, nota: 'ok' })
    expect(sanearEntrada(bruta, ['menstruacao', 'substancias'])).toEqual({
      tipo: 'dia',
      data: '2026-03-01',
      preenchidoEm: '2026-03-01T22:00:00Z',
      deprimido: 1,
      nota: 'ok',
      sangramento: 'leve',
      alcool: false,
      drogas: true,
    })
    expect(sanearEntrada(bruta)?.horasSono).toBe(7)
  })

  it('aviso de aparelhos: mais de um celular ou registro sem identificação', () => {
    expect(situacaoAparelhos(undefined)).toEqual({ celulares: 0, semIdentificacao: false, suspeito: false })
    expect(situacaoAparelhos(['a'])).toEqual({ celulares: 1, semIdentificacao: false, suspeito: false })
    expect(situacaoAparelhos(['a', 'b']).suspeito).toBe(true)
    expect(situacaoAparelhos([APARELHO_SEM_ID])).toEqual({ celulares: 0, semIdentificacao: true, suspeito: true })
  })
})
