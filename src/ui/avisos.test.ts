// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { podeAtualizarSozinho, type EstadoTela } from './atualizacao'
import { CARENCIA_DIAS, INTERVALO_DIAS, precisaLembrar } from './lembreteBackup'

const DIA = 86_400_000
const tela = (t: Partial<EstadoTela>): EstadoTela => ({ textoNaoSalvo: false, escondido: false, cofreAberto: false, campoPreenchido: false, ...t })

describe('atualização do app', () => {
  it('entra sozinha na tela de entrada vazia', () => {
    expect(podeAtualizarSozinho(tela({}))).toBe(true)
  })
  it('espera enquanto a senha está sendo digitada', () => {
    expect(podeAtualizarSozinho(tela({ campoPreenchido: true }))).toBe(false)
  })
  it('não recarrega com o cofre aberto e o app à vista (trancaria o cofre)', () => {
    expect(podeAtualizarSozinho(tela({ cofreAberto: true }))).toBe(false)
  })
  it('entra quando o app fica escondido sem texto pendente', () => {
    expect(podeAtualizarSozinho(tela({ cofreAberto: true, campoPreenchido: true, escondido: true }))).toBe(true)
  })
  it('nunca apaga texto não salvo, nem escondido', () => {
    expect(podeAtualizarSozinho(tela({ textoNaoSalvo: true, escondido: true }))).toBe(false)
  })
})

describe('lembrete de backup', () => {
  const agora = 1_800_000_000_000
  it('não lembra nos primeiros dias de uso', () => {
    expect(precisaLembrar({ inicio: agora - (CARENCIA_DIAS - 1) * DIA }, agora)).toBe(false)
    expect(precisaLembrar({ inicio: agora - CARENCIA_DIAS * DIA }, agora)).toBe(true)
  })
  it('lembra quando o último backup ficou velho', () => {
    expect(precisaLembrar({ inicio: 0, ultimo: agora - (INTERVALO_DIAS - 1) * DIA }, agora)).toBe(false)
    expect(precisaLembrar({ inicio: 0, ultimo: agora - INTERVALO_DIAS * DIA }, agora)).toBe(true)
  })
  it('respeita o adiamento', () => {
    expect(precisaLembrar({ inicio: 0, adiadoAte: agora + DIA }, agora)).toBe(false)
    expect(precisaLembrar({ inicio: 0, adiadoAte: agora - 1 }, agora)).toBe(true)
  })
  it('sem data de início não lembra', () => {
    expect(precisaLembrar({}, agora)).toBe(false)
  })
})
