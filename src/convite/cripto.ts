import { deBase64Url, paraBase64Url } from '../cofre/base64'
import { bytesAleatorios, type Envelope } from '../cofre/cripto'

/**
 * Cifra do diário da paciente, toda com a WebCrypto.
 *
 * - A psicóloga gera um par de chaves ECDH P-256 por convite. A pública vai no link; a privada fica no cofre.
 * - O app da paciente cifra cada envelope com uma chave efêmera nova: ECDH com a pública da psicóloga,
 *   HKDF-SHA-256 (sal = pública efêmera) e AES-GCM 256. O `ct` leva a pública efêmera (65 bytes) na frente.
 * - Quem tiver o link consegue escrever na caixa, mas não decifra nada do que já foi enviado.
 * - O segredo do convite (16 bytes, no link) gera, por HKDF, o id da caixa e o token de escrita.
 */

const enc = new TextEncoder()
const dec = new TextDecoder()
const CURVA = { name: 'ECDH', namedCurve: 'P-256' } as const
const TAMANHO_PUBLICA = 65

export interface ParConvite {
  publica: string
  privada: JsonWebKey
}

export async function gerarParConvite(): Promise<ParConvite> {
  const par = (await crypto.subtle.generateKey(CURVA, true, ['deriveBits'])) as CryptoKeyPair
  const publica = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey))
  return { publica: paraBase64Url(publica), privada: await crypto.subtle.exportKey('jwk', par.privateKey) }
}

export function importarPrivada(jwk: JsonWebKey): Promise<CryptoKey> {
  return crypto.subtle.importKey('jwk', jwk, CURVA, false, ['deriveBits'])
}

async function importarPublica(bruta: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  if (bruta.length !== TAMANHO_PUBLICA || bruta[0] !== 4) throw new Error('Chave pública inválida')
  return crypto.subtle.importKey('raw', bruta, CURVA, true, [])
}

/** Confere se o texto é uma chave pública P-256 aceitável (para validar o link do convite). */
export async function publicaValida(publica: string): Promise<boolean> {
  try {
    await importarPublica(deBase64Url(publica))
    return true
  } catch {
    return false
  }
}

async function chaveDoEnvelope(privada: CryptoKey, publica: CryptoKey, publicaEfemera: Uint8Array<ArrayBuffer>, caixaId: string): Promise<CryptoKey> {
  const segredo = await crypto.subtle.deriveBits({ name: 'ECDH', public: publica }, privada, 256)
  const base = await crypto.subtle.importKey('raw', segredo, 'HKDF', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: publicaEfemera, info: enc.encode(`anotador/diario/v1|${caixaId}`) },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

const aad = (caixaId: string, id: string, hlc: string) => enc.encode(`${caixaId}|${id}|${hlc}`)

/** Cifra um conteúdo para a psicóloga (só ela decifra). */
export async function cifrarParaConvite(publica: string, caixaId: string, id: string, hlc: string, conteudo: unknown): Promise<Envelope> {
  const destino = await importarPublica(deBase64Url(publica))
  const efemera = (await crypto.subtle.generateKey(CURVA, true, ['deriveBits'])) as CryptoKeyPair
  const publicaEfemera = new Uint8Array(await crypto.subtle.exportKey('raw', efemera.publicKey))
  const chave = await chaveDoEnvelope(efemera.privateKey, destino, publicaEfemera, caixaId)
  const iv = bytesAleatorios(12)
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(caixaId, id, hlc) }, chave, enc.encode(JSON.stringify(conteudo))))
  const ct = new Uint8Array(TAMANHO_PUBLICA + cifrado.length)
  ct.set(publicaEfemera)
  ct.set(cifrado, TAMANHO_PUBLICA)
  return { id, hlc, iv: paraBase64Url(iv), ct: paraBase64Url(ct) }
}

/** Decifra um envelope da caixa com a chave privada do convite. Lança erro se o envelope foi trocado. */
export async function decifrarDoConvite<T = unknown>(privada: CryptoKey, caixaId: string, env: Envelope): Promise<T> {
  const ct = deBase64Url(env.ct)
  const publicaEfemera = ct.slice(0, TAMANHO_PUBLICA)
  const chave = await chaveDoEnvelope(privada, await importarPublica(publicaEfemera), publicaEfemera, caixaId)
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deBase64Url(env.iv), additionalData: aad(caixaId, env.id, env.hlc) }, chave, ct.slice(TAMANHO_PUBLICA))
  return JSON.parse(dec.decode(pt)) as T
}

export interface IdentidadeCaixa {
  caixaId: string
  escrita: string
}

export function gerarSegredoConvite(): string {
  return paraBase64Url(bytesAleatorios(16))
}

export function gerarTokenLeitura(): string {
  return paraBase64Url(bytesAleatorios(24))
}

/** Id da caixa e token de escrita, derivados do segredo do convite. */
export async function identidadeCaixa(segredo: string): Promise<IdentidadeCaixa> {
  const bruto = deBase64Url(segredo)
  if (bruto.length !== 16) throw new Error('Segredo do convite inválido')
  const base = await crypto.subtle.importKey('raw', bruto, 'HKDF', false, ['deriveBits'])
  const derivar = async (info: string) =>
    paraBase64Url(new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: enc.encode(info) }, base, 128)))
  return { caixaId: await derivar('anotador/caixa/id'), escrita: await derivar('anotador/caixa/escrita') }
}

/** SHA-256 em hexadecimal, igual ao que o relay guarda (relay/nucleo.mjs, hashToken). */
export async function hashDoToken(token: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(token)))
  return Array.from(d, (b) => b.toString(16).padStart(2, '0')).join('')
}

/*
 * Ids opacos. O relay do cofre e o da caixa veem os ids dos envelopes em claro; com a data ou o id da
 * paciente no id, o operador do servidor saberia os dias de diário e as datas de menstruação de cada
 * paciente. Os ids são HMAC-SHA-256 (128 bits, base64url): continuam determinísticos (dois aparelhos
 * chegam ao mesmo id e uma correção substitui o dia), mas só quem tem a chave liga um id a uma data.
 */

const chavesHmac = new Map<string, Promise<CryptoKey>>()

function chaveHmac(bruta: string, info: string | null): Promise<CryptoKey> {
  const k = `${info ?? ''}|${bruta}`
  let p = chavesHmac.get(k)
  if (!p) {
    p = (async () => {
      let bytes = deBase64Url(bruta)
      if (info !== null) {
        const base = await crypto.subtle.importKey('raw', bytes, 'HKDF', false, ['deriveBits'])
        bytes = new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: enc.encode(info) }, base, 256))
      }
      return crypto.subtle.importKey('raw', bytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
    })()
    chavesHmac.set(k, p)
  }
  return p
}

async function hmacCurto(chave: CryptoKey, texto: string): Promise<string> {
  return paraBase64Url(new Uint8Array(await crypto.subtle.sign('HMAC', chave, enc.encode(texto))).slice(0, 16))
}

/** Chave dos ids no cofre: uma por paciente, guardada no convite (passa de um convite para o seguinte). */
export function gerarChaveIds(): string {
  return paraBase64Url(bytesAleatorios(32))
}

/** Id no cofre de um dia importado (`dp-`) ou de uma menstruação derivada do diário (`mp-`). */
export async function idNoCofre(chaveIds: string, tipo: 'dia' | 'menstruacao', pacienteId: string, data: string): Promise<string> {
  return `${tipo === 'dia' ? 'dp' : 'mp'}-${await hmacCurto(await chaveHmac(chaveIds, null), `${tipo}|${pacienteId}|${data}`)}`
}

/** Id do envelope de um dia na caixa, derivado do segredo do convite (a paciente e a psicóloga têm). */
export async function idDoDiaNaCaixa(segredo: string, data: string): Promise<string> {
  return `d-${await hmacCurto(await chaveHmac(segredo, 'anotador/caixa/ids'), data)}`
}
