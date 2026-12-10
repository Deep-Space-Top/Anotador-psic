// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { ROTULO_FASE, type FaseOuIndeterminada } from '../../domain/ciclo'
import { corIntensidade } from './cores'

export function LegendaFases({ fases }: { fases: FaseOuIndeterminada[] }) {
  return (
    <>
      {fases.map((f) => (
        <span key={f} className="legenda-item">
          <span className="amostra" style={{ background: `var(--fase-${f})` }} /> {ROTULO_FASE[f]}
        </span>
      ))}
    </>
  )
}

/** Escala de intensidade: uma amostra por passo, do mais claro ao mais forte. `passos` são opacidades de 0 a 1. */
export function EscalaIntensidade({ passos, rotulos }: { passos: number[]; rotulos: string[] }) {
  return (
    <span className="escala-intensidade" role="img" aria-label={`Escala: ${rotulos.join(', ')}`}>
      {passos.map((p, i) => (
        <span key={i} className="escala-passo" style={{ background: corIntensidade(p) }} title={rotulos[i]} />
      ))}
      <span className="txt-fraco escala-rotulo">
        {rotulos[0]} → {rotulos.at(-1)}
      </span>
    </span>
  )
}
