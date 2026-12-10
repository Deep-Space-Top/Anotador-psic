// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { ir } from './rotas'

/** Texto digitado e ainda não salvo dentro de `raiz` (padrão: a área de conteúdo da tela). */
export function temTextoNaoSalvo(raiz: ParentNode | null = document.querySelector('.conteudo')): boolean {
  return [...(raiz?.querySelectorAll<HTMLTextAreaElement | HTMLInputElement>('textarea, input[type=text], input:not([type])') ?? [])].some(
    (el) => el.value.trim() !== '' && el.value !== el.defaultValue,
  )
}

/** Navega, mas pergunta antes se a tela tem texto não salvo (some ao trocar de tela ou de paciente). */
export function irComAviso(caminho: string, raiz?: ParentNode | null): void {
  if (temTextoNaoSalvo(raiz) && !confirm('Há texto não salvo nesta tela. Sair mesmo assim?')) return
  ir(caminho)
}
