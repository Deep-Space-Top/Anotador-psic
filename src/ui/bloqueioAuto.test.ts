// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BLOQUEIO_MS, ligarBloqueio } from './bloqueioAuto'

describe('bloqueio automático', () => {
  let alvo: EventTarget
  let escondido: boolean
  let trancou: number

  beforeEach(() => {
    vi.useFakeTimers()
    alvo = new EventTarget()
    escondido = false
    trancou = 0
  })
  afterEach(() => vi.useRealTimers())

  const ligar = () => ligarBloqueio({ alvo, escondido: () => escondido, trancar: () => trancou++ })
  const mudar = (e: boolean) => {
    escondido = e
    alvo.dispatchEvent(new Event('visibilitychange'))
  }

  it('tranca depois de 10 minutos sem toque nem tecla, e cada toque reinicia a contagem', () => {
    ligar()
    vi.advanceTimersByTime(BLOQUEIO_MS - 1000)
    alvo.dispatchEvent(new Event('pointerdown'))
    vi.advanceTimersByTime(BLOQUEIO_MS - 1000)
    alvo.dispatchEvent(new Event('keydown'))
    vi.advanceTimersByTime(BLOQUEIO_MS - 1000)
    expect(trancou).toBe(0)
    vi.advanceTimersByTime(1000)
    expect(trancou).toBe(1)
  })

  it('tranca depois de 10 minutos escondido, mesmo sem voltar para a tela', () => {
    ligar()
    vi.advanceTimersByTime(60_000)
    mudar(true)
    vi.advanceTimersByTime(BLOQUEIO_MS - 1)
    expect(trancou).toBe(0)
    vi.advanceTimersByTime(1)
    expect(trancou).toBe(1)
  })

  it('voltar antes dos 10 minutos não tranca e reinicia a contagem', () => {
    ligar()
    mudar(true)
    vi.advanceTimersByTime(5 * 60_000)
    mudar(false)
    vi.advanceTimersByTime(BLOQUEIO_MS - 1000)
    expect(trancou).toBe(0)
  })

  it('confere o tempo ao voltar e ao tocar, para quando o timer atrasou (computador suspenso)', () => {
    ligar()
    mudar(true)
    vi.setSystemTime(Date.now() + BLOQUEIO_MS + 5000)
    mudar(false)
    expect(trancou).toBe(1)

    trancou = 0
    ligar()
    vi.setSystemTime(Date.now() + BLOQUEIO_MS + 5000)
    alvo.dispatchEvent(new Event('pointerdown'))
    expect(trancou).toBe(1)
  })

  it('desligar para os relógios', () => {
    const parar = ligar()
    parar()
    vi.advanceTimersByTime(BLOQUEIO_MS * 2)
    expect(trancou).toBe(0)
  })
})
