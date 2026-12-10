// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import {
  CONTRATO_PADRAO,
  NOTA_FINAL_RELATORIO,
  camposContratoIniciais,
  camposDeclaracaoIniciais,
  carimbo,
  dataPorExtenso,
  documentoEmTextoSimples,
  faltasNoPerfil,
  faltasNoRelatorio,
  fraseEscalasProcedimento,
  gerarDeTextos,
  gerarDeclaracao,
  gerarRelatorio,
  localEData,
  nomeArquivoDocumento,
  nomeNoDocumento,
  resumoProcedimento,
  secoesContrato,
  secoesTermo,
  termosClinicosNaDeclaracao,
  textoDeclaracao,
  type CamposContrato,
  type CamposDeclaracao,
  type CamposRelatorio,
  type ContextoDoc,
  type Documento,
  type SecaoDoc,
} from './documentos'
import type { AplicacaoEscala, Paciente } from './tipos'

const paciente: Paciente = {
  tipo: 'paciente',
  nome: 'Ana Souza',
  acompanharCiclo: false,
  situacaoReprodutiva: 'ciclando',
  status: 'ativa',
}

const profissional = { nome: 'Marina Lopes', titulo: 'Psicóloga', crp: '06/123456', cidade: 'São Paulo – SP' }

const ctx: ContextoDoc = { paciente, profissional, data: '2026-12-10' }

const declaracao = (extra: Partial<CamposDeclaracao> = {}): CamposDeclaracao => ({
  finalidade: 'apresentação ao empregador',
  tipo: 'comparecimento',
  dia: '2026-12-03',
  horaInicio: '14:00',
  horaFim: '14:50',
  modalidade: 'presencial',
  endereco: 'Rua das Flores, 100',
  ...extra,
})

const relatorio = (extra: Partial<CamposRelatorio> = {}): CamposRelatorio => ({
  solicitante: 'Dra. Joana Lima',
  finalidade: 'Processo seletivo',
  demanda: 'Queixas de cansaço e dificuldade de concentração.',
  procedimento: 'Foram realizadas entrevistas.',
  analise: 'Análise das informações colhidas.',
  conclusao: 'Conclusão do acompanhamento.',
  notaFinal: false,
  ...extra,
})

const contrato = (extra: Partial<CamposContrato> = {}): CamposContrato => ({
  ...CONTRATO_PADRAO,
  valor: '150,00',
  localOuPlataforma: '',
  ...extra,
})

const numerosDosTitulos = (secoes: { titulo: string }[]) => secoes.map((s) => Number(s.titulo.split('.')[0]))

const aplicacao = (escala: AplicacaoEscala['escala'], respostas: AplicacaoEscala['respostas'], data = '2026-12-01'): AplicacaoEscala => ({
  tipo: 'escala',
  pacienteId: 'p',
  escala,
  data,
  respostas,
  modo: 'sessao',
})

describe('dataPorExtenso e localEData', () => {
  it('dia 1 vira "1º"', () => {
    expect(dataPorExtenso('2026-12-01')).toBe('1º de dezembro de 2026')
  })

  it('outros dias saem sem zero à esquerda', () => {
    expect(dataPorExtenso('2026-03-15')).toBe('15 de março de 2026')
  })

  it('local com cidade', () => {
    expect(localEData('São Paulo – SP', '2026-12-03')).toBe('São Paulo – SP, 3 de dezembro de 2026')
  })

  it('local sem cidade fica só com a data', () => {
    expect(localEData(undefined, '2026-12-03')).toBe('3 de dezembro de 2026')
    expect(localEData('   ', '2026-12-03')).toBe('3 de dezembro de 2026')
  })
})

describe('nomeNoDocumento', () => {
  it('usa o nome social quando existe', () => {
    expect(nomeNoDocumento({ ...paciente, nomeSocial: 'Ana' })).toBe('Ana')
  })

  it('usa o nome civil sem nome social', () => {
    expect(nomeNoDocumento(paciente)).toBe('Ana Souza')
  })
})

describe('carimbo e faltasNoPerfil', () => {
  it('nome, título e CRP', () => {
    expect(carimbo(profissional)).toEqual(['Marina Lopes', 'Psicóloga · CRP 06/123456'])
  })

  it('só com nome', () => {
    expect(carimbo({ nome: 'Marina Lopes' })).toEqual(['Marina Lopes'])
  })

  it('perfil ausente lista nome, CRP e cidade', () => {
    expect(faltasNoPerfil(undefined)).toEqual(['seu nome', 'o CRP', 'a cidade'])
  })

  it('perfil completo não tem faltas', () => {
    expect(faltasNoPerfil(profissional)).toEqual([])
  })
})

describe('textoDeclaracao', () => {
  it('comparecimento com dia, horário e endereço', () => {
    const t = textoDeclaracao(ctx, declaracao())
    expect(t).toContain('para fins de apresentação ao empregador')
    expect(t).toContain('03/12/2026')
    expect(t).toContain('das 14h às 14h50')
    expect(t).toContain('Rua das Flores, 100')
    expect(t).toContain('Ana Souza')
  })

  it('modalidade online diz que foi por videochamada', () => {
    expect(textoDeclaracao(ctx, declaracao({ modalidade: 'online' }))).toContain('por videochamada')
  })

  it('acompanhamento em andamento', () => {
    const t = textoDeclaracao(
      ctx,
      declaracao({ tipo: 'acompanhamento', dia: undefined, horaInicio: undefined, horaFim: undefined, desde: '2026-01-05', frequencia: 'semanais', endereco: 'Rua X, 1' }),
    )
    expect(t).toContain('está em acompanhamento')
    expect(t).toContain('em andamento')
    expect(t).not.toContain('encerrado em')
  })

  it('acompanhamento encerrado', () => {
    const t = textoDeclaracao(
      ctx,
      declaracao({ tipo: 'acompanhamento', dia: undefined, horaInicio: undefined, horaFim: undefined, desde: '2026-01-05', ate: '2026-06-30', frequencia: 'quinzenais', endereco: 'Rua X, 1' }),
    )
    expect(t).toContain('esteve em acompanhamento')
    expect(t).toContain('encerrado em 30/06/2026')
  })

  it('cita o acompanhante', () => {
    expect(textoDeclaracao(ctx, declaracao({ acompanhante: 'Maria Souza' }))).toContain('Maria Souza esteve presente como acompanhante.')
  })
})

describe('gerarDeclaracao', () => {
  it('validade vira o último parágrafo', () => {
    const d = gerarDeclaracao(ctx, declaracao({ validade: '30 dias' }))
    const blocos = d.secoes[0].blocos
    expect(blocos.at(-1)).toEqual({ tipo: 'paragrafo', texto: 'Prazo de validade do conteúdo deste documento: 30 dias.' })
  })

  it('texto passado como terceiro argumento substitui o gerado', () => {
    const d = gerarDeclaracao(ctx, declaracao(), 'Texto revisado pela profissional.')
    expect(d.secoes[0].blocos).toEqual([{ tipo: 'paragrafo', texto: 'Texto revisado pela profissional.' }])
  })
})

describe('resumoProcedimento', () => {
  it('sem sessões devolve vazio', () => {
    expect(resumoProcedimento([])).toBe('')
  })

  it('uma sessão', () => {
    const t = resumoProcedimento([{ data: '2026-11-20', duracaoMin: 50, modalidade: 'presencial' }])
    expect(t).toContain('1 atendimento')
    expect(t).toContain('em 20/11/2026')
    expect(t).toContain('50 minutos')
  })

  it('três sessões fora de ordem, com média arredondada e modalidades mistas', () => {
    const t = resumoProcedimento([
      { data: '2026-11-05', duracaoMin: 50, modalidade: 'presencial' },
      { data: '2026-10-01', duracaoMin: 45, modalidade: 'online' },
      { data: '2026-11-20', duracaoMin: 60, modalidade: 'presencial' },
    ])
    expect(t).toContain('3 atendimentos')
    expect(t).toContain('entre 01/10/2026 e 20/11/2026')
    expect(t).toContain('duração média de 52 minutos')
    expect(t).toContain('nas modalidades presencial e online')
  })
})

describe('gerarRelatorio', () => {
  const titulos = (d: Documento) => d.secoes.map((s: SecaoDoc) => s.titulo)

  it('tem as cinco seções na ordem do art. 11', () => {
    const d = gerarRelatorio(ctx, relatorio())
    expect(titulos(d)).toEqual(['Identificação', 'Descrição da demanda', 'Procedimento', 'Análise', 'Conclusão'])
  })

  it('nota final entra no fim da conclusão quando marcada', () => {
    const blocos = gerarRelatorio(ctx, relatorio({ notaFinal: true })).secoes[4].blocos
    expect(blocos.at(-1)).toEqual({ tipo: 'paragrafo', texto: NOTA_FINAL_RELATORIO })
  })

  it('sem nota final a conclusão não tem a nota', () => {
    const blocos = gerarRelatorio(ctx, relatorio({ notaFinal: false })).secoes[4].blocos
    expect(blocos.some((b) => b.tipo === 'paragrafo' && b.texto === NOTA_FINAL_RELATORIO)).toBe(false)
  })

  it('validade entra na conclusão antes da nota', () => {
    const blocos = gerarRelatorio(ctx, relatorio({ notaFinal: true, validade: '1 ano' })).secoes[4].blocos
    const textos = blocos.map((b) => (b.tipo === 'paragrafo' ? b.texto : ''))
    const iValidade = textos.findIndex((t) => t.startsWith('Prazo de validade'))
    const iNota = textos.indexOf(NOTA_FINAL_RELATORIO)
    expect(iValidade).toBeGreaterThanOrEqual(0)
    expect(iValidade).toBeLessThan(iNota)
  })
})

describe('faltasNoRelatorio', () => {
  it('lista as partes vazias', () => {
    expect(faltasNoRelatorio(relatorio({ finalidade: ' ', demanda: '', analise: '', conclusao: '  ' }))).toEqual([
      'finalidade',
      'descrição da demanda',
      'análise',
      'conclusão',
    ])
  })

  it('relatório completo não tem faltas', () => {
    expect(faltasNoRelatorio(relatorio())).toEqual([])
  })
})

describe('secoesContrato', () => {
  it('presencial não tem a seção de atendimento online', () => {
    const titulos = secoesContrato(contrato({ modalidade: 'presencial' })).map((s) => s.titulo)
    expect(titulos.some((t) => t.includes('Atendimento online'))).toBe(false)
  })

  it('online tem a seção e cita a plataforma', () => {
    const secoes = secoesContrato(contrato({ modalidade: 'online', localOuPlataforma: 'Google Meet' }))
    const online = secoes.find((s) => s.titulo.includes('Atendimento online'))
    expect(online?.texto).toContain('Google Meet')
  })

  it('numeração dos títulos é sequencial', () => {
    expect(numerosDosTitulos(secoesContrato(contrato({ modalidade: 'presencial' })))).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(numerosDosTitulos(secoesContrato(contrato({ modalidade: 'online', localOuPlataforma: 'Zoom' })))).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
  })

  it('valor vazio vira R$ ______', () => {
    const honorarios = secoesContrato(contrato({ valor: '' })).find((s) => s.titulo.includes('Honorários'))
    expect(honorarios?.texto).toContain('R$ ______')
  })
})

describe('gerarDeTextos', () => {
  const textos = [{ titulo: '1. Do serviço', texto: 'Serviço.' }]

  it('primeira seção é Partes, sem responsável legal quando não passado', () => {
    const d = gerarDeTextos('Contrato', ctx, textos)
    expect(d.secoes[0].titulo).toBe('Partes')
    const pares = d.secoes[0].blocos[0]
    expect(pares.tipo === 'campos' && pares.pares.map(([k]) => k)).not.toContain('Responsável legal')
  })

  it('inclui responsável legal quando passado', () => {
    const d = gerarDeTextos('Contrato', ctx, textos, 'Carlos Souza')
    const pares = d.secoes[0].blocos[0]
    expect(pares.tipo === 'campos' && pares.pares).toContainEqual(['Responsável legal', 'Carlos Souza'])
  })

  it('local fica vazio e a última seção tem local, data e a assinatura da pessoa', () => {
    const d = gerarDeTextos('Contrato', ctx, textos)
    expect(d.local).toBe('')
    const ultima = d.secoes.at(-1)!
    expect(ultima.blocos).toEqual([
      { tipo: 'paragrafo', texto: 'São Paulo – SP, 10 de dezembro de 2026' },
      { tipo: 'paragrafo', texto: '______________________________\nAna Souza' },
    ])
  })

  it('com responsável, a assinatura é do responsável legal', () => {
    const d = gerarDeTextos('Contrato', ctx, textos, 'Carlos Souza')
    const assinatura = d.secoes.at(-1)!.blocos.at(-1)
    expect(assinatura).toEqual({ tipo: 'paragrafo', texto: '______________________________\nCarlos Souza (responsável legal)' })
  })

  it('assinatura do profissional é o carimbo', () => {
    expect(gerarDeTextos('Contrato', ctx, textos).assinatura).toEqual(['Marina Lopes', 'Psicóloga · CRP 06/123456'])
  })
})

describe('secoesTermo', () => {
  const base = { sincronizacaoNuvem: false, escalas: false, online: false }

  it('sincronização na nuvem cita o art. 33 e sem ela não cita', () => {
    expect(secoesTermo(ctx, { ...base, sincronizacaoNuvem: true }).map((s) => s.texto).join('\n')).toContain('art. 33')
    expect(secoesTermo(ctx, base).map((s) => s.texto).join('\n')).not.toContain('art. 33')
  })

  it('escalas e online acrescentam seções, e Meus direitos é a última com numeração certa', () => {
    const secoes = secoesTermo(ctx, { ...base, escalas: true, online: true })
    expect(secoes.some((s) => s.titulo.includes('Questionários de acompanhamento'))).toBe(true)
    expect(secoes.some((s) => s.titulo.includes('Atendimento online'))).toBe(true)
    expect(numerosDosTitulos(secoes)).toEqual([1, 2, 3, 4, 5, 6])
    expect(secoes.at(-1)?.titulo).toBe('6. Meus direitos')
  })

  it('sem escalas nem online, Meus direitos é a seção 4', () => {
    const secoes = secoesTermo(ctx, base)
    expect(numerosDosTitulos(secoes)).toEqual([1, 2, 3, 4])
    expect(secoes.at(-1)?.titulo).toBe('4. Meus direitos')
  })

  it('com responsável começa com "Eu, <responsável>, responsável legal por"', () => {
    const secoes = secoesTermo(ctx, { ...base, responsavel: 'Carlos Souza' })
    expect(secoes[0].texto.startsWith('Eu, Carlos Souza, responsável legal por Ana Souza, declaro')).toBe(true)
  })

  it('sem responsável, a própria pessoa declara', () => {
    expect(secoesTermo(ctx, base)[0].texto.startsWith('Eu, Ana Souza, declaro')).toBe(true)
  })
})

describe('documentoEmTextoSimples', () => {
  const rel = gerarRelatorio(ctx, relatorio({ notaFinal: false }))
  const texto = documentoEmTextoSimples(rel)

  it('começa com o título em maiúsculas', () => {
    expect(texto.startsWith('RELATÓRIO PSICOLÓGICO')).toBe(true)
  })

  it('inclui os campos no formato "Chave: valor"', () => {
    expect(texto).toContain('Pessoa atendida: Ana Souza')
    expect(texto).toContain('Solicitante: Dra. Joana Lima')
  })

  it('termina com o carimbo', () => {
    expect(texto.endsWith('Marina Lopes\nPsicóloga · CRP 06/123456')).toBe(true)
  })

  it('sem local, não tem linha de local', () => {
    const d: Documento = { titulo: 'Termo', secoes: [], local: '', assinatura: ['Ana'], rodape: '' }
    expect(documentoEmTextoSimples(d)).toBe('TERMO\n\n______________________________\nAna')
  })
})

describe('camposDeclaracaoIniciais', () => {
  it('sem sessões usa hoje e presencial', () => {
    const c = camposDeclaracaoIniciais([], '2026-12-10')
    expect(c.dia).toBe('2026-12-10')
    expect(c.modalidade).toBe('presencial')
    expect(c.desde).toBeUndefined()
  })

  it('com sessões usa a data e a modalidade da última, e desde a primeira', () => {
    const c = camposDeclaracaoIniciais(
      [
        { data: '2026-11-17', duracaoMin: 50, modalidade: 'online' },
        { data: '2026-11-03', duracaoMin: 50, modalidade: 'presencial' },
      ],
      '2026-12-10',
    )
    expect(c.dia).toBe('2026-11-17')
    expect(c.modalidade).toBe('online')
    expect(c.desde).toBe('2026-11-03')
  })
})

describe('camposContratoIniciais', () => {
  it('usa a duração mais comum', () => {
    expect(camposContratoIniciais([{ data: '2026-11-01', duracaoMin: 50, modalidade: 'presencial' }, { data: '2026-11-08', duracaoMin: 50, modalidade: 'presencial' }, { data: '2026-11-15', duracaoMin: 45, modalidade: 'presencial' }]).duracaoMin).toBe(50)
  })

  it('modalidade "ambas" quando há presencial e online', () => {
    const c = camposContratoIniciais([
      { data: '2026-11-01', duracaoMin: 50, modalidade: 'presencial' },
      { data: '2026-11-08', duracaoMin: 50, modalidade: 'online' },
    ])
    expect(c.modalidade).toBe('ambas')
  })

  it('sem sessões usa 50 minutos e presencial', () => {
    const c = camposContratoIniciais([])
    expect(c.duracaoMin).toBe(50)
    expect(c.modalidade).toBe('presencial')
  })
})

describe('fraseEscalasProcedimento', () => {
  it('sem aplicações devolve vazio', () => {
    expect(fraseEscalasProcedimento([])).toBe('')
  })

  it('uma escala completa cita o PHQ-9 e sem finalidade diagnóstica', () => {
    const t = fraseEscalasProcedimento([aplicacao('phq9', [1, 1, 1, 1, 1, 1, 1, 1, 1])])
    expect(t).toContain('o questionário de rastreio PHQ-9')
    expect(t).toContain('sem finalidade diagnóstica')
  })

  it('PHQ-9 e GAD-7 juntos', () => {
    const t = fraseEscalasProcedimento([aplicacao('phq9', [1, 1, 1, 1, 1, 1, 1, 1, 1]), aplicacao('gad7', [0, 0, 0, 0, 0, 0, 0])])
    expect(t).toContain('os questionários de rastreio PHQ-9 e GAD-7')
  })
})

describe('termosClinicosNaDeclaracao', () => {
  it('acha ansiedade e depressão mesmo sem acento', () => {
    const achados = termosClinicosNaDeclaracao('quadro de ansiedade e depressão')
    expect(achados).toContain('ansiedade')
    expect(achados).toContain('depressao')
  })

  it('acha CID', () => {
    expect(termosClinicosNaDeclaracao('CID F41.1').length).toBeGreaterThan(0)
  })

  it('cidade não conta como termo clínico', () => {
    expect(termosClinicosNaDeclaracao('compareceu na cidade de Campinas')).toEqual([])
  })

  it('texto limpo não tem termos', () => {
    expect(termosClinicosNaDeclaracao('Declaro que Ana compareceu a atendimento psicológico no dia 03/12/2026.')).toEqual([])
  })
})

describe('nomeArquivoDocumento', () => {
  it('monta título, nome e data', () => {
    expect(nomeArquivoDocumento('Declaração', paciente, '2026-12-10')).toBe('Declaração - Ana Souza - 2026-12-10')
  })
})
