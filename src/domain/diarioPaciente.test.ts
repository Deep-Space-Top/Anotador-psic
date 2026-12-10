import { describe, expect, it } from 'vitest'
import type { Sangramento } from '../convite/tipos'
import { episodiosDoDiario, idMenstruacaoDoDiario, planejarMenstruacoes, preenchidoDepois, unificarDiario } from './diarioPaciente'
import type { Menstruacao, RegistroDiario } from './tipos'

const P = 'p1'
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
    const velha = { id: idMenstruacaoDoDiario(P, '2026-10-05'), dados: { tipo: 'menstruacao', pacienteId: P, inicio: '2026-10-05', fonte: 'diario' } as Menstruacao }
    const regs = [dia('2026-11-01', 'leve'), dia('2026-11-02', 'nenhum'), dia('2026-11-29', 'moderado'), dia('2026-11-30', 'nenhum')]
    const plano = planejarMenstruacoes(P, regs, [manual, velha])
    expect(plano.salvar).toEqual([{ id: idMenstruacaoDoDiario(P, '2026-11-29'), dados: { tipo: 'menstruacao', pacienteId: P, inicio: '2026-11-29', fim: '2026-11-29', fluxo: 'moderado', fonte: 'diario' } }])
    expect(plano.excluir).toEqual([velha.id])
  })

  it('não regrava o que não mudou', () => {
    const regs = [dia('2026-11-29', 'moderado'), dia('2026-11-30', 'nenhum')]
    const id = idMenstruacaoDoDiario(P, '2026-11-29')
    const atual = { id, dados: { tipo: 'menstruacao', pacienteId: P, inicio: '2026-11-29', fim: '2026-11-29', fluxo: 'moderado', fonte: 'diario' } as Menstruacao }
    expect(planejarMenstruacoes(P, regs, [atual])).toEqual({ salvar: [], excluir: [] })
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
})
