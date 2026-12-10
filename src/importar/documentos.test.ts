// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { strToU8, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { textoDocx, textoOdt, textoRtf, textoSimples } from './documentos'

const docx = (corpo: string) =>
  zipSync({
    '[Content_Types].xml': strToU8('<Types/>'),
    'word/document.xml': strToU8(`<?xml version="1.0"?><w:document xmlns:w="x"><w:body>${corpo}</w:body></w:document>`),
  })

describe('textoDocx', () => {
  it('lê parágrafos, títulos, listas, quebras e entidades', () => {
    const corpo = [
      '<w:p><w:pPr><w:pStyle w:val="Ttulo1"/></w:pPr><w:r><w:t>Sessão 12/03/2026</w:t></w:r></w:p>',
      '<w:p><w:r><w:t xml:space="preserve">Relata </w:t></w:r><w:r><w:rPr><w:b/></w:rPr><w:t>ansiedade</w:t></w:r><w:r><w:t> &amp; insônia.</w:t></w:r></w:p>',
      '<w:p/>',
      '<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/></w:numPr></w:pPr><w:r><w:t>sertralina 50 mg</w:t></w:r></w:p>',
      '<w:p><w:r><w:t>linha 1</w:t><w:br/><w:t>linha 2</w:t></w:r></w:p>',
      '<w:tbl><w:tr><w:tc><w:p><w:r><w:t>Data</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>12/03</w:t></w:r></w:p></w:tc></w:tr></w:tbl>',
    ].join('')
    expect(textoDocx(docx(corpo))).toBe('## Sessão 12/03/2026\nRelata ansiedade & insônia.\n\n- sertralina 50 mg\nlinha 1\nlinha 2\nData | 12/03')
  })
  it('explica quando o arquivo não é um docx', () => {
    expect(() => textoDocx(new Uint8Array([1, 2, 3]))).toThrow(/corrompido/)
    expect(() => textoDocx(zipSync({ 'a.txt': strToU8('x') }))).toThrow(/conteúdo esperado/)
  })
})

describe('textoOdt', () => {
  it('lê parágrafos, títulos e espaços', () => {
    const xml = '<office:document-content><office:body><office:text><text:h text:outline-level="1">Demanda</text:h><text:p>Ansiedade<text:s text:c="2"/>e <text:span>sono</text:span></text:p><text:p/><text:p>a<text:line-break/>b</text:p></office:text></office:body></office:document-content>'
    expect(textoOdt(zipSync({ 'content.xml': strToU8(xml) }))).toBe('## Demanda\nAnsiedade  e sono\n\na\nb')
  })
})

describe('textoRtf', () => {
  it('lê parágrafos e acentos em cp1252 e unicode, ignorando tabelas de fonte', () => {
    const rtf = "{\\rtf1\\ansi\\ansicpg1252{\\fonttbl{\\f0 Calibri;}}{\\*\\generator Riched20;}\\f0\\fs22 Sess\\'e3o 12/03\\par Relata \\u8220?medo\\u8221? de sair.\\par\\tab fim}"
    expect(textoRtf(rtf)).toBe('Sessão 12/03\nRelata “medo” de sair.\n\tfim')
  })
  it('recusa o que não é RTF', () => {
    expect(() => textoRtf('oi')).toThrow()
  })
})

describe('textoSimples', () => {
  it('lê UTF-8 e cai para Windows-1252', () => {
    expect(textoSimples(new TextEncoder().encode('﻿Sessão'))).toBe('Sessão')
    expect(textoSimples(new Uint8Array([0x53, 0x65, 0x73, 0x73, 0xe3, 0x6f]))).toBe('Sessão')
  })
})
