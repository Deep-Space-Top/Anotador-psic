// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useMemo } from 'react'
import { ocorrencias } from '../domain/agenda'
import { hojeLocal, somarDias } from '../domain/datas'
import { useDadosAgenda } from './agenda/dados'

/** Seções de primeiro nível, num lugar só (DESIGN.md 4.1). Seção nova só com o ok do Space; no máximo 5. */
export const IDS_SECOES = ['pacientes', 'agenda', 'financeiro'] as const

/** Qual seção a rota mostra: a de primeiro nível, 'paciente' dentro de uma paciente, ou vazio nas outras telas. */
export function secaoAtual(primeiraParte: string | undefined): string {
  if (!primeiraParte) return 'pacientes'
  if (primeiraParte === 'paciente') return 'paciente'
  return (IDS_SECOES as readonly string[]).includes(primeiraParte) ? primeiraParte : ''
}

/** Janela das sessões passadas sem registro que contam como pendência da agenda. */
const DIAS_PENDENCIA = 90

/** Sessões passadas da agenda (90 dias) sem presença nem falta registrada: o contador do item Agenda. */
export function useSemRegistro(): number {
  const dados = useDadosAgenda()
  const hoje = hojeLocal()
  return useMemo(() => ocorrencias(dados, somarDias(hoje, -DIAS_PENDENCIA), hoje).filter((o) => o.situacao === 'pendente').length, [dados, hoje])
}
