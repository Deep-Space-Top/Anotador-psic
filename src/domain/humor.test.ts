import { describe, expect, it } from 'vitest'
import { detectarSinais, mediasPorFase } from './humor'
import { somarDias } from './datas'
import { segmentosDeFase } from './ciclo'
import type { Nivel, RegistroDiario } from './tipos'

const base = (data: string, extra: Partial<RegistroDiario> = {}): RegistroDiario => ({
  tipo: 'diario', pacienteId: 'p1', data, elevado: 0, deprimido: 0, irritavel: 0, ansioso: 0, horasSono: 8, adesao: 'total', fonte: 'paciente', ...extra,
})

function serie(inicio: string, dias: number, extra: (i: number) => Partial<RegistroDiario> = () => ({})): RegistroDiario[] {
  return Array.from({ length: dias }, (_, i) => base(somarDias(inicio, i), extra(i)))
}

describe('detectarSinais', () => {
  it('4 dias de elevação viram padrão hipomaníaco; 7 viram maníaco', () => {
    const regs = [...serie('2026-05-01', 10), ...serie('2026-05-11', 4, () => ({ elevado: 2 as Nivel })), ...serie('2026-05-15', 5)]
    const s = detectarSinais(regs, '2026-05-30')
    expect(s.map((x) => x.tipo)).toContain('hipomania')
    const regs7 = [...serie('2026-05-01', 7, () => ({ elevado: 3 as Nivel }))]
    expect(detectarSinais(regs7, '2026-05-30').map((x) => x.tipo)).toContain('mania')
  })

  it('dia sem registro interrompe a sequência', () => {
    const regs = [...serie('2026-05-01', 2, () => ({ elevado: 2 as Nivel })), ...serie('2026-05-04', 2, () => ({ elevado: 2 as Nivel }))]
    expect(detectarSinais(regs, '2026-05-30')).toHaveLength(0)
  })

  it('14 dias deprimida viram padrão depressivo', () => {
    const regs = serie('2026-05-01', 14, () => ({ deprimido: 2 as Nivel }))
    expect(detectarSinais(regs, '2026-05-30').map((x) => x.tipo)).toEqual(['depressao'])
    expect(detectarSinais(serie('2026-05-01', 13, () => ({ deprimido: 2 as Nivel })), '2026-05-30')).toHaveLength(0)
  })

  it('dias mistos', () => {
    const regs = serie('2026-05-01', 3, () => ({ deprimido: 1 as Nivel, elevado: 1 as Nivel }))
    expect(detectarSinais(regs, '2026-05-30').map((x) => x.tipo)).toEqual(['misto'])
  })

  it('queda de sono em relação à mediana pessoal', () => {
    const regs = [...serie('2026-05-01', 10, () => ({ horasSono: 8 })), base('2026-05-11', { horasSono: 4.5 })]
    const s = detectarSinais(regs, '2026-05-30')
    expect(s).toHaveLength(1)
    expect(s[0]).toMatchObject({ tipo: 'queda-sono', inicio: '2026-05-11', fim: '2026-05-11' })
  })

  it('sem noites de referência suficientes não sinaliza sono', () => {
    const regs = [...serie('2026-05-01', 3, () => ({ horasSono: 8 })), base('2026-05-04', { horasSono: 3 })]
    expect(detectarSinais(regs, '2026-05-30')).toHaveLength(0)
  })

  it('falha de adesão: 3 dias sem medicação em 7', () => {
    const regs = serie('2026-05-01', 7, (i) => ({ adesao: i % 2 === 0 ? 'nenhuma' : 'total' }))
    const s = detectarSinais(regs, '2026-05-30')
    expect(s.map((x) => x.tipo)).toEqual(['falha-adesao'])
  })

  it('4 episódios em 12 meses sinalizam possível ciclagem rápida', () => {
    const regs: RegistroDiario[] = []
    for (const mes of ['01', '03', '05', '07']) regs.push(...serie(`2026-${mes}-01`, 4, () => ({ elevado: 2 as Nivel })))
    const s = detectarSinais(regs, '2026-08-01')
    expect(s.filter((x) => x.tipo === 'hipomania')).toHaveLength(4)
    expect(s.map((x) => x.tipo)).toContain('ciclagem-rapida')
  })

  it('ignora registros depois de hoje', () => {
    const regs = serie('2026-06-01', 7, () => ({ elevado: 3 as Nivel }))
    expect(detectarSinais(regs, '2026-05-30')).toHaveLength(0)
  })
})

describe('mediasPorFase', () => {
  it('compara humor entre fases', () => {
    const ms = [
      { tipo: 'menstruacao' as const, pacienteId: 'p1', inicio: '2026-01-01', fonte: 'sessao' as const },
      { tipo: 'menstruacao' as const, pacienteId: 'p1', inicio: '2026-01-29', fonte: 'sessao' as const },
    ]
    const regs = serie('2026-01-01', 28, (i) => ({ deprimido: (i >= 21 ? 3 : 0) as Nivel }))
    const medias = mediasPorFase(regs, segmentosDeFase(ms, '2026-01-01', '2026-01-28'))
    const pre = medias.find((x) => x.fase === 'premenstrual')!
    const fol = medias.find((x) => x.fase === 'folicular')!
    expect(pre.deprimido).toBe(3)
    expect(fol.deprimido).toBe(0)
    expect(pre.dias).toBe(7)
  })
})
