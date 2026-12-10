// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useState } from 'react'
import { lerLinkConvite, type DadosConvite } from '../../convite/link'
import { LeitorQR } from '../../ui/LeitorQR'

/** Diário aberto sem convite: ler o QR code ou colar o link, dentro do próprio app (importa no iPhone). */
export function SemConvite({ linkInvalido, aoLer }: { linkInvalido: boolean; aoLer: (d: DadosConvite) => void }) {
  const [camera, setCamera] = useState(false)
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState<string | null>(linkInvalido ? 'Esse link de convite está incompleto ou não é do diário. Peça um novo a quem acompanha você.' : null)

  return (
    <main className="d-pagina">
      <header className="d-cabecalho">
        <p className="d-sub">Diário de humor e ciclo</p>
        <h1>Use o convite de quem acompanha você</h1>
      </header>
      <section className="d-cartao">
        <p>Este diário só funciona com o convite do seu psicólogo ou da sua psicóloga, por link ou QR code.</p>
        {camera ? (
          <LeitorQR
            avisoInvalido="Esse QR code não é um convite do diário."
            aoLer={(t) => {
              const d = lerLinkConvite(t)
              if (!d) return false
              aoLer(d)
              return true
            }}
            aoFechar={() => setCamera(false)}
          />
        ) : (
          <button type="button" className="d-botao d-botao-largo" onClick={() => setCamera(true)}>
            Ler o QR code do convite
          </button>
        )}
      </section>
      <form
        className="d-cartao"
        onSubmit={(e) => {
          e.preventDefault()
          const d = lerLinkConvite(texto)
          if (d) aoLer(d)
          else setErro('Esse texto não é um link de convite do diário. Copie a mensagem inteira com o link.')
        }}
      >
        <label className="d-campo">
          <span className="d-campo-rotulo">Ou cole aqui o link do convite</span>
          <input value={texto} onChange={(e) => setTexto(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} />
        </label>
        {erro && (
          <p className="d-erro" role="alert">
            {erro}
          </p>
        )}
        <button className="d-botao-sec" disabled={!texto.trim()}>
          Usar este link
        </button>
      </form>
    </main>
  )
}
