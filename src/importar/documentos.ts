// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { unzipSync, strFromU8 } from 'fflate'

/**
 * Leitores de texto de documentos de escritório, sem dependências pesadas: .docx (Word), .odt
 * (LibreOffice/Google Docs exportado) e .rtf (WordPad, Word antigo). Títulos viram "## Título" para a
 * análise reconhecer como marcador.
 */

function decodificarXml(t: string): string {
  return t
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, '&')
}

function lerZip(bytes: Uint8Array, nome: string): string {
  let arquivos: Record<string, Uint8Array>
  try {
    arquivos = unzipSync(bytes, { filter: (f) => f.name === nome })
  } catch {
    throw new Error('O arquivo está corrompido ou não é um documento válido.')
  }
  const conteudo = arquivos[nome]
  if (!conteudo) throw new Error('O arquivo não tem o conteúdo esperado de um documento.')
  return strFromU8(conteudo)
}

/** Texto de um .docx: um parágrafo por linha, títulos com "## ", listas com "- ", tabelas com " | ". */
export function textoDocx(bytes: Uint8Array): string {
  const xml = lerZip(bytes, 'word/document.xml')
  const corpo = xml.slice(Math.max(0, xml.indexOf('<w:body')))
  const linhas: string[] = []
  // Cada célula de tabela tem os próprios parágrafos; juntamos as células da linha com " | ".
  const semTabelas = corpo.replace(/<w:tr[ >][\s\S]*?<\/w:tr>/g, (tr) => {
    const celulas = [...tr.matchAll(/<w:tc[ >][\s\S]*?<\/w:tc>/g)].map((tc) => paragrafosDocx(tc[0]).join(' ').trim())
    return `<w:p><w:r><w:t>${celulas.filter(Boolean).join(' | ').replace(/</g, '&lt;')}</w:t></w:r></w:p>`
  })
  linhas.push(...paragrafosDocx(semTabelas))
  return linhas.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

function paragrafosDocx(xml: string): string[] {
  const out: string[] = []
  for (const m of xml.matchAll(/<w:p(?:\s[^>]*)?\/>|<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g)) {
    const p = m[0]
    const estilo = /<w:pStyle w:val="([^"]+)"/.exec(p)?.[1] ?? ''
    let texto = ''
    for (const t of p.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>|<w:br\/>|<w:cr\/>/g)) {
      if (t[0] === '<w:tab/>') texto += '\t'
      else if (t[0] === '<w:br/>' || t[0] === '<w:cr/>') texto += '\n'
      else texto += decodificarXml(t[1])
    }
    texto = texto.replace(/[ \t]+$/gm, '')
    // Word em português usa "Ttulo1"; em inglês, "Heading1". "Title" é o título do documento.
    if (texto.trim() && /^(heading|ttulo|titulo|title)/i.test(estilo)) texto = `## ${texto.trim()}`
    else if (texto.trim() && /<w:numPr>/.test(p)) texto = `- ${texto.trim()}`
    out.push(texto)
  }
  return out
}

/** Texto de um .odt (OpenDocument). */
export function textoOdt(bytes: Uint8Array): string {
  const xml = lerZip(bytes, 'content.xml')
  const corpo = xml.slice(Math.max(0, xml.indexOf('<office:body')))
  const linhas: string[] = []
  for (const m of corpo.matchAll(/<text:(p|h)(?:\s[^>]*)?(?:\/>|>([\s\S]*?)<\/text:\1>)/g)) {
    let texto = (m[2] ?? '')
      .replace(/<text:tab\/>/g, '\t')
      .replace(/<text:line-break\/>/g, '\n')
      .replace(/<text:s(?:\s+text:c="(\d+)")?\/>/g, (_, n) => ' '.repeat(Number(n ?? 1)))
      .replace(/<[^>]+>/g, '')
    texto = decodificarXml(texto)
    if (m[1] === 'h' && texto.trim()) texto = `## ${texto.trim()}`
    linhas.push(texto)
  }
  return linhas.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

const CP1252: Record<number, string> = {
  0x80: '€', 0x82: '‚', 0x83: 'ƒ', 0x84: '„', 0x85: '…', 0x86: '†', 0x87: '‡', 0x88: 'ˆ', 0x89: '‰', 0x8a: 'Š', 0x8b: '‹', 0x8c: 'Œ', 0x8e: 'Ž',
  0x91: '‘', 0x92: '’', 0x93: '“', 0x94: '”', 0x95: '•', 0x96: '–', 0x97: '—', 0x98: '˜', 0x99: '™', 0x9a: 'š', 0x9b: '›', 0x9c: 'œ', 0x9e: 'ž', 0x9f: 'Ÿ',
}

/** Texto de um .rtf: o suficiente para anotações (parágrafos, tabs, acentos), sem formatação. */
export function textoRtf(rtf: string): string {
  if (!rtf.startsWith('{\\rtf')) throw new Error('Este arquivo não parece ser RTF.')
  const IGNORAR = new Set(['fonttbl', 'colortbl', 'stylesheet', 'info', 'pict', 'header', 'footer', 'headerl', 'headerr', 'footerl', 'footerr', 'listtable', 'listoverridetable', 'rsidtbl', 'generator', 'xmlnstbl', 'themedata', 'colorschememapping', 'latentstyles', 'datastore', 'fldinst'])
  let out = ''
  const pilha: { ignorar: boolean; pular: number }[] = []
  let ignorar = false
  let uc = 1
  let pular = 0
  let i = 0
  while (i < rtf.length) {
    const ch = rtf[i]
    if (ch === '{') {
      pilha.push({ ignorar, pular: uc })
      i++
      continue
    }
    if (ch === '}') {
      const topo = pilha.pop()
      if (topo) {
        ignorar = topo.ignorar
        uc = topo.pular
      }
      i++
      continue
    }
    if (ch === '\\') {
      const prox = rtf[i + 1]
      if (prox === '\\' || prox === '{' || prox === '}') {
        if (!ignorar) out += prox
        i += 2
        continue
      }
      if (prox === "'") {
        const cod = parseInt(rtf.slice(i + 2, i + 4), 16)
        if (pular > 0) pular--
        else if (!ignorar) out += CP1252[cod] ?? String.fromCharCode(cod)
        i += 4
        continue
      }
      if (prox === '*') {
        ignorar = true
        i += 2
        continue
      }
      const m = /^\\([a-z]+)(-?\d+)? ?/i.exec(rtf.slice(i, i + 40))
      if (!m) {
        // símbolo de controle (\~ espaço fixo, \- hífen opcional, \_ hífen fixo)
        if (!ignorar) out += prox === '~' ? ' ' : prox === '_' ? '-' : ''
        i += 2
        continue
      }
      const [todo, palavra, num] = m
      i += todo.length
      if (IGNORAR.has(palavra)) ignorar = true
      else if (ignorar) continue
      else if (palavra === 'par' || palavra === 'line' || palavra === 'row') out += '\n'
      else if (palavra === 'tab' || palavra === 'cell') out += '\t'
      else if (palavra === 'uc') uc = Number(num ?? 1)
      else if (palavra === 'u') {
        let n = Number(num)
        if (n < 0) n += 65536
        out += String.fromCharCode(n)
        pular = uc
      } else if (palavra === 'emdash') out += '—'
      else if (palavra === 'endash') out += '–'
      else if (palavra === 'bullet') out += '•'
      else if (palavra === 'lquote') out += '‘'
      else if (palavra === 'rquote') out += '’'
      else if (palavra === 'ldblquote') out += '“'
      else if (palavra === 'rdblquote') out += '”'
      continue
    }
    if (ch === '\r' || ch === '\n') {
      i++
      continue
    }
    if (pular > 0) pular--
    else if (!ignorar) out += ch
    i++
  }
  return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

/** Texto de .txt/.md: tenta UTF-8 e, se aparecer caractere inválido, lê como Windows-1252 (bloco de notas antigo). */
export function textoSimples(bytes: Uint8Array): string {
  const utf8 = new TextDecoder('utf-8').decode(bytes)
  if (!utf8.includes('�')) return utf8.replace(/^﻿/, '')
  return new TextDecoder('windows-1252').decode(bytes)
}
