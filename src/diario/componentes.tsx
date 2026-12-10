// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useId, type ReactNode } from 'react'
import type { Nivel } from '../domain/tipos'

/** Escolha única em botões, que pode ser desfeita tocando de novo na opção marcada (resposta em branco). */
export function Escolha<T extends string | number>({
  rotulo,
  dica,
  opcoes,
  valor,
  aoMudar,
  colunas,
}: {
  rotulo: string
  dica?: string
  opcoes: { v: T; r: string }[]
  valor: T | undefined
  aoMudar: (v: T | undefined) => void
  colunas?: number
}) {
  const id = useId()
  const n = colunas ?? opcoes.length
  return (
    <div className="d-pergunta" role="group" aria-labelledby={`${id}-r`} aria-describedby={dica ? `${id}-d` : undefined}>
      <span className="d-pergunta-rotulo" id={`${id}-r`}>
        {rotulo}
      </span>
      {dica && (
        <span className="d-pergunta-dica" id={`${id}-d`}>
          {dica}
        </span>
      )}
      <div className={`d-opcoes d-opcoes-${opcoes.length}`} style={{ ['--colunas' as string]: n }}>
        {opcoes.map((o) => (
          <button key={String(o.v)} type="button" className="d-opcao" aria-pressed={valor === o.v} onClick={() => aoMudar(valor === o.v ? undefined : o.v)}>
            {o.r}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Escala de 0 a 3 com palavras do dia a dia; "Médio" cabe em 4 colunas até em 320 px. */
export const NIVEIS: { v: Nivel; r: string }[] = [
  { v: 0, r: 'Nada' },
  { v: 1, r: 'Leve' },
  { v: 2, r: 'Médio' },
  { v: 3, r: 'Forte' },
]

export function PerguntaNivel({ rotulo, dica, valor, aoMudar }: { rotulo: string; dica?: string; valor?: Nivel; aoMudar: (v: Nivel | undefined) => void }) {
  return <Escolha rotulo={rotulo} dica={dica} opcoes={NIVEIS} valor={valor} aoMudar={aoMudar} />
}

const fmtHoras = (h: number) => `${String(h).replace('.', ',')} h`

/** Horas de sono com botões de menos e mais (meia hora). Começa em branco; o primeiro toque põe 7 h. */
export function PassoHoras({ rotulo, valor, aoMudar }: { rotulo: string; valor?: number; aoMudar: (v: number | undefined) => void }) {
  const id = useId()
  const mudar = (delta: number) => {
    const base = valor ?? 7
    const novo = valor === undefined ? base : Math.min(16, Math.max(0, base + delta))
    aoMudar(novo)
  }
  return (
    <div className="d-pergunta" role="group" aria-labelledby={`${id}-r`}>
      <span className="d-pergunta-rotulo" id={`${id}-r`}>
        {rotulo}
      </span>
      <div className="d-passo">
        <button type="button" onClick={() => mudar(-0.5)} aria-label="Menos meia hora">
          −
        </button>
        <output className={valor === undefined ? 'd-passo-valor vazio' : 'd-passo-valor'} aria-live="polite">
          {valor === undefined ? 'Sem resposta' : fmtHoras(valor)}
        </output>
        <button type="button" onClick={() => mudar(0.5)} aria-label="Mais meia hora">
          +
        </button>
      </div>
      {valor !== undefined && (
        <button type="button" className="d-botao-link" onClick={() => aoMudar(undefined)}>
          Deixar em branco
        </button>
      )}
    </div>
  )
}

export function Cartao({ titulo, children, rotulo }: { titulo?: string; children: ReactNode; rotulo?: string }) {
  return (
    <section className="d-cartao" aria-label={rotulo}>
      {titulo && <h2>{titulo}</h2>}
      {children}
    </section>
  )
}

/**
 * Aviso de crise com os números que ligam direto. Não analisa nada nem envia nada: só lembra que o diário não é lido na hora.
 * `abertura` muda a primeira frase (no cartão Humor, quando a tristeza é forte).
 */
export function AvisoCrise({ abertura = 'Em crise?' }: { abertura?: string }) {
  return (
    <aside className="d-crise" aria-label="Ajuda agora">
      <p>{abertura} O diário não é lido na hora. Para falar com alguém agora:</p>
      <div className="d-crise-tels">
        <a className="d-botao-sec" href="tel:188">
          Ligar para o CVV, 188
        </a>
        <a className="d-botao-sec" href="tel:192">
          Ligar para o SAMU, 192
        </a>
      </div>
      <p className="d-fraco">O CVV atende 24 horas, de graça.</p>
    </aside>
  )
}
