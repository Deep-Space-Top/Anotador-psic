// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react'

/**
 * Diálogo modal nativo (<dialog> com showModal): prende o foco, fecha com Esc e devolve o foco
 * a quem abriu. No celular ocupa a largura toda, como uma folha que sobe do rodapé.
 */
export function Dialogo({ titulo, subtitulo, aoFechar, children }: { titulo: string; subtitulo?: ReactNode; aoFechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const idTitulo = useId()
  const fechar = useRef(aoFechar)
  useLayoutEffect(() => {
    fechar.current = aoFechar
  })

  useEffect(() => {
    const d = ref.current
    if (!d) return
    const antes = document.activeElement as HTMLElement | null
    if (!d.open) d.showModal()
    const aoCancelar = (e: Event) => {
      e.preventDefault()
      fechar.current()
    }
    d.addEventListener('cancel', aoCancelar)
    return () => {
      d.removeEventListener('cancel', aoCancelar)
      if (d.open) d.close()
      antes?.focus?.()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      className="dialogo"
      aria-labelledby={idTitulo}
      onClick={(e) => {
        // Toque fora da caixa (no fundo escurecido) fecha.
        if (e.target === e.currentTarget) fechar.current()
      }}
    >
      <div className="dialogo-caixa">
        <header className="dialogo-topo">
          <div>
            <h2 id={idTitulo}>{titulo}</h2>
            {subtitulo && <div className="txt-fraco">{subtitulo}</div>}
          </div>
          <button type="button" className="botao-secundario dialogo-fechar" onClick={() => fechar.current()} aria-label="Fechar">
            Fechar
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
