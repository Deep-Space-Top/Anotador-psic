// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Cofre } from '../../cofre/cofre'
import { calcularSituacao, type CobravelItem, type SituacaoFinanceira } from '../../domain/financeiro'
import { ID_PROFISSIONAL, type Profissional } from '../../domain/tipos'
import { useCofre, useRegistros, useVersaoCofre } from '../contexto'

/**
 * Tudo que pode ser cobrado: as sessões e, quando a agenda existir, as faltas cobradas
 * (registros com `pagamento`). Acrescente aqui outros tipos cobráveis.
 */
export function useCobraveis(pacienteId?: string): CobravelItem[] {
  const sessoes = useRegistros('sessao', pacienteId)
  const agendamentos = useRegistros('agendamento', pacienteId)
  const faltasCobradas = agendamentos.filter((a) => a.dados.pagamento && a.dados.pagamento.modo !== 'sem-cobranca' && (a.dados.situacao === 'falta' || a.dados.situacao === 'cancelada'))
  return [...sessoes, ...faltasCobradas]
}

/** Situação de pagamento de cada sessão da paciente e o uso de cada pacote (recalculada a cada mudança). */
export function useSituacao(pacienteId: string): SituacaoFinanceira {
  const cobraveis = useCobraveis(pacienteId)
  const pacotes = useRegistros('pacote', pacienteId)
  return calcularSituacao(cobraveis, pacotes)
}

export function useProfissional(): Profissional | undefined {
  const cofre = useCofre()
  useVersaoCofre()
  return cofre.obter(ID_PROFISSIONAL, 'profissional')?.dados
}

export function salvarProfissional(cofre: Cofre, p: Omit<Profissional, 'tipo'>): Promise<string> {
  const limpo = Object.fromEntries(Object.entries(p).map(([k, v]) => [k, typeof v === 'string' ? v.trim() || undefined : v])) as Omit<Profissional, 'tipo'>
  // Mescla com o registro atual: campos que o formulário não tem (como o título do carimbo) continuam.
  const atual = cofre.obter(ID_PROFISSIONAL, 'profissional')?.dados
  return cofre.salvar({ ...atual, ...limpo, nome: limpo.nome ?? '', tipo: 'profissional' }, ID_PROFISSIONAL)
}
