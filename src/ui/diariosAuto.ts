// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useEffect } from 'react'
import type { Cofre } from '../cofre/cofre'
import { receberDiarios } from '../sync/caixas'

const INTERVALO_MS = 5 * 60_000

/**
 * Busca o que as pacientes registraram no diário (docs/DIARIO.md): ao abrir, a cada 5 minutos com o app
 * visível e ao voltar a internet. Só faz algo se houver convite ativo; erro de rede fica para a próxima.
 */
export function useDiariosAuto(cofre: Cofre): void {
  useEffect(() => {
    let rodando = false
    const buscar = async () => {
      if (rodando || document.visibilityState !== 'visible') return
      if (!cofre.listar('convite').some((c) => c.dados.status === 'ativo')) return
      rodando = true
      try {
        await receberDiarios(cofre)
      } catch {
        /* sem rede ou relay fora do ar: tenta de novo depois */
      } finally {
        rodando = false
      }
    }
    void buscar()
    const timer = setInterval(() => void buscar(), INTERVALO_MS)
    const aoVoltar = () => void buscar()
    window.addEventListener('online', aoVoltar)
    document.addEventListener('visibilitychange', aoVoltar)
    return () => {
      clearInterval(timer)
      window.removeEventListener('online', aoVoltar)
      document.removeEventListener('visibilitychange', aoVoltar)
    }
  }, [cofre])
}
