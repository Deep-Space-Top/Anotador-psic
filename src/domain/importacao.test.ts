// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { analisarTexto, blocosParaRegistros, juntarBlocos, lerDataNoInicio, lerMedicacao, lerRisco, nomeSugerido, problemaDoBloco, separarItens, separarParagrafos } from './importacao'
import type { Paciente } from './tipos'

const ctx = { ano: 2026, hoje: '2026-06-15' }
const resumir = (texto: string) => analisarTexto(texto, ctx).map((b) => ({ destino: b.destino, data: b.data, texto: b.texto, ...(b.intervencoes ? { intervencoes: b.intervencoes } : {}), ...(b.plano ? { plano: b.plano } : {}), ...(b.risco ? { risco: b.risco } : {}) }))

describe('lerDataNoInicio', () => {
  it('lê os formatos comuns', () => {
    expect(lerDataNoInicio('12/03/2025 - texto', ctx)).toEqual({ dia: '2025-03-12', resto: 'texto' })
    expect(lerDataNoInicio('12/03/25', ctx)?.dia).toBe('2025-03-12')
    expect(lerDataNoInicio('2025-03-12', ctx)?.dia).toBe('2025-03-12')
    expect(lerDataNoInicio('12.03.2025', ctx)?.dia).toBe('2025-03-12')
    expect(lerDataNoInicio('12 de março de 2025: oi', ctx)).toEqual({ dia: '2025-03-12', resto: 'oi' })
    expect(lerDataNoInicio('3 mar 2024', ctx)?.dia).toBe('2024-03-03')
  })
  it('sem ano usa o do contexto, mas nunca no futuro', () => {
    expect(lerDataNoInicio('12/03', ctx)?.dia).toBe('2026-03-12')
    expect(lerDataNoInicio('12/09', ctx)?.dia).toBe('2025-09-12')
  })
  it('não confunde dose e frequência com data', () => {
    expect(lerDataNoInicio('1.5 mg', ctx)).toBeUndefined()
    expect(lerDataNoInicio('3-4 vezes', ctx)).toBeUndefined()
    expect(lerDataNoInicio('31/02/2025', ctx)).toBeUndefined()
    expect(lerDataNoInicio('10 meses', ctx)).toBeUndefined()
  })
})

describe('analisarTexto com marcadores', () => {
  it('reconhece #tags, rótulos com dois-pontos e títulos', () => {
    const texto = [
      '## Queixa principal',
      'Ansiedade intensa há 6 meses.',
      'Piora antes da menstruação.',
      '',
      'Medicação: sertralina 50 mg pela manhã; clonazepam 0,5 mg à noite',
      'Alergias:',
      '- dipirona (urticária)',
      '',
      '#sessao 10/03/2026',
      'Chegou falando do trabalho.',
      'Intervenções: respiração diafragmática',
      'Plano: registro diário de humor',
      'Risco: baixo',
      '',
      '[Sessão 17/03]',
      'Relata melhora do sono.',
      'Obs.: pediu para mudar o horário',
      'DUM: 02/03/2026',
    ].join('\n')
    expect(resumir(texto)).toEqual([
      { destino: 'demanda', data: undefined, texto: 'Ansiedade intensa há 6 meses.\nPiora antes da menstruação.' },
      { destino: 'medicacao', data: undefined, texto: 'sertralina 50 mg pela manhã' },
      { destino: 'medicacao', data: undefined, texto: 'clonazepam 0,5 mg à noite' },
      { destino: 'alergia', data: undefined, texto: 'dipirona (urticária)' },
      { destino: 'sessao', data: '2026-03-10', texto: 'Chegou falando do trabalho.', intervencoes: 'respiração diafragmática', plano: 'registro diário de humor', risco: 'baixo' },
      { destino: 'sessao', data: '2026-03-17', texto: 'Relata melhora do sono.' },
      { destino: 'observacao', data: undefined, texto: 'pediu para mudar o horário' },
      { destino: 'menstruacao', data: '2026-03-02', texto: '' },
    ])
  })

  it('"Data:" e "Evolução:" montam a sessão; "Data:" de novo abre outra', () => {
    const texto = 'Data: 05/01/2026\nEvolução: primeira sessão.\nContinua aqui.\n\nData: 12/01/2026\nEvolução: segunda.'
    expect(resumir(texto)).toEqual([
      { destino: 'sessao', data: '2026-01-05', texto: 'primeira sessão.\nContinua aqui.' },
      { destino: 'sessao', data: '2026-01-12', texto: 'segunda.' },
    ])
  })

  it('rótulo comum com dois-pontos no meio do relato não vira marcador', () => {
    const r = resumir('12/03/2026\nEla disse: "não aguento mais".\nPaciente: relata cansaço.')
    expect(r).toEqual([{ destino: 'sessao', data: '2026-03-12', texto: 'Ela disse: "não aguento mais".\nPaciente: relata cansaço.' }])
  })

  it('nome e idade ficam como "não importar" e não engolem as linhas seguintes', () => {
    const r = resumir('Nome: Maria\nRelata insônia.')
    expect(r.map((b) => b.destino)).toEqual(['ignorar', 'sessao'])
    expect(r[1]).toMatchObject({ texto: 'Relata insônia.', data: undefined })
  })
})

describe('analisarTexto sem marcadores', () => {
  it('separa sessões pelas datas no começo da linha', () => {
    const texto = '03/02 - Primeira sessão, demanda de ansiedade.\nToma 1/2 comprimido à noite.\n\n10/02\nFalou da mãe.\n\n17 de fevereiro: faltou sem avisar.'
    expect(resumir(texto)).toEqual([
      { destino: 'sessao', data: '2026-02-03', texto: 'Primeira sessão, demanda de ansiedade.\nToma 1/2 comprimido à noite.' },
      { destino: 'sessao', data: '2026-02-10', texto: 'Falou da mãe.' },
      { destino: 'sessao', data: '2026-02-17', texto: 'faltou sem avisar.' },
    ])
  })

  it('o ano de uma data completa vale para as seguintes sem ano', () => {
    const r = resumir('20/12/2024 Sessão de fim de ano.\n\n07/01 Voltou das férias.')
    expect(r.map((b) => b.data)).toEqual(['2024-12-20', '2025-01-07'])
  })

  it('texto sem data vira uma sessão sem data, que a revisão completa', () => {
    const [b] = analisarTexto('Paciente chegou ansiosa.\nConversamos sobre o sono.', ctx)
    expect(b).toMatchObject({ destino: 'sessao', data: undefined, como: 'nenhum' })
    expect(problemaDoBloco(b)).toBe('Falta a data.')
  })
})

describe('itens e medicações', () => {
  it('separa lista sem quebrar dose com vírgula decimal nem frequência', () => {
    expect(separarItens('sertralina 50 mg, pela manhã, clonazepam 0,5 mg; lítio 300 mg')).toEqual(['sertralina 50 mg, pela manhã', 'clonazepam 0,5 mg', 'lítio 300 mg'])
    expect(separarItens('dipirona, AAS')).toEqual(['dipirona', 'AAS'])
  })
  it('lê nome, dose e frequência', () => {
    expect(lerMedicacao('Carbonato de lítio 900 mg à noite')).toEqual({ nome: 'Carbonato de lítio', dose: '900 mg', frequencia: 'à noite' })
    expect(lerMedicacao('- Quetiapina 25mg')).toEqual({ nome: 'Quetiapina', dose: '25mg', frequencia: undefined })
    expect(lerMedicacao('fluoxetina')).toEqual({ nome: 'fluoxetina', dose: '' })
  })
  it('lê o nível de risco', () => {
    expect(lerRisco('baixo')).toBe('baixo')
    expect(lerRisco('Nega ideação')).toBe('ausente')
    expect(lerRisco('ALTO, acionar rede')).toBe('alto')
    expect(lerRisco('não avaliado')).toBe('nao-avaliado')
  })
  it('sugere o nome escrito no texto e ignora títulos e dados de cadastro', () => {
    const blocos = analisarTexto('Prontuário psicológico\nNome completo: Joana Silva\nCPF: 000\n\n02/03/2026 Primeira sessão.', ctx)
    expect(nomeSugerido(blocos)).toBe('Joana Silva')
    expect(blocos.filter((b) => b.destino !== 'ignorar').map((b) => [b.destino, b.data])).toEqual([['sessao', '2026-03-02']])
    expect(nomeSugerido(analisarTexto('02/03/2026 Sessão.', ctx))).toBeNull()
  })
})

describe('revisão e conversão', () => {
  const paciente: Paciente = { tipo: 'paciente', nome: 'X', acompanharCiclo: true, situacaoReprodutiva: 'ciclando', status: 'ativa', demanda: 'Antiga.' }

  it('separar e juntar blocos', () => {
    const [b] = analisarTexto('12/03/2026\nParágrafo um.\n\nParágrafo dois.', ctx)
    const partes = separarParagrafos(b)
    expect(partes.map((p) => p.texto)).toEqual(['Parágrafo um.', 'Parágrafo dois.'])
    expect(partes[1].data).toBe('2026-03-12')
    expect(juntarBlocos(partes[0], partes[1]).texto).toBe('Parágrafo um.\n\nParágrafo dois.')
  })

  it('converte em registros, acrescenta à demanda e marca a origem', () => {
    const blocos = analisarTexto('Queixa: insônia.\nMedicação: zolpidem 10 mg\n\nAlergia: dipirona - urticária\n\n#sessao 01/03/2026\nTexto.\n\nDUM 20/02/2026\nRestrito: impressão pessoal', ctx)
    const r = blocosParaRegistros(blocos, 'p1', paciente, 'caderno.jpg', '2026-06-15')
    expect(r.paciente?.demanda).toBe('Antiga.\n\ninsônia.')
    expect(r.registros).toEqual([
      { tipo: 'medicacao', pacienteId: 'p1', nome: 'zolpidem', dose: '10 mg', frequencia: undefined, inicio: undefined, observacao: 'Importado de caderno.jpg' },
      { tipo: 'alergia', pacienteId: 'p1', substancia: 'dipirona', reacao: 'urticária' },
      { tipo: 'sessao', pacienteId: 'p1', data: '2026-03-01', modalidade: 'presencial', resumo: 'Texto.', intervencoes: undefined, plano: undefined, risco: 'nao-avaliado', importadoDe: 'caderno.jpg' },
      { tipo: 'menstruacao', pacienteId: 'p1', inicio: '2026-02-20', fonte: 'importado' },
      { tipo: 'restrito', pacienteId: 'p1', data: '2026-06-15', texto: 'impressão pessoal' },
    ])
  })
})
