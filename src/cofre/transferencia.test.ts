// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import type { Registro } from '../domain/tipos'
import { SenhaIncorreta } from './cripto'
import { abrirTransferencia, criarTransferencia, ehTransferencia, registrosParaNovoCofre } from './transferencia'

const paciente = { tipo: 'paciente', nome: 'Ana', acompanharCiclo: true, situacaoReprodutiva: 'ciclando', status: 'encerrada', encerramento: { data: '2026-01-01', motivo: 'mudança' }, cobranca: { modo: 'avulso', pagaNaSessao: true, cpf: '1' } } as const
const registros: Registro[] = [
  { tipo: 'sessao', pacienteId: 'velho', data: '2026-01-01', modalidade: 'online', resumo: 'x', risco: 'baixo', pagamento: { modo: 'avulso', pagoEm: '2026-01-01' } },
  { tipo: 'medicacao', pacienteId: 'velho', nome: 'Lítio', dose: '300 mg' },
  { tipo: 'restrito', pacienteId: 'velho', data: '2026-01-01', texto: 'nunca sai' },
  { tipo: 'pacote', pacienteId: 'velho', sessoes: 4, inicio: '2026-01-01' },
  // Tipo que esta versão não conhece (de outro módulo ou versão): não sai.
  { tipo: 'convite', pacienteId: 'velho', segredo: 'x' } as unknown as Registro,
]

describe('transferência', () => {
  it('cifra com senha, abre e prepara para outro cofre sem restrito nem pagamentos', async () => {
    const texto = await criarTransferencia({ paciente: { ...paciente }, registros }, 'senha boa', 1000)
    expect(ehTransferencia(texto)).toBe(true)
    expect(texto).not.toContain('Lítio')
    await expect(abrirTransferencia(texto, 'errada')).rejects.toBeInstanceOf(SenhaIncorreta)
    const aberto = await abrirTransferencia(texto, 'senha boa')
    // O arquivo já sai sem restrito, pacote, pagamento e cobrança.
    expect(aberto.registros.map((r) => r.tipo)).toEqual(['sessao', 'medicacao'])
    expect(JSON.stringify(aberto)).not.toMatch(/pagamento|cobranca|nunca sai/)
    const r = registrosParaNovoCofre(aberto, 'novo')
    expect(r.paciente).toMatchObject({ nome: 'Ana', status: 'ativa' })
    expect('cobranca' in r.paciente).toBe(false)
    expect(r.registros).toEqual([
      { tipo: 'sessao', pacienteId: 'novo', data: '2026-01-01', modalidade: 'online', resumo: 'x', risco: 'baixo' },
      { tipo: 'medicacao', pacienteId: 'novo', nome: 'Lítio', dose: '300 mg' },
    ])
  })
})
