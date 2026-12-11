// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { APARENCIA_PADRAO, sanearAparencia } from './preferenciasAparencia'

const corpo = (css: string, inicio: string) => {
  const i = css.indexOf(inicio)
  const j = css.indexOf('}', i)
  return css
    .slice(i + inicio.length, j)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
}

describe('aparência', () => {
  it('descarta valores desconhecidos e volta ao padrão', () => {
    expect(sanearAparencia(null)).toEqual(APARENCIA_PADRAO)
    expect(sanearAparencia({ tema: 'neon', tamanho: 300, fonte: 'legivel', espacoAmplo: 'sim', paleta: 'azul-amarelo' })).toEqual({
      ...APARENCIA_PADRAO,
      fonte: 'legivel',
      paleta: 'azul-amarelo',
    })
  })

  it('o tema escuro escolhido à mão é igual ao escuro do sistema', () => {
    const estilos = readFileSync(new URL('../estilos.css', import.meta.url), 'utf8')
    const aparencia = readFileSync(new URL('./aparencia.css', import.meta.url), 'utf8')
    const doSistema = corpo(estilos, ":root:not([data-tema='claro']) {")
    expect(doSistema.length).toBeGreaterThan(10)
    expect(corpo(aparencia, ":root[data-tema='escuro'] {")).toEqual(doSistema)
  })
})
