// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { formatarWhatsApp, linkWhatsApp, montarMensagem, numeroWhatsApp } from './lembrete'
import { MENSAGEM_PADRAO } from './agenda'

describe('número do WhatsApp', () => {
  it('lê formatos brasileiros comuns', () => {
    expect(numeroWhatsApp('(11) 98765-4321')).toBe('5511987654321')
    expect(numeroWhatsApp('11 98765 4321')).toBe('5511987654321')
    expect(numeroWhatsApp('+55 11 98765-4321')).toBe('5511987654321')
    expect(numeroWhatsApp('55 11 98765-4321')).toBe('5511987654321')
    expect(numeroWhatsApp('011 98765-4321')).toBe('5511987654321')
    expect(numeroWhatsApp('0 21 11 98765-4321')).toBe('5511987654321')
    expect(numeroWhatsApp('(31) 3333-4444')).toBe('553133334444')
  })

  it('acha o número no meio de outro texto', () => {
    expect(numeroWhatsApp('maria@exemplo.com / cel (21) 99876-5432')).toBe('5521998765432')
  })

  it('aceita número de outro país com +', () => {
    expect(numeroWhatsApp('+351 912 345 678')).toBe('351912345678')
  })

  it('sem DDD ou sem número, devolve null', () => {
    expect(numeroWhatsApp('98765-4321')).toBeNull()
    expect(numeroWhatsApp('maria@exemplo.com')).toBeNull()
    expect(numeroWhatsApp(undefined)).toBeNull()
  })

  it('formata para mostrar', () => {
    expect(formatarWhatsApp('5511987654321')).toBe('+55 (11) 98765-4321')
    expect(formatarWhatsApp('553133334444')).toBe('+55 (31) 3333-4444')
    expect(formatarWhatsApp('351912345678')).toBe('+351912345678')
  })
})

describe('mensagem', () => {
  it('preenche o modelo padrão com o primeiro nome', () => {
    const msg = montarMensagem(MENSAGEM_PADRAO, { nome: 'Ana Paula Souza', data: '2026-12-11', hora: '14:30', modalidade: 'online' }, '2026-12-10')
    expect(msg).toBe('Olá, Ana! Lembrete da nossa sessão amanhã, sexta (11/12), às 14h30 (online). Se precisar remarcar, me avise por aqui.')
  })

  it('marcadores desconhecidos ficam como estão', () => {
    expect(montarMensagem('{nome} {xyz} {data} {hora} {dia}', { nome: 'Bia', data: '2026-12-15', hora: '09:00', modalidade: 'presencial' }, '2026-12-10')).toBe('Bia {xyz} 15/12 9h terça')
  })

  it('link wa.me com e sem número', () => {
    expect(linkWhatsApp('5511987654321', 'Olá, tudo bem?')).toBe('https://wa.me/5511987654321?text=Ol%C3%A1%2C%20tudo%20bem%3F')
    expect(linkWhatsApp(null, 'Oi')).toBe('https://wa.me/?text=Oi')
  })
})
