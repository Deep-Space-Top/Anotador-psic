// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useState } from 'react'
import { ErroPin, type Aparelho, type Diario } from '../nucleo'

export function Pin({ aparelho, aoAbrir, aoApagar }: { aparelho: Aparelho; aoAbrir: (d: Diario) => void; aoApagar: () => void }) {
  const [pin, setPin] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  return (
    <main className="d-pagina">
      <header className="d-cabecalho">
        <p className="d-sub">Diário de humor e ciclo</p>
        <h1>Digite seu PIN</h1>
      </header>
      <form
        className="d-cartao"
        onSubmit={async (e) => {
          e.preventDefault()
          setOcupado(true)
          setErro(null)
          try {
            aoAbrir(await aparelho.abrir(pin))
          } catch (x) {
            setErro(x instanceof ErroPin ? 'PIN incorreto.' : x instanceof Error ? x.message : String(x))
            setPin('')
          } finally {
            setOcupado(false)
          }
        }}
      >
        <label className="d-campo">
          <span className="d-campo-rotulo">PIN</span>
          <input type="password" inputMode="numeric" autoComplete="off" pattern="[0-9]*" maxLength={8} autoFocus value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
        </label>
        {erro && (
          <p className="d-erro" role="alert">
            {erro}
          </p>
        )}
        <button className="d-botao" disabled={ocupado || pin.length < 6}>
          {ocupado ? 'Abrindo…' : 'Abrir'}
        </button>
      </form>
      <details className="d-cartao d-recolhivel">
        <summary>Esqueci o PIN</summary>
        <div className="d-recolhivel-corpo">
          <p>Sem o PIN não há como abrir os registros guardados neste celular. Dá para apagar o diário e começar de novo com o link do convite. O que já foi enviado continua no prontuário.</p>
          <button
            type="button"
            className="d-botao-perigo"
            onClick={async () => {
              if (!confirm('Apagar o diário deste celular? Os registros guardados aqui serão perdidos.')) return
              await aparelho.apagar()
              aoApagar()
            }}
          >
            Apagar o diário deste celular
          </button>
        </div>
      </details>
    </main>
  )
}
