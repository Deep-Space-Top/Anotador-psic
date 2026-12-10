// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { CSSProperties } from 'react'
import type { FaseOuIndeterminada } from '../../domain/ciclo'

/** Cor de uma fase, por variável CSS: os valores moram em estilos.css. */
export function estiloFase(fase: FaseOuIndeterminada): CSSProperties {
  return { '--cor-fase': `var(--fase-${fase})` } as CSSProperties
}

/** Cor de intensidade: a tinta de `--intensidade` misturada com a superfície, na proporção `opacidade` (0 a 1). */
export function corIntensidade(opacidade: number): string {
  return `color-mix(in srgb, var(--intensidade) ${Math.round(opacidade * 100)}%, var(--superficie))`
}
