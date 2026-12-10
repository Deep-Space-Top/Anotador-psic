// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { CSS_PERIGOSO, enderecoPerigoso } from './sanitizarHtml'

// sanitizarHtml usa o DOMParser do navegador, que não existe nos testes (ambiente node).
// Aqui ficam as regras que decidem o que sai.
describe('limpeza do HTML da prévia', () => {
  it('reconhece endereços que rodam código, mesmo disfarçados', () => {
    expect(enderecoPerigoso('javascript:alert(1)')).toBe(true)
    expect(enderecoPerigoso('  JavaScript:alert(1)')).toBe(true)
    expect(enderecoPerigoso('java\tscript:alert(1)')).toBe(true)
    expect(enderecoPerigoso('vbscript:msgbox')).toBe(true)
    expect(enderecoPerigoso('data:text/html,<script>1</script>')).toBe(true)
    expect(enderecoPerigoso('data:image/png;base64,AAAA')).toBe(false)
    expect(enderecoPerigoso('https://exemplo.com')).toBe(false)
    expect(enderecoPerigoso('#secao')).toBe(false)
  })

  it('reconhece CSS com expressão ou que carrega coisa de fora', () => {
    expect(CSS_PERIGOSO.test('width: expression(alert(1))')).toBe(true)
    expect(CSS_PERIGOSO.test('background: url("javascript:alert(1)")')).toBe(true)
    expect(CSS_PERIGOSO.test('@import "https://x"')).toBe(true)
    expect(CSS_PERIGOSO.test('color: red; font-weight: bold')).toBe(false)
    expect(CSS_PERIGOSO.test('background: url(data:image/png;base64,AAA)')).toBe(false)
  })
})
