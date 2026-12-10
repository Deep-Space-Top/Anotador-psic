// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { createContext, useContext, useSyncExternalStore } from 'react'
import type { Cofre, Item } from '../cofre/cofre'
import type { RegistroDoTipo, TipoRegistro } from '../domain/tipos'

export const CofreContexto = createContext<Cofre | null>(null)

export function useCofre(): Cofre {
  const cofre = useContext(CofreContexto)
  if (!cofre) throw new Error('useCofre fora do cofre aberto')
  return cofre
}

/** Redesenha o componente a cada alteração no cofre (local ou vinda da sincronização). */
export function useVersaoCofre(): number {
  const cofre = useCofre()
  return useSyncExternalStore(
    (f) => cofre.inscrever(f),
    () => cofre.instantaneo(),
  )
}

export function useRegistros<T extends TipoRegistro>(tipo: T, pacienteId?: string): Item<RegistroDoTipo<T>>[] {
  const cofre = useCofre()
  useVersaoCofre()
  const todos = cofre.listar(tipo)
  if (!pacienteId) return todos
  return todos.filter((i) => 'pacienteId' in i.dados && i.dados.pacienteId === pacienteId)
}
