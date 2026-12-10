// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useEffect, useState } from 'react'

/** Roteador mínimo por hash (#/caminho?x=1), que funciona igual no navegador e no Tauri. */
export interface Rota {
  partes: string[]
  params: URLSearchParams
}

function lerRota(): Rota {
  const hash = window.location.hash.replace(/^#/, '') || '/'
  const [caminho, consulta = ''] = hash.split('?')
  return { partes: caminho.split('/').filter(Boolean), params: new URLSearchParams(consulta) }
}

export function useRota(): Rota {
  const [rota, setRota] = useState(lerRota)
  useEffect(() => {
    const ouvir = () => setRota(lerRota())
    window.addEventListener('hashchange', ouvir)
    return () => window.removeEventListener('hashchange', ouvir)
  }, [])
  return rota
}

export function ir(caminho: string) {
  window.location.hash = caminho
}
