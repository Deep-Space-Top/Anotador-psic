// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { somarDias, type DiaISO } from './datas'
import type { Medicacao } from './tipos'

/** Nome comparável: sem acento, caixa ou espaços extras ("Lítio " e "litio" são o mesmo remédio). */
export function nomeComparavel(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/** Resultado de um ajuste de dose: uma linha nova no histórico, ou a própria linha corrigida. */
export type AjusteDose = { tipo: 'nova-linha'; antiga: Medicacao; nova: Medicacao } | { tipo: 'mesma-linha'; atualizada: Medicacao }

/**
 * Ajuste de dose sem apagar o histórico: a linha atual termina na véspera da data nova e uma linha nova
 * começa na data, com o mesmo remédio, prescritor e observação. Se a data nova não for depois do início da
 * atual, não há período a preservar: a própria linha é corrigida. Frequência vazia apaga a frequência.
 */
export function ajustarDose(atual: Medicacao, mudanca: { dose: string; frequencia: string; data: DiaISO }): AjusteDose {
  const frequencia = mudanca.frequencia.trim() || undefined
  if (!atual.inicio || mudanca.data <= atual.inicio) {
    return { tipo: 'mesma-linha', atualizada: { ...atual, dose: mudanca.dose, frequencia } }
  }
  const antiga: Medicacao = { ...atual, fim: somarDias(mudanca.data, -1) }
  const nova: Medicacao = {
    tipo: 'medicacao',
    pacienteId: atual.pacienteId,
    nome: atual.nome,
    dose: mudanca.dose,
    frequencia,
    prescritor: atual.prescritor,
    inicio: mudanca.data,
    observacao: atual.observacao,
  }
  return { tipo: 'nova-linha', antiga, nova }
}
