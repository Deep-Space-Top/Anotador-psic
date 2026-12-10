// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useState } from 'react'
import type { DadosConvite } from '../../convite/link'
import { dadosCompartilhados, textoTermo } from '../../convite/termo'
import type { Aparelho, Diario } from '../nucleo'
import { Instalar } from './Instalar'

type Passo = 'apresentacao' | 'termo' | 'pin' | 'pronto'

export function Termo({ convite }: { convite: Pick<DadosConvite, 'nomeProfissional' | 'modulos'> }) {
  return (
    <div className="d-termo">
      {textoTermo(convite.nomeProfissional, convite.modulos).map((s) => (
        <section key={s.titulo}>
          <h3>{s.titulo}</h3>
          {s.titulo === 'O que é compartilhado' ? (
            <ul className="d-lista">
              {s.paragrafos.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          ) : (
            s.paragrafos.map((p) => <p key={p}>{p}</p>)
          )}
        </section>
      ))}
    </div>
  )
}

/** Primeira abertura pelo link do convite: apresentação, termo, PIN opcional e instalação. */
export function BoasVindas({ convite, aparelho, aoComecar }: { convite: DadosConvite; aparelho: Aparelho; aoComecar: (d: Diario) => void }) {
  const [passo, setPasso] = useState<Passo>('apresentacao')
  const [aceito, setAceito] = useState(false)
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [diario, setDiario] = useState<Diario | null>(null)
  const quem = convite.nomeProfissional || 'Quem acompanha você'

  async function criar(comPin: boolean) {
    setErro(null)
    if (comPin) {
      if (!/^\d{6,8}$/.test(pin)) return setErro('O PIN precisa ter de 6 a 8 números.')
      if (pin !== pin2) return setErro('Os dois PINs não são iguais.')
    }
    setOcupado(true)
    try {
      setDiario(await aparelho.aceitar(convite, comPin ? pin : null))
      setPasso('pronto')
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e))
    } finally {
      setOcupado(false)
    }
  }

  if (passo === 'apresentacao') {
    return (
      <main className="d-pagina">
        <header className="d-cabecalho">
          <p className="d-sub">Diário de humor e ciclo</p>
          <h1>{quem} convidou você para registrar como está, todo dia</h1>
        </header>
        <section className="d-cartao">
          <p>Leva menos de um minuto por dia. Os registros ajudam a ver, nas sessões, como humor, sono e ciclo se relacionam.</p>
          <h2>O que você vai registrar</h2>
          <ul className="d-lista">
            {dadosCompartilhados(convite.modulos).map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
          <p className="d-fraco">
            Só {convite.nomeProfissional || 'quem acompanha você'} lê. Os registros saem do celular cifrados, e você não vê nada do prontuário.
          </p>
        </section>
        <button type="button" className="d-botao d-botao-largo" onClick={() => setPasso('termo')}>
          Ler o termo e continuar
        </button>
      </main>
    )
  }

  if (passo === 'termo') {
    return (
      <main className="d-pagina">
        <header className="d-cabecalho">
          <p className="d-sub">Passo 1 de 2</p>
          <h1>Termo de consentimento</h1>
        </header>
        <section className="d-cartao">
          <Termo convite={convite} />
        </section>
        <label className="d-marcar">
          <input type="checkbox" checked={aceito} onChange={(e) => setAceito(e.target.checked)} />
          <span>Li e concordo em usar o diário nessas condições.</span>
        </label>
        <div className="d-acoes">
          <button type="button" className="d-botao-sec" onClick={() => setPasso('apresentacao')}>
            Voltar
          </button>
          <button type="button" className="d-botao" disabled={!aceito} onClick={() => setPasso('pin')}>
            Aceitar
          </button>
        </div>
      </main>
    )
  }

  if (passo === 'pin') {
    return (
      <main className="d-pagina">
        <header className="d-cabecalho">
          <p className="d-sub">Passo 2 de 2</p>
          <h1>Proteger com um PIN</h1>
        </header>
        <form
          className="d-cartao"
          onSubmit={(e) => {
            e.preventDefault()
            void criar(true)
          }}
        >
          <p>Com PIN, quem pegar o seu celular por pouco tempo não abre o diário. Ele não substitui o bloqueio de tela do celular. Se esquecer o PIN, só dá para apagar o diário deste celular e começar de novo.</p>
          <div className="d-linha-campos">
            <label className="d-campo">
              <span className="d-campo-rotulo">PIN (6 a 8 números)</span>
              <input type="password" inputMode="numeric" autoComplete="off" pattern="[0-9]*" maxLength={8} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
            </label>
            <label className="d-campo">
              <span className="d-campo-rotulo">Repita o PIN</span>
              <input type="password" inputMode="numeric" autoComplete="off" pattern="[0-9]*" maxLength={8} value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, ''))} />
            </label>
          </div>
          {erro && (
            <p className="d-erro" role="alert">
              {erro}
            </p>
          )}
          <div className="d-acoes">
            <button type="button" className="d-botao-sec" disabled={ocupado} onClick={() => void criar(false)}>
              Continuar sem PIN
            </button>
            <button className="d-botao" disabled={ocupado}>
              {ocupado ? 'Preparando…' : 'Criar PIN'}
            </button>
          </div>
        </form>
      </main>
    )
  }

  return (
    <main className="d-pagina">
      <header className="d-cabecalho">
        <p className="d-sub">Tudo pronto</p>
        <h1>Deixe o diário à mão</h1>
      </header>
      <section className="d-cartao">
        <Instalar />
      </section>
      <button type="button" className="d-botao d-botao-largo" onClick={() => diario && aoComecar(diario)}>
        Fazer o primeiro registro
      </button>
    </main>
  )
}
