// SPDX-FileCopyrightText: 2026 Space-Red-06 e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { ArmazenamentoIndexedDB } from './armazenamento'
import { Cofre } from './cofre'
import { SenhaIncorreta } from './cripto'
import type { Paciente } from '../domain/tipos'

const rapido = { iteracoes: 1000 }
let n = 0
const novoArm = () => new ArmazenamentoIndexedDB(`teste-cofre-${n++}`)
const paciente = (nome: string): Paciente => ({ tipo: 'paciente', nome, acompanharCiclo: true, situacaoReprodutiva: 'ciclando', status: 'ativa' })

describe('Cofre', () => {
  it('cria, grava, fecha e reabre com a senha', async () => {
    const arm = novoArm()
    const cofre = await Cofre.criar(arm, 'minha senha', rapido)
    const id = await cofre.salvar(paciente('Ana'))
    const reaberto = await Cofre.abrir(arm, 'minha senha')
    expect(reaberto.obter(id, 'paciente')?.dados.nome).toBe('Ana')
    await expect(Cofre.abrir(arm, 'outra')).rejects.toBeInstanceOf(SenhaIncorreta)
  })

  it('não grava nada legível no disco', async () => {
    const arm = novoArm()
    const cofre = await Cofre.criar(arm, 's', rapido)
    await cofre.salvar(paciente('Beatriz Confidencial'))
    const bruto = JSON.stringify(await arm.todos())
    expect(bruto).not.toContain('Beatriz')
  })

  it('exclusão vira versão nova e persiste', async () => {
    const arm = novoArm()
    const cofre = await Cofre.criar(arm, 's', rapido)
    const id = await cofre.salvar(paciente('Carla'))
    await cofre.excluir(id)
    expect(cofre.obter(id)).toBeUndefined()
    expect((await Cofre.abrir(arm, 's')).obter(id)).toBeUndefined()
    expect(await cofre.pendentes()).toHaveLength(1)
  })

  it('avisa ouvintes a cada alteração', async () => {
    const cofre = await Cofre.criar(novoArm(), 's', rapido)
    let chamadas = 0
    const sair = cofre.inscrever(() => chamadas++)
    await cofre.salvar(paciente('D'))
    sair()
    await cofre.salvar(paciente('E'))
    expect(chamadas).toBe(1)
  })

  it('backup restaura em outro aparelho com a senha de origem', async () => {
    const origem = await Cofre.criar(novoArm(), 'senha origem', rapido)
    const id = await origem.salvar(paciente('Fernanda'))
    const backup = await origem.exportarBackup()
    expect(backup).not.toContain('Fernanda')
    const destino = await Cofre.restaurarBackup(novoArm(), backup, 'senha origem', 'senha nova', rapido)
    expect(destino.obter(id, 'paciente')?.dados.nome).toBe('Fernanda')
    expect(destino.identidade).toEqual(origem.identidade)
  })

  it('restauração que falha no meio deixa o aparelho sem cofre, e a nova tentativa funciona', async () => {
    const origem = await Cofre.criar(novoArm(), 'senha origem', rapido)
    const id = await origem.salvar(paciente('Gabriela'))
    const backup = await origem.exportarBackup()
    const arm = novoArm()
    const original = arm.gravar.bind(arm)
    let falhar = true
    arm.gravar = async (envs) => {
      if (falhar) {
        falhar = false
        throw new DOMException('Sem espaço', 'QuotaExceededError')
      }
      return original(envs)
    }
    await expect(Cofre.restaurarBackup(arm, backup, 'senha origem', 'nova', rapido)).rejects.toThrow('Sem espaço')
    expect(await Cofre.existe(arm)).toBe(false)
    const destino = await Cofre.restaurarBackup(arm, backup, 'senha origem', 'nova', rapido)
    expect(destino.obter(id, 'paciente')?.dados.nome).toBe('Gabriela')
    expect(await destino.pendentes()).toHaveLength(1)
  })

  it('recusa importar backup de outro cofre', async () => {
    const a = await Cofre.criar(novoArm(), 's', rapido)
    const b = await Cofre.criar(novoArm(), 's', rapido)
    await expect(b.importarBackup(await a.exportarBackup())).rejects.toThrow(/outro cofre/)
  })

  it('troca de senha', async () => {
    const arm = novoArm()
    const cofre = await Cofre.criar(arm, 'velha', rapido)
    await cofre.trocarSenha('velha', 'nova', rapido)
    await expect(Cofre.abrir(arm, 'velha')).rejects.toBeInstanceOf(SenhaIncorreta)
    await expect(Cofre.abrir(arm, 'nova')).resolves.toBeInstanceOf(Cofre)
  })
})
