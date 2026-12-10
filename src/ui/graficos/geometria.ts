// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Barra com as duas pontas arredondadas (raio até 3 px) e a base reta, ancorada na linha de base `y0`.
 * `altura` é a distância da base até a ponta; `paraCima` diz para que lado a barra cresce.
 */
export function barra(x: number, w: number, y0: number, altura: number, paraCima: boolean): string {
  const r = Math.min(3, w / 2, altura)
  const y1 = paraCima ? y0 - altura : y0 + altura
  const s = paraCima ? 1 : -1
  return `M${x} ${y0}V${y1 + s * r}Q${x} ${y1} ${x + r} ${y1}H${x + w - r}Q${x + w} ${y1} ${x + w} ${y1 + s * r}V${y0}Z`
}
