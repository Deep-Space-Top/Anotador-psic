// Relay de sincronização do Anotador.
// Guarda só envelopes cifrados { id, hlc, iv, ct }: não tem a chave do cofre e não consegue ler nada.
// Sem dependências. Uso: PORT=8787 DADOS=./dados-relay node relay/server.mjs

import { createServer } from 'node:http'
import { createHash, timingSafeEqual } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const LIMITE_CORPO = 5 * 1024 * 1024
const LIMITE_ENVELOPES_POR_ENVIO = 1000
const LIMITE_PAGINA = 500
const RE_COFRE = /^[A-Za-z0-9_-]{16,64}$/
const RE_ID = /^[A-Za-z0-9_-]{1,64}$/
const RE_HLC = /^[0-9a-z]{10}-[0-9a-z]{5}-[A-Za-z0-9_-]{1,32}$/
const RE_B64 = /^[A-Za-z0-9_-]+$/
const ROTA = /^\/v1\/cofres\/([^/]+)\/envelopes$/

class ErroHttp extends Error {
  constructor(status, mensagem) {
    super(mensagem)
    this.status = status
  }
}

const hashToken = (t) => createHash('sha256').update(t).digest()

function envelopeValido(e) {
  return (
    e && typeof e === 'object' &&
    typeof e.id === 'string' && RE_ID.test(e.id) &&
    typeof e.hlc === 'string' && RE_HLC.test(e.hlc) &&
    typeof e.iv === 'string' && RE_B64.test(e.iv) && e.iv.length <= 32 &&
    typeof e.ct === 'string' && RE_B64.test(e.ct) && e.ct.length <= 1_000_000
  )
}

async function lerCorpo(req) {
  const partes = []
  let total = 0
  for await (const parte of req) {
    total += parte.length
    if (total > LIMITE_CORPO) throw new ErroHttp(413, 'Corpo grande demais')
    partes.push(parte)
  }
  try {
    return JSON.parse(Buffer.concat(partes).toString('utf8'))
  } catch {
    throw new ErroHttp(400, 'JSON inválido')
  }
}

export function criarRelay({ dir = './dados-relay', origem = '*' } = {}) {
  /** cofreId -> { tokenHash: Buffer, seq: number, itens: Map<id, { seq, env }> } */
  const cofres = new Map()
  /** Fila por cofre, para gravações não se atropelarem. */
  const filas = new Map()
  let dirPronto = null

  const arquivo = (id) => join(dir, `${id}.json`)

  async function carregar(id) {
    if (cofres.has(id)) return cofres.get(id)
    try {
      const salvo = JSON.parse(await readFile(arquivo(id), 'utf8'))
      const cofre = { tokenHash: Buffer.from(salvo.tokenHash, 'hex'), seq: salvo.seq, itens: new Map(salvo.itens.map((i) => [i.env.id, i])) }
      cofres.set(id, cofre)
      return cofre
    } catch (e) {
      if (e.code === 'ENOENT') return null
      throw e
    }
  }

  async function persistir(id, cofre) {
    dirPronto ??= mkdir(dir, { recursive: true })
    await dirPronto
    const tmp = `${arquivo(id)}.${process.pid}.tmp`
    await writeFile(tmp, JSON.stringify({ tokenHash: cofre.tokenHash.toString('hex'), seq: cofre.seq, itens: [...cofre.itens.values()] }))
    await rename(tmp, arquivo(id))
  }

  function exigirToken(req) {
    const m = /^Bearer ([A-Za-z0-9_-]{16,128})$/.exec(req.headers.authorization ?? '')
    if (!m) throw new ErroHttp(401, 'Token ausente')
    return m[1]
  }

  function conferir(cofre, token) {
    if (!timingSafeEqual(cofre.tokenHash, hashToken(token))) throw new ErroHttp(403, 'Token não confere com este cofre')
  }

  function emFila(id, tarefa) {
    const anterior = filas.get(id) ?? Promise.resolve()
    const atual = anterior.then(tarefa, tarefa)
    filas.set(id, atual.catch(() => {}))
    return atual
  }

  async function tratar(req, res) {
    res.setHeader('Access-Control-Allow-Origin', origem)
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type')
    res.setHeader('Access-Control-Max-Age', '86400')
    if (req.method === 'OPTIONS') return responder(res, 204)

    const url = new URL(req.url ?? '/', 'http://relay')
    if (url.pathname === '/saude') return responder(res, 200, { ok: true })

    const rota = ROTA.exec(url.pathname)
    if (!rota) throw new ErroHttp(404, 'Rota não encontrada')
    const cofreId = rota[1]
    if (!RE_COFRE.test(cofreId)) throw new ErroHttp(400, 'Cofre inválido')
    const token = exigirToken(req)

    if (req.method === 'GET') {
      const cofre = await carregar(cofreId)
      if (!cofre) return responder(res, 200, { envelopes: [], cursor: 0, maisDados: false })
      conferir(cofre, token)
      const desde = Math.max(0, Number.parseInt(url.searchParams.get('desde') ?? '0', 10) || 0)
      const novos = [...cofre.itens.values()].filter((i) => i.seq > desde).sort((a, b) => a.seq - b.seq)
      const pagina = novos.slice(0, LIMITE_PAGINA)
      return responder(res, 200, {
        envelopes: pagina.map((i) => i.env),
        cursor: pagina.length ? pagina.at(-1).seq : Math.max(desde, 0),
        maisDados: novos.length > pagina.length,
      })
    }

    if (req.method === 'POST') {
      const corpo = await lerCorpo(req)
      const envelopes = corpo?.envelopes
      if (!Array.isArray(envelopes) || envelopes.length > LIMITE_ENVELOPES_POR_ENVIO || !envelopes.every(envelopeValido)) {
        throw new ErroHttp(400, 'Envelopes inválidos')
      }
      const cursor = await emFila(cofreId, async () => {
        let cofre = await carregar(cofreId)
        if (!cofre) {
          // Primeiro envio registra o token deste cofre.
          cofre = { tokenHash: hashToken(token), seq: 0, itens: new Map() }
          cofres.set(cofreId, cofre)
        } else {
          conferir(cofre, token)
        }
        let mudou = false
        for (const { id, hlc, iv, ct } of envelopes) {
          const atual = cofre.itens.get(id)
          if (!atual || atual.env.hlc < hlc) {
            cofre.seq++
            cofre.itens.set(id, { seq: cofre.seq, env: { id, hlc, iv, ct } })
            mudou = true
          }
        }
        if (mudou) await persistir(cofreId, cofre)
        return cofre.seq
      })
      return responder(res, 200, { ok: true, cursor })
    }

    throw new ErroHttp(405, 'Método não permitido')
  }

  return createServer((req, res) => {
    tratar(req, res).catch((e) => {
      const status = e instanceof ErroHttp ? e.status : 500
      if (status === 500) console.error(e)
      if (!res.headersSent) responder(res, status, { erro: e instanceof ErroHttp ? e.message : 'Erro interno' })
    })
  })
}

function responder(res, status, corpo) {
  if (corpo === undefined) {
    res.writeHead(status)
    return res.end()
  }
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(corpo))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const porta = Number(process.env.PORT ?? 8787)
  const dir = process.env.DADOS ?? './dados-relay'
  criarRelay({ dir, origem: process.env.ORIGEM ?? '*' }).listen(porta, () => {
    console.log(`Relay do Anotador ouvindo na porta ${porta}, dados em ${dir}`)
  })
}
