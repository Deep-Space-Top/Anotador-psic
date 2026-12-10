// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Paciente } from '../../domain/tipos'
import { ResumoEscalas } from '../escalas/ResumoEscalas'
import { AlertasMedicacao } from './AlertasMedicacao'

/** Seções extras do Resumo: alertas de medicação x fase reprodutiva e a última pontuação das escalas. */
export function ComplementosResumo({ pacienteId, paciente }: { pacienteId: string; paciente: Paciente }) {
  return (
    <>
      <AlertasMedicacao pacienteId={pacienteId} paciente={paciente} />
      <ResumoEscalas pacienteId={pacienteId} />
    </>
  )
}
