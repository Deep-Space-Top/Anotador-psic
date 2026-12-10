// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { cifrar, decifrar, desembrulharChave, embrulharChave, gerarChaveCofre, identidadeRelay, importarChaveAes, SenhaIncorreta } from './cripto'

describe('cripto', () => {
  it('embrulha e desembrulha a chave com a senha', async () => {
    const bruta = gerarChaveCofre()
    const e = await embrulharChave(bruta, 'senha forte', 1000)
    expect(await desembrulharChave(e, 'senha forte')).toEqual(bruta)
    await expect(desembrulharChave(e, 'errada')).rejects.toBeInstanceOf(SenhaIncorreta)
  })

  it('cifra e decifra um registro, e o envelope não mostra o conteúdo', async () => {
    const chave = await importarChaveAes(gerarChaveCofre())
    const env = await cifrar(chave, 'id-1', 'hlc-1', { nome: 'Maria', medicacao: 'lítio' })
    expect(env.ct).not.toContain('Maria')
    expect(await decifrar(chave, env)).toEqual({ nome: 'Maria', medicacao: 'lítio' })
  })

  it('recusa envelope com id ou hlc trocado (dados autenticados)', async () => {
    const chave = await importarChaveAes(gerarChaveCofre())
    const env = await cifrar(chave, 'id-1', 'hlc-1', { a: 1 })
    await expect(decifrar(chave, { ...env, id: 'id-2' })).rejects.toThrow()
    await expect(decifrar(chave, { ...env, hlc: 'hlc-2' })).rejects.toThrow()
  })

  it('recusa chave de outro cofre', async () => {
    const env = await cifrar(await importarChaveAes(gerarChaveCofre()), 'id', 'h', { a: 1 })
    await expect(decifrar(await importarChaveAes(gerarChaveCofre()), env)).rejects.toThrow()
  })

  it('identidade do relay é estável e não revela a chave', async () => {
    const bruta = gerarChaveCofre()
    const a = await identidadeRelay(bruta)
    const b = await identidadeRelay(new Uint8Array(bruta))
    expect(a).toEqual(b)
    expect(a.cofreId).not.toEqual(a.token)
    expect(a.cofreId).toMatch(/^[A-Za-z0-9_-]{22}$/)
  })
})
