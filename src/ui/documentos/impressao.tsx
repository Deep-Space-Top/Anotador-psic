// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useEffect, useState, type ReactNode } from 'react'
import { Impressao } from '../exportar/Impressao'
import { imprimir } from '../exportar/imprimir'

/**
 * Impressão dos documentos CFP com a área comum de impressão (src/ui/exportar). `imprimirDoc` põe o conteúdo
 * na área e abre a janela de impressão depois que ele foi desenhado; `area` precisa estar na árvore.
 */
export function useImpressao(): { area: ReactNode; imprimirDoc: (titulo: string, conteudo: ReactNode) => void } {
  const [pedido, setPedido] = useState<{ chave: number; titulo: string; conteudo: ReactNode } | null>(null)
  useEffect(() => {
    if (!pedido) return
    const t = window.setTimeout(() => imprimir(pedido.titulo), 50)
    return () => window.clearTimeout(t)
  }, [pedido])
  return {
    area: pedido ? <Impressao key={pedido.chave}>{pedido.conteudo}</Impressao> : null,
    imprimirDoc: (titulo, conteudo) => setPedido({ chave: Date.now(), titulo, conteudo }),
  }
}

/** Cópia arquivada (texto simples), para imprimir de novo exatamente o que foi emitido. */
export function PaginaTexto({ texto }: { texto: string }) {
  return (
    <article className="documento">
      <pre className="doc-texto">{texto}</pre>
    </article>
  )
}
