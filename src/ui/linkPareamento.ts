// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useEffect, useState } from 'react'

/** O link do QR de pareamento abre o app em #/parear?k=… — e esse k é a chave do cofre. */
function linkNoEndereco(): string | null {
  return window.location.hash.startsWith('#/parear') ? window.location.href : null
}

/** Tira o link da barra de endereço e do histórico (do navegador e da sessão). */
function limparEndereco(): void {
  history.replaceState(null, '', window.location.pathname + window.location.search)
}

export interface LinkRecebido {
  link: string
  /** Muda a cada chegada, mesmo que o link seja igual ao anterior. */
  vez: number
}

/**
 * Guarda o link de pareamento que abriu o app (ou que chegou depois, com o app aberto) e limpa o
 * endereço na hora, sem depender de qual tela está aberta.
 */
export function useLinkDePareamento(): LinkRecebido | null {
  const [recebido, setRecebido] = useState<LinkRecebido | null>(() => {
    const link = linkNoEndereco()
    return link ? { link, vez: 0 } : null
  })

  useEffect(() => {
    if (linkNoEndereco()) limparEndereco()
    const ouvir = () => {
      const link = linkNoEndereco()
      if (!link) return
      setRecebido((anterior) => ({ link, vez: (anterior?.vez ?? 0) + 1 }))
      limparEndereco()
    }
    window.addEventListener('hashchange', ouvir)
    return () => window.removeEventListener('hashchange', ouvir)
  }, [])

  return recebido
}
