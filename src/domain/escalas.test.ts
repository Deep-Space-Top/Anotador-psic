// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { compararMetades, composicaoJanela, janelaDeRecordacao, metadeDaJanela, pontuar, resumoEscalas, serieEscala, textoResumoEscalas, type IdEscala } from './escalas'
import { segmentosDeFase, type SegmentoFase } from './ciclo'
import type { DiaISO } from './datas'
import type { AplicacaoEscala, Menstruacao, Nivel } from './tipos'

const n = (...valores: number[]) => valores as Nivel[]

/** Respostas que somam `total`, preenchendo da primeira pergunta para a última com o maior valor possível. */
function respostasComSoma(total: number, itens: number): Nivel[] {
  const out: Nivel[] = []
  let restante = total
  for (let i = 0; i < itens; i++) {
    const v = Math.min(3, restante)
    out.push(v as Nivel)
    restante -= v
  }
  if (restante !== 0) throw new Error(`soma ${total} impossível com ${itens} itens`)
  return out
}

const ap = (escala: IdEscala, data: DiaISO, respostas: Nivel[]): AplicacaoEscala => ({
  tipo: 'escala',
  pacienteId: 'p',
  escala,
  data,
  respostas,
  modo: 'sessao',
})
const phq = (data: DiaISO, total: number) => ap('phq9', data, respostasComSoma(total, 9))
const gad = (data: DiaISO, total: number) => ap('gad7', data, respostasComSoma(total, 7))

const seg = (inicio: DiaISO, fim: DiaISO, fase: SegmentoFase['fase']): SegmentoFase => ({ inicio, fim, fase, previsto: false, estimado: false })
const menst = (inicio: DiaISO): Menstruacao => ({ tipo: 'menstruacao', pacienteId: 'p', inicio, fonte: 'sessao' })

const soma = (c: Record<string, number>) => Object.values(c).reduce((s, v) => s + v, 0)

describe('pontuar', () => {
  it('soma as respostas do PHQ-9', () => {
    const r = pontuar(ap('phq9', '2026-03-01', n(1, 1, 1, 1, 1, 1, 1, 1, 0)))
    expect(r.total).toBe(8)
    expect(r.faixa?.rotulo).toBe('leve')
    expect(r.completa).toBe(true)
  })

  it('PHQ-9 com todas as respostas no máximo dá 27 e faixa grave', () => {
    const r = pontuar(phq('2026-03-01', 27))
    expect(r.total).toBe(27)
    expect(r.faixa?.rotulo).toBe('grave')
  })

  it.each([
    [4, 'mínima'],
    [5, 'leve'],
    [10, 'moderada'],
    [15, 'moderadamente grave'],
    [20, 'grave'],
  ])('PHQ-9 com total %i cai na faixa %s', (total, rotulo) => {
    expect(pontuar(phq('2026-03-01', total)).faixa?.rotulo).toBe(rotulo)
  })

  it.each([
    [14, 'moderada'],
    [15, 'grave'],
  ])('GAD-7 com total %i cai na faixa %s', (total, rotulo) => {
    expect(pontuar(gad('2026-03-01', total)).faixa?.rotulo).toBe(rotulo)
  })

  it('array de respostas mais curto que o número de itens dá total null e incompleta', () => {
    const r = pontuar(ap('phq9', '2026-03-01', n(1, 1, 1)))
    expect(r.total).toBeNull()
    expect(r.faixa).toBeNull()
    expect(r.completa).toBe(false)
  })

  it('valor -1 em uma resposta dá total null e incompleta', () => {
    const r = pontuar(ap('phq9', '2026-03-01', n(1, 1, 1, 1, 1, 1, 1, 1, -1)))
    expect(r.total).toBeNull()
    expect(r.completa).toBe(false)
  })

  it('item 9 do PHQ-9 acima de 0 dá risco e informa o valor', () => {
    const r = pontuar(ap('phq9', '2026-03-01', n(0, 0, 0, 0, 0, 0, 0, 0, 2)))
    expect(r.risco).toBe(true)
    expect(r.valorItemRisco).toBe(2)
  })

  it('item 9 do PHQ-9 zerado não dá risco', () => {
    const r = pontuar(ap('phq9', '2026-03-01', n(3, 3, 3, 3, 3, 3, 3, 3, 0)))
    expect(r.risco).toBe(false)
    expect(r.valorItemRisco).toBe(0)
  })

  it('GAD-7 nunca tem item de risco, mesmo com todas as respostas no máximo', () => {
    const r = pontuar(ap('gad7', '2026-03-01', n(3, 3, 3, 3, 3, 3, 3)))
    expect(r.valorItemRisco).toBeNull()
    expect(r.risco).toBe(false)
    expect(r.total).toBe(21)
  })
})

describe('serieEscala', () => {
  it('ordena por data mesmo com a entrada fora de ordem', () => {
    const s = serieEscala([phq('2026-03-01', 10), phq('2026-01-01', 4), phq('2026-02-01', 7)], 'phq9')
    expect(s.map((p) => p.data)).toEqual(['2026-01-01', '2026-02-01', '2026-03-01'])
  })

  it('a variação é em relação à aplicação completa anterior, pulando a incompleta', () => {
    const s = serieEscala([phq('2026-01-01', 10), ap('phq9', '2026-01-15', n(1, 1, 1)), phq('2026-02-01', 16)], 'phq9')
    expect(s[1]).toMatchObject({ total: null, variacao: null, mudanca: null })
    expect(s[2]).toMatchObject({ total: 16, variacao: 6, mudanca: 'piora' })
  })

  it('no PHQ-9, +6 é piora', () => {
    const s = serieEscala([phq('2026-01-01', 10), phq('2026-02-01', 16)], 'phq9')
    expect(s[1]).toMatchObject({ variacao: 6, mudanca: 'piora' })
  })

  it('no PHQ-9, +5 é estável', () => {
    const s = serieEscala([phq('2026-01-01', 10), phq('2026-02-01', 15)], 'phq9')
    expect(s[1]).toMatchObject({ variacao: 5, mudanca: 'estavel' })
  })

  it('no PHQ-9, -6 é melhora', () => {
    const s = serieEscala([phq('2026-01-01', 10), phq('2026-02-01', 4)], 'phq9')
    expect(s[1]).toMatchObject({ variacao: -6, mudanca: 'melhora' })
  })

  it('no GAD-7 o limiar é 4: +4 é piora', () => {
    const s = serieEscala([gad('2026-01-01', 10), gad('2026-02-01', 14)], 'gad7')
    expect(s[1]).toMatchObject({ variacao: 4, mudanca: 'piora' })
  })

  it('no GAD-7, +3 é estável', () => {
    const s = serieEscala([gad('2026-01-01', 10), gad('2026-02-01', 13)], 'gad7')
    expect(s[1]).toMatchObject({ variacao: 3, mudanca: 'estavel' })
  })

  it('só devolve aplicações da escala pedida', () => {
    const s = serieEscala([phq('2026-01-01', 10), gad('2026-01-02', 5)], 'gad7')
    expect(s).toHaveLength(1)
    expect(s[0].aplicacao.escala).toBe('gad7')
  })
})

describe('composicaoJanela e metadeDaJanela', () => {
  const DATA = '2026-02-14'

  it('janela de recordação são os 14 dias que terminam na aplicação', () => {
    expect(janelaDeRecordacao(DATA)).toEqual({ de: '2026-02-01', ate: '2026-02-14' })
  })

  it('caso A: 14 dias de premenstrual e lútea dão metade lútea', () => {
    const c = composicaoJanela(DATA, [seg('2026-02-01', '2026-02-07', 'premenstrual'), seg('2026-02-08', '2026-02-14', 'lutea')])
    expect(c).toMatchObject({ premenstrual: 7, lutea: 7, folicular: 0, menstrual: 0, ovulatoria: 0, indeterminada: 0 })
    expect(soma(c)).toBe(14)
    expect(metadeDaJanela(c)).toBe('lutea')
  })

  it('caso B: 7 dias pré-menstruais e 7 menstruais dão mista, porque nenhuma metade chega a 8', () => {
    const c = composicaoJanela(DATA, [seg('2026-02-01', '2026-02-07', 'premenstrual'), seg('2026-02-08', '2026-02-14', 'menstrual')])
    expect(c).toMatchObject({ premenstrual: 7, menstrual: 7, lutea: 0, folicular: 0 })
    expect(soma(c)).toBe(14)
    expect(metadeDaJanela(c)).toBe('mista')
  })

  it('caso C: sem segmentos, os 14 dias são indeterminada e a metade também', () => {
    const c = composicaoJanela(DATA, [])
    expect(c.indeterminada).toBe(14)
    expect(soma(c)).toBe(14)
    expect(metadeDaJanela(c)).toBe('indeterminada')
  })

  it('caso D: 10 dias menstruais/foliculares e 4 ovulatórios dão folicular', () => {
    const c = composicaoJanela(DATA, [
      seg('2026-02-01', '2026-02-03', 'menstrual'),
      seg('2026-02-04', '2026-02-10', 'folicular'),
      seg('2026-02-11', '2026-02-14', 'ovulatoria'),
    ])
    expect(c).toMatchObject({ menstrual: 3, folicular: 7, ovulatoria: 4, lutea: 0 })
    expect(soma(c)).toBe(14)
    expect(metadeDaJanela(c)).toBe('folicular')
  })
})

describe('segmentosDeFase com metade da janela', () => {
  const ciclos = [menst('2026-01-01'), menst('2026-01-29'), menst('2026-02-26'), menst('2026-03-26')]

  function metadeEm(data: DiaISO) {
    const j = janelaDeRecordacao(data)
    return composicaoJanela(data, segmentosDeFase(ciclos, j.de, j.ate))
  }

  it('aplicação no dia 3 do ciclo cai na metade lútea, porque as 2 semanas anteriores foram lúteas', () => {
    const c = metadeEm('2026-02-28')
    expect(c).toMatchObject({ lutea: 4, premenstrual: 7, menstrual: 3 })
    expect(soma(c)).toBe(14)
    expect(metadeDaJanela(c)).toBe('lutea')
  })

  it('aplicação no dia 14 do ciclo cai na metade folicular', () => {
    const c = metadeEm('2026-02-11')
    expect(soma(c)).toBe(14)
    expect(metadeDaJanela(c)).toBe('folicular')
  })
})

describe('compararMetades', () => {
  const segs = [seg('2026-01-01', '2026-01-31', 'lutea'), seg('2026-02-01', '2026-02-28', 'folicular')]

  it('com 2 aplicações em cada metade, a diferença é a média lútea menos a folicular', () => {
    const r = compararMetades([phq('2026-01-20', 14), phq('2026-01-25', 16), phq('2026-02-20', 6), phq('2026-02-25', 8)], 'phq9', segs)
    expect(r.lutea).toEqual({ n: 2, media: 15 })
    expect(r.folicular).toEqual({ n: 2, media: 7 })
    expect(r.diferenca).toBe(8)
    expect(r.mista).toBe(0)
    expect(r.indeterminada).toBe(0)
  })

  it('com só 1 aplicação em uma das metades, a diferença é null', () => {
    const r = compararMetades([phq('2026-01-20', 14), phq('2026-02-20', 6), phq('2026-02-25', 8)], 'phq9', segs)
    expect(r.lutea.n).toBe(1)
    expect(r.diferenca).toBeNull()
  })
})

describe('resumoEscalas e textoResumoEscalas', () => {
  const aplicacoes = [
    gad('2026-10-01', 15),
    phq('2026-11-01', 20),
    phq('2026-12-03', 14),
    gad('2026-11-05', 9),
  ]

  it('pega a última aplicação de cada escala, na ordem PHQ-9 depois GAD-7', () => {
    const r = resumoEscalas(aplicacoes)
    expect(r.map((u) => u.escala)).toEqual(['phq9', 'gad7'])
    expect(r[0]).toMatchObject({ data: '2026-12-03', total: 14, faixa: 'moderada', variacao: -6, mudanca: 'melhora' })
    expect(r[1]).toMatchObject({ data: '2026-11-05', total: 9, faixa: 'leve', variacao: -6, mudanca: 'melhora' })
  })

  it('sem nenhuma aplicação devolve lista vazia, e sem uma escala ela some do resumo', () => {
    expect(resumoEscalas([])).toEqual([])
    expect(resumoEscalas([gad('2026-11-05', 9)])).toHaveLength(1)
  })

  it('texto no formato "PHQ-9 em 03/12/2026: 14 de 27 (moderada)"', () => {
    expect(textoResumoEscalas(aplicacoes)).toEqual(['PHQ-9 em 03/12/2026: 14 de 27 (moderada)', 'GAD-7 em 05/11/2026: 9 de 21 (leve)'])
  })

  it('última aplicação incompleta aparece como incompleta no texto', () => {
    expect(textoResumoEscalas([phq('2026-12-03', 14), ap('phq9', '2026-12-05', n(1, 1))])).toEqual(['PHQ-9 em 05/12/2026: incompleta'])
  })
})
