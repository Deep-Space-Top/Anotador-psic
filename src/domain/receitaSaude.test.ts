// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import type { Item } from '../cofre/cofre'
import { resumirPeriodo } from './financeiro'
import { cpfValido, formatarCpf, montarLote } from './receitaSaude'
import type { Pacote, Paciente, Sessao } from './tipos'

// CPFs fictícios, exemplos clássicos de tutoriais de validação: os dígitos verificadores batem, mas não
// são de ninguém conhecido. Não use dados reais em testes.
const CPF_A = '529.982.247-25'
const CPF_B = '111.444.777-35'
const CPF_PROF = '390.533.447-05'

describe('cpfValido', () => {
  it('confere os dígitos verificadores', () => {
    expect(cpfValido(CPF_A)).toBe(true)
    expect(cpfValido('52998224725')).toBe(true)
    expect(cpfValido('529.982.247-24')).toBe(false)
    expect(cpfValido('111.111.111-11')).toBe(false)
    expect(cpfValido('123')).toBe(false)
    expect(formatarCpf('52998224725')).toBe(CPF_A)
  })
})

describe('montarLote', () => {
  const pac = (id: string, nome: string, cobranca: Paciente['cobranca']): Item<Paciente> => ({ id, hlc: '0', dados: { tipo: 'paciente', nome, acompanharCiclo: false, situacaoReprodutiva: 'nao-se-aplica', status: 'ativa', cobranca } })
  const ses = (id: string, pacienteId: string, data: string, pagoEm: string, recibo = false): Item<Sessao> => ({
    id,
    hlc: '0',
    dados: { tipo: 'sessao', pacienteId, data, modalidade: 'online', resumo: '.', risco: 'ausente', pagamento: { modo: 'avulso', pagoEm, valorCentavos: 180050, forma: 'pix', recibo } },
  })
  const pacote: Item<Pacote> = { id: 'k', hlc: '0', dados: { tipo: 'pacote', pacienteId: 'menor', inicio: '2026-03-01', sessoes: 4, valorCentavos: 60000, pagoEm: '2026-03-01' } }
  const dados = {
    pacientes: [pac('ana', 'Ana', { modo: 'avulso', pagaNaSessao: true, cpf: CPF_A }), pac('menor', 'Léo', { modo: 'pacote', pagaNaSessao: false, cpf: CPF_B, pagadorNome: 'Mãe', pagadorCpf: CPF_A }), pac('sem', 'Sem CPF', { modo: 'avulso', pagaNaSessao: true })],
    sessoes: [ses('s1', 'ana', '2026-03-02', '2026-03-02'), ses('s2', 'ana', '2026-03-09', '2026-03-09', true), ses('s3', 'sem', '2026-03-03', '2026-03-03')],
    pacotes: [pacote],
  }

  it('gera uma linha por pagamento sem recibo, com 16 campos e o pagador certo', () => {
    const lote = montarLote(resumirPeriodo(dados, '2026'), { tipo: 'profissional', nome: 'Eu', cpf: CPF_PROF })
    const linhas = lote.csv.trimEnd().split('\r\n')
    expect(lote.linhas).toBe(2)
    expect(linhas[0].split(';')).toHaveLength(16)
    expect(linhas).toEqual([
      '01/03/2026;R01.001.001;255;600,00;;Pacote de 4 sessoes de atendimento psicologico;PF;52998224725;11144477735;;;;;S;39053344705;',
      '02/03/2026;R01.001.001;255;1800,50;;Atendimento psicologico - sessao de 02/03/2026;PF;52998224725;52998224725;;;;;S;39053344705;',
    ])
    expect(lote.problemas).toEqual([{ pacienteId: 'sem', nome: 'Sem CPF', motivo: 'CPF da paciente ausente ou inválido.' }])
  })

  it('avisa quando falta o CPF do profissional', () => {
    const lote = montarLote(resumirPeriodo(dados, '2026-03'), { tipo: 'profissional', nome: 'Eu' })
    expect(lote.problemas[0].motivo).toMatch(/seu CPF/)
  })
})
