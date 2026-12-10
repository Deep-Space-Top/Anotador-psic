// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { createElement, memo, useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { BlocoDoc, Documento } from '../../domain/relatorio'
import './exportar.css'

/**
 * Impressão de documentos sem abrir janela nova (funciona no Chrome do Android, no Safari do iPhone, no
 * Windows e no Linux): o conteúdo vai para uma área fora do app, escondida na tela; `imprimir()` mostra só
 * ela na hora de imprimir. "Salvar como PDF" é uma opção do próprio diálogo de impressão.
 *
 * Uso: deixe <Impressao>{documento}</Impressao> montado e chame imprimir() (de ./imprimir) num clique.
 */
export function Impressao({ children }: { children: ReactNode }) {
  const [alvo] = useState(() => {
    const div = document.createElement('div')
    div.className = 'area-impressao'
    return div
  })
  useEffect(() => {
    document.body.appendChild(alvo)
    return () => alvo.remove()
  }, [alvo])
  return createPortal(children, alvo)
}

type Titulo = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
const titulo = (nivel: number) => `h${Math.min(Math.max(nivel, 1), 6)}` as Titulo

function Bloco({ b, nivel }: { b: BlocoDoc; nivel: number }) {
  switch (b.tipo) {
    case 'paragrafo':
      return <p className="doc-paragrafo">{b.texto}</p>
    case 'lista':
      return (
        <ul className="doc-lista">
          {b.itens.map((i, k) => (
            <li key={k}>{i}</li>
          ))}
        </ul>
      )
    case 'campos':
      return (
        <dl className="doc-campos">
          {b.pares.map(([k, v]) => (
            <div key={k} className={v ? undefined : 'doc-campo-titulo'}>
              <dt>{k}</dt>
              {v && <dd>{v}</dd>}
            </div>
          ))}
        </dl>
      )
    case 'sessao': {
      return (
        <div className="doc-sessao">
          {createElement(titulo(nivel), { className: 'doc-sessao-titulo' }, b.titulo)}
          {b.linhas.map((l, k) => (
            <p key={k} className="doc-paragrafo">
              {l}
            </p>
          ))}
        </div>
      )
    }
  }
}

/**
 * Documento no papel: mesma aparência na prévia e na impressão. `nivel` é o nível do título do documento:
 * 1 na impressão e no arquivo; dentro de uma tela, o nível abaixo do título da seção (a tela já tem um h1).
 */
export const DocumentoVisual = memo(function DocumentoVisual({ doc, editavel = false, nivel = 1 }: { doc: Documento; editavel?: boolean; nivel?: number }) {
  return (
    <article className="documento" contentEditable={editavel} suppressContentEditableWarning spellCheck={editavel}>
      {createElement(titulo(nivel), { className: 'doc-titulo' }, doc.titulo)}
      {doc.secoes.map((s, i) => (
        <section key={i} className="doc-secao">
          {s.titulo && createElement(titulo(nivel + 1), { className: 'doc-secao-titulo' }, s.titulo)}
          {s.blocos.map((b, k) => (
            <Bloco key={k} b={b} nivel={nivel + 2} />
          ))}
        </section>
      ))}
      {doc.local && <p className="doc-local">{doc.local}</p>}
      <div className="doc-assinatura">
        <div className="doc-linha-assinatura" />
        {doc.assinatura.map((l) => (
          <div key={l}>{l}</div>
        ))}
      </div>
      <p className="doc-rodape">{doc.rodape}</p>
    </article>
  )
})
