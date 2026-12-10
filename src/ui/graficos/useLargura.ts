// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useEffect, useRef, useState } from 'react'

/** Largura do elemento em pixels, atualizada quando a tela muda. */
export function useLargura<T extends HTMLElement>(padrao: number) {
  const ref = useRef<T>(null)
  const [largura, setLargura] = useState(padrao)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const obs = new ResizeObserver(([e]) => setLargura(Math.round(e.contentRect.width) || padrao))
    obs.observe(el)
    return () => obs.disconnect()
  }, [padrao])
  return [ref, largura] as const
}
