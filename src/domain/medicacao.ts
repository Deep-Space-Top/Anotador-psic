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

/**
 * Ajuste de dose sem apagar o histórico: a linha atual termina na véspera da data nova e uma linha nova
 * começa na data, com o mesmo remédio e prescritor. Se a data nova não for depois do início da atual,
 * a atual termina no próprio início (um dia), para as duas não se sobreporem por mais de um dia.
 */
export function ajustarDose(
  atual: Medicacao,
  mudanca: { dose: string; frequencia?: string; data: DiaISO; observacao?: string },
): { antiga: Medicacao; nova: Medicacao } {
  const vespera = somarDias(mudanca.data, -1)
  const fim = atual.inicio && vespera < atual.inicio ? atual.inicio : vespera
  const antiga: Medicacao = { ...atual, fim }
  const nova: Medicacao = {
    tipo: 'medicacao',
    pacienteId: atual.pacienteId,
    nome: atual.nome,
    dose: mudanca.dose,
    frequencia: mudanca.frequencia ?? atual.frequencia,
    prescritor: atual.prescritor,
    inicio: mudanca.data,
    observacao: mudanca.observacao,
  }
  return { antiga, nova }
}
