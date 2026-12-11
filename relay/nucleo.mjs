// SPDX-FileCopyrightText: 2026 Space-Red-06 e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

// Núcleo do relay de sincronização do Prontuário Livre: rotas, validação e autenticação.
// Não sabe onde os dados ficam: quem guarda é o "armazém" recebido como parâmetro.
// Usado pelo servidor Node (relay/server.mjs) e pelo Worker da Cloudflare (worker/index.ts).
// Só usa APIs padrão da web (Request, Response, crypto.subtle), que existem nos dois lugares.
//
// O relay guarda envelopes cifrados { id, hlc, iv, ct }. Não tem a chave do cofre e não lê nada.

export const LIMITE_CORPO = 5 * 1024 * 1024
export const LIMITE_ENVELOPES_POR_ENVIO = 1000
export const LIMITE_PAGINA = 300
export const SERVICO = 'prontuario-livre-relay'

const RE_COFRE = /^[A-Za-z0-9_-]{16,64}$/
const RE_ID = /^[A-Za-z0-9_-]{1,64}$/
const RE_HLC = /^[0-9a-z]{10}-[0-9a-z]{5}-[A-Za-z0-9_-]{1,32}$/
const RE_B64 = /^[A-Za-z0-9_-]+$/
const RE_TOKEN = /^Bearer ([A-Za-z0-9_-]{16,128})$/
// Aceita as rotas com ou sem o prefixo /api: no Worker o relay mora em /api, junto do site.
const ROTA_ENVELOPES = /^(?:\/api)?\/v1\/cofres\/([^/]+)\/envelopes$/
const ROTA_COFRE = /^(?:\/api)?\/v1\/cofres\/([^/]+)$/
const ROTA_SAUDE = /^(?:\/api)?\/saude$/

export class ErroHttp extends Error {
  constructor(status, mensagem) {
    super(mensagem)
    this.status = status
  }
}

export function envelopeValido(e) {
  return (
    e !== null &&
    typeof e === 'object' &&
    typeof e.id === 'string' &&
    RE_ID.test(e.id) &&
    typeof e.hlc === 'string' &&
    RE_HLC.test(e.hlc) &&
    typeof e.iv === 'string' &&
    RE_B64.test(e.iv) &&
    e.iv.length <= 32 &&
    typeof e.ct === 'string' &&
    RE_B64.test(e.ct) &&
    e.ct.length <= 1_000_000
  )
}

/** Folga para relógio adiantado: um HLC com horário além disso é recusado nas caixas do diário. */
export const FUTURO_MAXIMO_MS = 24 * 60 * 60 * 1000

/**
 * true se o horário do HLC (os 10 primeiros caracteres, em ms na base 36; ver src/cofre/hlc.ts) passa de
 * 1 dia à frente de `agora`. Um envelope assim venceria para sempre qualquer versão verdadeira do mesmo id.
 */
export function hlcNoFuturo(hlc, agora = Date.now()) {
  const ms = Number.parseInt(String(hlc).slice(0, 10), 36)
  return !Number.isFinite(ms) || ms > agora + FUTURO_MAXIMO_MS
}

/** Lê o corpo de um envio, valida e devolve só os campos conhecidos de cada envelope. */
export function lerEnvelopes(texto) {
  let corpo
  try {
    corpo = JSON.parse(texto)
  } catch {
    throw new ErroHttp(400, 'JSON inválido')
  }
  const envelopes = corpo?.envelopes
  if (!Array.isArray(envelopes) || envelopes.length > LIMITE_ENVELOPES_POR_ENVIO || !envelopes.every(envelopeValido)) {
    throw new ErroHttp(400, 'Envelopes inválidos')
  }
  return envelopes.map(({ id, hlc, iv, ct }) => ({ id, hlc, iv, ct }))
}

/** SHA-256 do token, em hexadecimal. O relay guarda só isso, nunca o token. */
export async function hashToken(token) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)))
  return Array.from(d, (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Comparação em tempo constante de dois hashes hexadecimais. */
export function mesmoHash(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false
  let dif = 0
  for (let i = 0; i < a.length; i++) dif |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return dif === 0
}

/**
 * Aplica envelopes a um mapa id -> { seq, env } pela regra "vence o HLC maior".
 * Serve de referência para armazéns em memória; o Worker faz o mesmo em SQL.
 */
export function aplicarEnvelopes(estado, envelopes) {
  let mudou = false
  for (const env of envelopes) {
    const atual = estado.itens.get(env.id)
    if (!atual || atual.env.hlc < env.hlc) {
      estado.seq++
      estado.itens.set(env.id, { seq: estado.seq, env })
      mudou = true
    }
  }
  return mudou
}

function cabecalhosCors(origem) {
  return {
    'Access-Control-Allow-Origin': origem,
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
  }
}

function responder(status, corpo, origem) {
  const headers = { ...cabecalhosCors(origem), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin' }
  if (corpo === undefined) return new Response(null, { status, headers })
  return new Response(JSON.stringify(corpo), { status, headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' } })
}

/** Resposta de erro no mesmo formato das outras. */
export function respostaDeErro(e, origem = '*') {
  const status = e instanceof ErroHttp ? e.status : 500
  return responder(status, { erro: e instanceof ErroHttp ? e.message : 'Erro interno' }, origem)
}

async function lerTexto(request) {
  const declarado = Number(request.headers.get('content-length') ?? 0)
  if (declarado > LIMITE_CORPO) throw new ErroHttp(413, 'Corpo grande demais')
  const texto = await request.text()
  if (texto.length > LIMITE_CORPO) throw new ErroHttp(413, 'Corpo grande demais')
  return texto
}

/**
 * Trata uma requisição ao relay.
 *
 * O armazém tem três operações, e cada uma precisa ser atômica por cofre:
 * - ler(cofreId, tokenHash, desde, limite): null se o cofre não existe, 'proibido' se o token não confere,
 *   ou { envelopes, cursor, maisDados };
 * - gravar(cofreId, tokenHash, envelopes): 'proibido' ou o cursor (seq) depois da gravação.
 *   O primeiro envio a um cofre novo registra o hash do token (confiança no primeiro uso).
 * - apagar(cofreId, tokenHash): null se o cofre não existe, 'proibido' se o token não confere, ou true
 *   depois de apagar tudo. Um envio depois disso registra o cofre de novo, como um primeiro envio.
 */
export async function tratarRequisicao(request, armazem, { origem = '*' } = {}) {
  try {
    if (request.method === 'OPTIONS') return responder(204, undefined, origem)
    const url = new URL(request.url)
    if (ROTA_SAUDE.test(url.pathname)) return responder(200, { ok: true, servico: SERVICO, versao: 1 }, origem)

    const rotaEnvelopes = ROTA_ENVELOPES.exec(url.pathname)
    const rotaCofre = rotaEnvelopes ? null : ROTA_COFRE.exec(url.pathname)
    if (!rotaEnvelopes && !rotaCofre) throw new ErroHttp(404, 'Rota não encontrada')
    const cofreId = (rotaEnvelopes ?? rotaCofre)[1]
    if (!RE_COFRE.test(cofreId)) throw new ErroHttp(400, 'Cofre inválido')
    const token = RE_TOKEN.exec(request.headers.get('authorization') ?? '')?.[1]
    if (!token) throw new ErroHttp(401, 'Token ausente')
    const tokenHash = await hashToken(token)

    if (rotaCofre) {
      if (request.method !== 'DELETE') throw new ErroHttp(405, 'Método não permitido')
      const r = await armazem.apagar(cofreId, tokenHash)
      if (r === 'proibido') throw new ErroHttp(403, 'Token não confere com este cofre')
      return responder(200, { ok: true, existia: r === true }, origem)
    }

    if (request.method === 'GET') {
      const desde = Math.max(0, Number.parseInt(url.searchParams.get('desde') ?? '0', 10) || 0)
      const r = await armazem.ler(cofreId, tokenHash, desde, LIMITE_PAGINA)
      if (r === 'proibido') throw new ErroHttp(403, 'Token não confere com este cofre')
      return responder(200, r ?? { envelopes: [], cursor: 0, maisDados: false }, origem)
    }

    if (request.method === 'POST') {
      const envelopes = lerEnvelopes(await lerTexto(request))
      const r = await armazem.gravar(cofreId, tokenHash, envelopes)
      if (r === 'proibido') throw new ErroHttp(403, 'Token não confere com este cofre')
      return responder(200, { ok: true, cursor: r }, origem)
    }

    throw new ErroHttp(405, 'Método não permitido')
  } catch (e) {
    if (!(e instanceof ErroHttp)) console.error(e)
    return respostaDeErro(e, origem)
  }
}
