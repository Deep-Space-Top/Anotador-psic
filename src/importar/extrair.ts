// SPDX-FileCopyrightText: 2026 Space-Red-06 e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { textoDocx, textoOdt, textoRtf, textoSimples } from './documentos'

/**
 * Lê o texto de qualquer arquivo aceito, tudo no aparelho: nenhuma imagem ou documento é enviado a
 * servidor. OCR com Tesseract (WebAssembly) e PDF com pdf.js, carregados só quando usados.
 */

export type Progresso = (etapa: string, fracao?: number) => void

export interface Extraido {
  nome: string
  texto: string
  /** Como o texto foi obtido, para avisar que OCR pode ter erros. */
  via: 'texto' | 'documento' | 'pdf' | 'ocr' | 'pdf-ocr'
  aviso?: string
}

export const ACEITOS = '.txt,.md,.docx,.odt,.rtf,.pdf,.prontuario,.json,image/*'

export class FormatoNaoSuportado extends Error {}

function extensao(nome: string): string {
  return nome.toLowerCase().split('.').pop() ?? ''
}

export async function extrairArquivo(arquivo: File, progresso: Progresso): Promise<Extraido> {
  const ext = extensao(arquivo.name)
  const nome = arquivo.name
  if (arquivo.type.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'bmp', 'gif', 'tif', 'tiff'].includes(ext)) {
    const texto = await ocr([arquivo], (f) => progresso(`Lendo a foto ${nome}`, f))
    return { nome, texto, via: 'ocr', aviso: 'Texto lido de foto: confira palavras e datas.' }
  }
  if (ext === 'pdf' || arquivo.type === 'application/pdf') return extrairPdf(arquivo, progresso)
  const bytes = new Uint8Array(await arquivo.arrayBuffer())
  if (ext === 'docx') return { nome, texto: textoDocx(bytes), via: 'documento' }
  if (ext === 'odt') return { nome, texto: textoOdt(bytes), via: 'documento' }
  if (ext === 'rtf') return { nome, texto: textoRtf(textoSimples(bytes)), via: 'documento' }
  if (ext === 'doc') throw new FormatoNaoSuportado('Arquivos .doc (Word antigo) não são lidos. No Word, use "Salvar como" > .docx e importe de novo.')
  if (ext === 'pages') throw new FormatoNaoSuportado('Arquivos do Pages não são lidos. Exporte como Word (.docx) ou PDF.')
  if (['txt', 'md', 'markdown', 'csv', 'text', 'prontuario', 'json', ''].includes(ext) || arquivo.type.startsWith('text/')) return { nome, texto: textoSimples(bytes), via: 'texto' }
  throw new FormatoNaoSuportado(`Formato .${ext} não suportado. Use foto, PDF, Word (.docx), LibreOffice (.odt), RTF ou texto.`)
}

/** Endereço absoluto dos arquivos do OCR (public/ocr/), que funciona no site, no PWA e no Tauri. */
function urlOcr(arquivo = ''): string {
  return new URL(`ocr/${arquivo}`, document.baseURI).href
}

async function temSimd(): Promise<boolean> {
  // Módulo mínimo com uma instrução SIMD (o mesmo teste do wasm-feature-detect).
  const bytes = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])
  try {
    return WebAssembly.validate(bytes)
  } catch {
    return false
  }
}

type FonteImagem = Blob | HTMLCanvasElement

/** OCR em português de uma ou mais imagens (páginas), na ordem, juntas com linha em branco. */
export async function ocr(imagens: FonteImagem[], progresso: (fracao: number) => void): Promise<string> {
  return (await ocrPaginas(imagens, progresso)).join('\n\n')
}

interface SessaoOcr {
  /** Lê uma imagem; `total` páginas no progresso. */
  ler(img: FonteImagem): Promise<string>
  fechar(): Promise<void>
}

/** Abre o OCR em português uma vez para várias páginas (o modelo leva alguns segundos para carregar). */
async function abrirOcr(total: number, progresso: (fracao: number) => void): Promise<SessaoOcr> {
  const { createWorker, OEM, PSM } = await import('tesseract.js')
  const nucleo = (await temSimd()) ? 'tesseract-core-simd-lstm.js' : 'tesseract-core-lstm.js'
  let atual = 0
  const worker = await createWorker('por', OEM.LSTM_ONLY, {
    workerPath: urlOcr('worker.min.js'),
    corePath: urlOcr(nucleo),
    langPath: urlOcr().replace(/\/$/, ''),
    workerBlobURL: false,
    cacheMethod: 'none',
    gzip: true,
    logger: (m) => {
      if (m.status === 'recognizing text') progresso((atual + m.progress) / total)
    },
  })
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO, preserve_interword_spaces: '1' })
  } catch (e) {
    await worker.terminate()
    throw e
  }
  return {
    async ler(img) {
      const preparada = img instanceof Blob ? await reduzir(img) : img
      const { data } = await worker.recognize(preparada)
      atual++
      progresso(atual / total)
      return data.text.trim()
    },
    fechar: async () => {
      await worker.terminate()
    },
  }
}

/** OCR em português, um texto por imagem. */
export async function ocrPaginas(imagens: FonteImagem[], progresso: (fracao: number) => void): Promise<string[]> {
  const sessao = await abrirOcr(imagens.length, progresso)
  try {
    const textos: string[] = []
    for (const img of imagens) textos.push(await sessao.ler(img))
    return textos
  } finally {
    await sessao.fechar()
  }
}

/**
 * Fotos de celular têm 12+ megapixels: reduz para no máximo 2.400 px no lado maior (bom para OCR e bem
 * mais rápido) e respeita a orientação EXIF. HEIC só abre onde o navegador sabe decodificar (Safari).
 */
async function reduzir(img: Blob): Promise<Blob | HTMLCanvasElement> {
  let bmp: ImageBitmap
  try {
    bmp = await createImageBitmap(img, { imageOrientation: 'from-image' })
  } catch {
    throw new FormatoNaoSuportado('Não foi possível abrir esta imagem neste aparelho. Se for HEIC, tire a foto em JPG (Configurações da câmera > Mais compatível) ou use "Tirar foto" no app.')
  }
  const maior = Math.max(bmp.width, bmp.height)
  if (maior <= 2400) {
    bmp.close()
    return img
  }
  const escala = 2400 / maior
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * escala)
  canvas.height = Math.round(bmp.height * escala)
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  bmp.close()
  return canvas
}

/** PDF com texto: lê direto. Página escaneada (sem texto): desenha e passa no OCR. */
async function extrairPdf(arquivo: File, progresso: Progresso): Promise<Extraido> {
  progresso(`Abrindo ${arquivo.name}`)
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const workerUrl = (await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')).default
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  const tarefa = pdfjs.getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()), useSystemFonts: true })
  const doc = await tarefa.promise
  const paginas: string[] = []
  const escaneadas: number[] = []
  const vazias: number[] = []
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      progresso(`Lendo página ${n} de ${doc.numPages}`, (n - 1) / doc.numPages)
      const pagina = await doc.getPage(n)
      const conteudo = await pagina.getTextContent()
      let texto = ''
      let ultimoY: number | null = null
      for (const item of conteudo.items) {
        if (!('str' in item)) continue
        const y = item.transform[5]
        if (ultimoY !== null && Math.abs(y - ultimoY) > 2 && !texto.endsWith('\n')) texto += '\n'
        texto += item.str
        if (item.hasEOL) texto += '\n'
        ultimoY = y
      }
      if (texto.replace(/\s/g, '').length < 20) escaneadas.push(n)
      paginas[n - 1] = texto.trim()
    }
    if (escaneadas.length) {
      // Uma página por vez (desenha, lê, solta o canvas): o Safari do iPhone tem um limite total de memória
      // para canvas, e várias páginas desenhadas juntas saem em branco, sem erro.
      const rotulo = `Lendo ${escaneadas.length === 1 ? 'a página escaneada' : `${escaneadas.length} páginas escaneadas`}`
      const sessao = await abrirOcr(escaneadas.length, (f) => progresso(rotulo, f))
      try {
        for (const n of escaneadas) {
          const pagina = await doc.getPage(n)
          const vp = pagina.getViewport({ scale: 1 })
          const escala = Math.min(3, 2400 / Math.max(vp.width, vp.height))
          const viewport = pagina.getViewport({ scale: escala })
          const canvas = document.createElement('canvas')
          canvas.width = Math.round(viewport.width)
          canvas.height = Math.round(viewport.height)
          try {
            await pagina.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport }).promise
            paginas[n - 1] = await sessao.ler(canvas)
          } finally {
            canvas.width = 0
            canvas.height = 0
            pagina.cleanup()
          }
          if (paginas[n - 1].replace(/\s/g, '').length < 5) vazias.push(n)
        }
      } finally {
        await sessao.fechar()
      }
    }
  } finally {
    await tarefa.destroy()
  }
  const via = escaneadas.length ? 'pdf-ocr' : 'pdf'
  const avisos: string[] = []
  if (escaneadas.length) avisos.push('Parte do PDF era imagem e foi lida por OCR: confira palavras e datas.')
  if (vazias.length)
    avisos.push(
      `${vazias.length === 1 ? `A página ${vazias[0]} saiu` : `As páginas ${vazias.join(', ')} saíram`} sem texto: pode ser página em branco, imagem escura ou falta de memória no aparelho. Se faltar algo, fotografe essas páginas e importe as fotos.`,
    )
  return { nome: arquivo.name, texto: paginas.filter(Boolean).join('\n\n'), via, aviso: avisos.join(' ') || undefined }
}
