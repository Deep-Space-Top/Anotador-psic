// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

// No Windows e no macOS o sistema de arquivos ignora maiúsculas: `./Aparencia` e `./aparencia` viram o mesmo
// arquivo e o build quebra só lá (aconteceu nos instaladores da v0.1.0). Módulos importados sem extensão
// (.ts, .tsx, .js, .mjs) não podem ter nomes que só diferem em maiúsculas.
const raiz = new URL('.', import.meta.url).pathname
const modulos = (pasta: string): string[] =>
  readdirSync(pasta, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? modulos(join(pasta, e.name)) : /\.(tsx?|m?js)$/.test(e.name) && !e.name.endsWith('.d.ts') ? [join(pasta, e.name)] : [],
  )

describe('nomes de arquivo', () => {
  it('nenhum módulo difere de outro só em maiúsculas', () => {
    const vistos = new Map<string, string>()
    const choques: string[] = []
    for (const arquivo of modulos(raiz)) {
      const chave = relative(raiz, arquivo).replace(/\.(test\.)?(tsx?|m?js)$/, '$1').toLowerCase()
      const outro = vistos.get(chave)
      if (outro) choques.push(`${outro} e ${relative(raiz, arquivo)}`)
      else vistos.set(chave, relative(raiz, arquivo))
    }
    expect(choques).toEqual([])
  })
})
