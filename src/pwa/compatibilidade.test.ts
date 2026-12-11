// SPDX-FileCopyrightText: 2026 Space-Red-06 e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * Checagens estáticas do que o iPhone (Safari) e o Android exigem para instalar o app na tela inicial.
 * Não substituem testar num iPhone de verdade; garantem que as peças estão no lugar e com o tamanho certo.
 */

const raiz = fileURLToPath(new URL('../../', import.meta.url))
const html = readFileSync(`${raiz}index.html`, 'utf8')
const config = readFileSync(`${raiz}vite.config.ts`, 'utf8')

/** Largura, altura e se tem transparência (cor com alfa ou tRNS). Lê só o cabeçalho IHDR e procura tRNS. */
function lerPng(caminho: string) {
  const buf = readFileSync(`${raiz}${caminho}`)
  expect(buf.subarray(1, 4).toString('ascii')).toBe('PNG')
  const tipoCor = buf[25]
  return {
    largura: buf.readUInt32BE(16),
    altura: buf.readUInt32BE(20),
    comTransparencia: tipoCor === 4 || tipoCor === 6 || buf.includes('tRNS'),
  }
}

describe('metatags para iPhone (Safari)', () => {
  it('pede o modo app quando aberto pela Tela de Início', () => {
    expect(html).toMatch(/<meta name="apple-mobile-web-app-capable" content="yes"\s*\/?>/)
    expect(html).toMatch(/<meta name="mobile-web-app-capable" content="yes"\s*\/?>/)
  })

  it('dá nome curto para o ícone da Tela de Início', () => {
    expect(html).toMatch(/<meta name="apple-mobile-web-app-title" content="Prontuário"\s*\/?>/)
  })

  it('aponta um ícone 180 × 180 para a Tela de Início', () => {
    expect(html).toMatch(/<link rel="apple-touch-icon" sizes="180x180" href="\.\/apple-touch-icon\.png"\s*\/?>/)
    const png = lerPng('public/apple-touch-icon.png')
    expect(png.largura).toBe(180)
    expect(png.altura).toBe(180)
  })

  it('o ícone da Tela de Início não tem transparência (senão o iOS pinta de preto)', () => {
    expect(lerPng('public/apple-touch-icon.png').comTransparencia).toBe(false)
  })

  it('usa a área inteira da tela e recua nas bordas seguras do iPhone', () => {
    expect(html).toContain('viewport-fit=cover')
    const css = readFileSync(`${raiz}src/estilos.css`, 'utf8')
    expect(css).toContain('env(safe-area-inset-bottom)')
  })
})

describe('manifesto do PWA', () => {
  it('abre em modo tela cheia, a partir da raiz do app', () => {
    expect(config).toContain("display: 'standalone'")
    expect(config).toContain("start_url: './'")
    expect(config).toContain("scope: './'")
  })

  it('tem ícones 192 e 512 com as dimensões declaradas', () => {
    expect(config).toMatch(/src: 'icone-192\.png', sizes: '192x192'/)
    expect(config).toMatch(/src: 'icone-512\.png', sizes: '512x512'/)
    expect(lerPng('public/icone-192.png')).toMatchObject({ largura: 192, altura: 192 })
    expect(lerPng('public/icone-512.png')).toMatchObject({ largura: 512, altura: 512 })
  })

  it('tem um ícone maskable para o Android', () => {
    expect(config).toMatch(/purpose: 'maskable'/)
    expect(lerPng('public/icone-maskable-512.png')).toMatchObject({ largura: 512, altura: 512 })
  })

  it('o ícone da Tela de Início entra no cache offline', () => {
    expect(config).toMatch(/includeAssets: \['favicon\.svg', 'apple-touch-icon\.png'\]/)
  })
})
