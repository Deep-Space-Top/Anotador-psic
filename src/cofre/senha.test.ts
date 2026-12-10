// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { problemaSenhaNova, SENHA_MINIMA } from './senha'

describe('senha nova do cofre', () => {
  it('pede pelo menos 12 caracteres', () => {
    expect(SENHA_MINIMA).toBe(12)
    expect(problemaSenhaNova('curta123456', 'curta123456')).toMatch(/12 caracteres/)
    expect(problemaSenhaNova('janela café bicicleta', 'janela café bicicleta')).toBeNull()
  })

  it('confere a repetição', () => {
    expect(problemaSenhaNova('janela café bicicleta', 'janela café bicicleto')).toBe('As senhas não conferem.')
  })
})
