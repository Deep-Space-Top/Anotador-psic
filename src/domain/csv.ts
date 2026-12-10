// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Uma célula de CSV com ";" (como o Excel em português abre). Texto que começa com = + - @ (ou tabulação
 * e retorno) vira fórmula no Excel e no LibreOffice: o apóstrofo na frente o deixa como texto.
 */
export function csvCampo(v: string | number | undefined): string {
  let t = v === undefined ? '' : String(v)
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`
  return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
}
