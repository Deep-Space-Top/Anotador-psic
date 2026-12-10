// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Limpa o HTML da prévia editável antes de reaproveitá-lo (impressão e arquivo .html). A prévia aceita
 * texto colado de qualquer lugar, e colar pode trazer script, iframe ou atributos como onerror.
 * Usa o DOMParser do navegador, que monta o documento sem rodar nada.
 */

// Os nomes do SVG em camelCase precisam ser escritos assim: o seletor diferencia maiúsculas fora do HTML.
// animate e set mudam um href para javascript: depois de carregado, sem atributo on*.
const ELEMENTOS_PROIBIDOS =
  'script, iframe, frame, frameset, object, embed, applet, base, meta, link, noscript, template, form, input, button, textarea, select, ' +
  'animate, set, animateMotion, animateTransform, use, foreignObject'
const ATRIBUTOS_DE_ENDERECO = new Set(['href', 'src', 'action', 'formaction', 'xlink:href', 'srcset', 'poster', 'background', 'data', 'ping', 'lowsrc', 'dynsrc'])
export const CSS_PERIGOSO = /expression\s*\(|javascript\s*:|vbscript\s*:|@import|behavior\s*:|-moz-binding|url\s*\(\s*['"]?\s*(?!data:image\/)[a-z]+\s*:/i

/** true para endereço que roda código: javascript:, vbscript: ou data: que não seja imagem. */
export function enderecoPerigoso(valor: string): boolean {
  // O navegador ignora espaços e caracteres de controle no começo e dentro do esquema ("java\tscript:").
  const limpo = [...valor]
    .filter((c) => {
      const n = c.charCodeAt(0)
      return n > 0x20 && (n < 0x7f || n > 0x9f)
    })
    .join('')
    .toLowerCase()
  if (limpo.startsWith('javascript:') || limpo.startsWith('vbscript:')) return true
  return limpo.startsWith('data:') && !limpo.startsWith('data:image/')
}

export function sanitizarHtml(html: string): string {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
  doc.body.querySelectorAll(ELEMENTOS_PROIBIDOS).forEach((el) => el.remove())
  doc.body.querySelectorAll('style').forEach((el) => {
    if (CSS_PERIGOSO.test(el.textContent ?? '')) el.remove()
  })
  for (const el of doc.body.querySelectorAll('*')) {
    for (const { name, value } of [...el.attributes]) {
      const nome = name.toLowerCase()
      const remover =
        nome.startsWith('on') ||
        nome === 'srcdoc' ||
        nome === 'contenteditable' ||
        (nome === 'style' && CSS_PERIGOSO.test(value)) ||
        (ATRIBUTOS_DE_ENDERECO.has(nome) && (nome === 'srcset' ? value.split(',').some((p) => enderecoPerigoso(p.trim())) : enderecoPerigoso(value)))
      if (remover) el.removeAttribute(name)
    }
  }
  return doc.body.innerHTML
}
