// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useEffect, useRef } from 'react'

/**
 * Abaixo de 400 px o seletor de visões vira uma linha com rolagem horizontal (DESIGN.md, Navegação).
 * Este gancho rola só o seletor para o chip ativo ficar visível ao abrir e a cada troca, sem mexer na página.
 */
export function useChipAtivoVisivel<T extends HTMLElement>(chave: unknown) {
  const ref = useRef<T>(null)
  useEffect(() => {
    const caixa = ref.current
    const ativo = caixa?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!caixa || !ativo || caixa.scrollWidth <= caixa.clientWidth) return
    const esq = ativo.offsetLeft - caixa.offsetLeft
    const dir = esq + ativo.offsetWidth
    if (esq < caixa.scrollLeft) caixa.scrollLeft = esq - 16
    else if (dir > caixa.scrollLeft + caixa.clientWidth) caixa.scrollLeft = dir - caixa.clientWidth + 16
  }, [chave])
  return ref
}
