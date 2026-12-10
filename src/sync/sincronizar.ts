import type { Cofre } from '../cofre/cofre'
import { ClienteRelay } from './cliente'

export interface ResultadoSync {
  enviados: number
  recebidos: number
  cursor: number
}

const META_CURSOR = 'sync-cursor'
const META_RELAY = 'sync-relay'
const META_ULTIMA = 'sync-ultima'
const LOTE_ENVIO = 200

export async function relayConfigurado(cofre: Cofre): Promise<string | undefined> {
  return cofre.arm.lerMeta<string>(META_RELAY)
}

export async function configurarRelay(cofre: Cofre, url: string | null): Promise<void> {
  await cofre.arm.gravarMeta(META_RELAY, url ? url.trim().replace(/\/+$/, '') : undefined)
  await cofre.arm.gravarMeta(META_CURSOR, 0)
}

export async function ultimaSincronizacao(cofre: Cofre): Promise<string | undefined> {
  return cofre.arm.lerMeta<string>(META_ULTIMA)
}

/**
 * Uma rodada de sincronização: envia o que está pendente e depois recebe
 * tudo o que chegou ao relay desde o último cursor visto.
 */
export async function sincronizar(cofre: Cofre, cliente?: ClienteRelay): Promise<ResultadoSync> {
  if (!cliente) {
    const url = await relayConfigurado(cofre)
    if (!url) throw new Error('Nenhum relay configurado.')
    cliente = new ClienteRelay(url, cofre.identidade)
  }

  const pendentes = await cofre.pendentes()
  for (let i = 0; i < pendentes.length; i += LOTE_ENVIO) {
    const lote = pendentes.slice(i, i + LOTE_ENVIO)
    await cliente.enviar(lote)
    await cofre.marcarEnviados(lote)
  }

  let cursor = (await cofre.arm.lerMeta<number>(META_CURSOR)) ?? 0
  let recebidos = 0
  for (;;) {
    const r = await cliente.receber(cursor)
    recebidos += await cofre.aplicarRemotos(r.envelopes)
    cursor = r.cursor
    if (!r.maisDados) break
  }
  await cofre.arm.gravarMeta(META_CURSOR, cursor)
  await cofre.arm.gravarMeta(META_ULTIMA, new Date().toISOString())
  return { enviados: pendentes.length, recebidos, cursor }
}
