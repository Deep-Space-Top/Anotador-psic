// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Uma chave sem fechar não dá erro no build: com o aninhamento de CSS, todo o resto do arquivo (e o que o
// Vite junta depois dele) passa a valer só dentro do seletor aberto e some da tela sem aviso.
const arquivosCss = (pasta: string): string[] =>
  readdirSync(pasta, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? arquivosCss(join(pasta, e.name)) : e.name.endsWith('.css') ? [join(pasta, e.name)] : []))

describe('CSS', () => {
  it.each(arquivosCss(new URL('.', import.meta.url).pathname))('%s tem chaves balanceadas', (arquivo) => {
    const sem = readFileSync(arquivo, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    expect(sem.split('{').length).toBe(sem.split('}').length)
  })
})
