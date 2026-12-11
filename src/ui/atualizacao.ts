// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useSyncExternalStore } from 'react'
import { temTextoNaoSalvo } from './textoNaoSalvo'

/**
 * Versão nova do app (service worker em espera, registerType 'prompt' no vite.config.ts).
 * Aplicar recarrega a página, o que apaga texto não salvo e tranca o cofre. Por isso ela só entra sozinha
 * quando não há o que perder: cofre trancado sem nada digitado, ou app escondido sem texto pendente.
 * Com o cofre aberto, fica um aviso discreto com "Atualizar agora".
 */
export interface EstadoTela {
  textoNaoSalvo: boolean
  escondido: boolean
  cofreAberto: boolean
  /** Algum campo preenchido na tela (a senha na tela de entrada conta). */
  campoPreenchido: boolean
}

export function podeAtualizarSozinho(t: EstadoTela): boolean {
  if (t.textoNaoSalvo) return false
  if (t.escondido) return true
  return !t.cofreAberto && !t.campoPreenchido
}

function estadoDaTela(): EstadoTela {
  const ignorar = new Set(['checkbox', 'radio', 'hidden', 'submit', 'button', 'file', 'range', 'color'])
  return {
    textoNaoSalvo: temTextoNaoSalvo(),
    escondido: document.visibilityState === 'hidden',
    // O topo (com o botão Bloquear) só existe com o cofre aberto.
    cofreAberto: document.querySelector('.topo') !== null,
    campoPreenchido: [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')].some((el) => !ignorar.has(el.type) && el.value !== ''),
  }
}

let aplicar: (() => void) | null = null
const ouvintes = new Set<() => void>()
const avisar = () => ouvintes.forEach((o) => o())

/** Chamado pelo registro do service worker quando uma versão nova está pronta. */
export function marcarAtualizacao(fn: () => void): void {
  aplicar = fn
  avisar()
  tentarAtualizar()
}

/** Aplica a versão nova se nada se perde agora. Devolve true se aplicou. */
export function tentarAtualizar(estado: EstadoTela = estadoDaTela()): boolean {
  if (!aplicar || !podeAtualizarSozinho(estado)) return false
  const fn = aplicar
  aplicar = null
  avisar()
  fn()
  return true
}

/** Botão "Atualizar agora": pergunta antes se há texto não salvo. */
export function atualizarAgora(): void {
  if (!aplicar) return
  if (temTextoNaoSalvo() && !confirm('Há texto não salvo nesta tela. Atualizar mesmo assim?')) return
  const fn = aplicar
  aplicar = null
  avisar()
  fn()
}

export function useAtualizacaoPendente(): boolean {
  return useSyncExternalStore(
    (o) => {
      ouvintes.add(o)
      return () => ouvintes.delete(o)
    },
    () => aplicar !== null,
    () => false,
  )
}

if (typeof document !== 'undefined') {
  // Ao trocar de aba ou guardar o app, é o melhor momento: ninguém está olhando.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') tentarAtualizar()
  })
}
