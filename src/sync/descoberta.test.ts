// SPDX-FileCopyrightText: 2026 Space-Red-06 e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import 'fake-indexeddb/auto'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { criarRelay } from '../../relay/server.mjs'
import { ArmazenamentoIndexedDB } from '../cofre/armazenamento'
import { Cofre } from '../cofre/cofre'
import { configurarRelayAutomatico, descobrirRelay, enderecoPublicoPadrao } from './descoberta'
import { relayPermitido } from './enderecoRelay'
import { configurarRelay, relayConfigurado } from './sincronizar'

let servidor: Server
let dir: string
let url: string
let n = 0
const novoCofre = () => Cofre.criar(new ArmazenamentoIndexedDB(`teste-descoberta-${n++}`), 'senha', { iteracoes: 1000 })

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'relay-'))
  servidor = criarRelay({ dir })
  await new Promise<void>((ok) => servidor.listen(0, '127.0.0.1', ok))
  url = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`
})

afterAll(async () => {
  await new Promise((ok) => servidor.close(ok))
  await rm(dir, { recursive: true, force: true })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

/** Simula um site que responde index.html para qualquer caminho (como a Cloudflare com SPA). */
const siteSemRelay: typeof fetch = async () => new Response('<!doctype html><title>App</title>', { status: 200, headers: { 'Content-Type': 'text/html' } })

describe('descoberta do relay', () => {
  it('acha o relay pelo endereço do app, mesmo com hash e nome de arquivo', async () => {
    expect(await descobrirRelay(`${url}/index.html#/parear?k=abc`)).toBe(`${url}/api`)
    expect(await descobrirRelay(`${url}/`)).toBe(`${url}/api`)
    expect(await descobrirRelay(`${url}/api`)).toBe(`${url}/api`)
  })

  it('não confunde uma página qualquer com o relay', async () => {
    expect(await descobrirRelay('https://site.exemplo', siteSemRelay)).toBeNull()
    expect(await descobrirRelay('isso não é endereço')).toBeNull()
    expect(await descobrirRelay('ftp://site.exemplo')).toBeNull()
  })

  it('recusa relay em http fora do próprio computador', async () => {
    expect(relayPermitido('https://relay.exemplo/api')).toBe(true)
    expect(relayPermitido('http://localhost:8787')).toBe(true)
    expect(relayPermitido('http://127.0.0.1:8787/api')).toBe(true)
    expect(relayPermitido('http://[::1]:8787')).toBe(true)
    expect(relayPermitido('http://192.168.0.10:8787')).toBe(false)
    expect(relayPermitido('http://relay.exemplo')).toBe(false)
    expect(relayPermitido('http://localhost.exemplo.com')).toBe(false)
    let pedidos = 0
    const contar: typeof fetch = async () => {
      pedidos++
      return new Response('{}')
    }
    expect(await descobrirRelay('http://relay.exemplo', contar)).toBeNull()
    expect(pedidos).toBe(0)
    const cofre = await novoCofre()
    await expect(configurarRelay(cofre, 'http://relay.exemplo/api')).rejects.toThrow(/https/)
    expect(await relayConfigurado(cofre)).toBeUndefined()
  })

  it('configura sozinho o relay do próprio site', async () => {
    vi.stubGlobal('window', { location: { protocol: 'http:', hostname: '127.0.0.1', href: `${url}/#/pacientes` } })
    const cofre = await novoCofre()
    expect(await configurarRelayAutomatico(cofre)).toBe(`${url}/api`)
    expect(await relayConfigurado(cofre)).toBe(`${url}/api`)
  })

  it('respeita quem desligou a sincronização', async () => {
    vi.stubGlobal('window', { location: { protocol: 'http:', hostname: '127.0.0.1', href: `${url}/` } })
    const cofre = await novoCofre()
    await configurarRelay(cofre, null)
    expect(await configurarRelayAutomatico(cofre)).toBeUndefined()
  })

  it('não mexe num relay já escolhido', async () => {
    vi.stubGlobal('window', { location: { protocol: 'http:', hostname: '127.0.0.1', href: `${url}/` } })
    const cofre = await novoCofre()
    await configurarRelay(cofre, 'https://relay.proprio.exemplo')
    expect(await configurarRelayAutomatico(cofre)).toBe('https://relay.proprio.exemplo')
  })

  it('no programa de desktop deduz o endereço do app a partir do relay', () => {
    expect(enderecoPublicoPadrao('https://prontuario-livre.exemplo.workers.dev/api')).toBe('https://prontuario-livre.exemplo.workers.dev/')
    expect(enderecoPublicoPadrao(undefined)).toBe('')
  })
})
