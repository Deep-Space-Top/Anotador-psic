// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useState } from 'react'
import { baixar, lembreteIcs } from '../util'

type NavegadorComPwa = Navigator & { standalone?: boolean }

function jaInstalado(): boolean {
  const modoApp = typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches
  return modoApp || (navigator as NavegadorComPwa).standalone === true
}

function ehIos(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

/** Instalação na tela inicial e lembrete diário no calendário do celular. */
export function Instalar() {
  const [instalado] = useState(jaInstalado)
  const [hora, setHora] = useState('21:00')
  const [baixou, setBaixou] = useState(false)

  return (
    <>
      <h2>Na tela inicial</h2>
      {instalado ? (
        <p>Você já está usando o diário instalado na tela inicial.</p>
      ) : ehIos() ? (
        <>
          <ol className="d-lista">
            <li>Abra este endereço no Safari.</li>
            <li>
              Toque em <strong>Compartilhar</strong> (quadrado com seta para cima).
            </li>
            <li>
              Toque em <strong>Adicionar à Tela de Início</strong>.
            </li>
          </ol>
          <p className="d-fraco">
            No iPhone, o diário instalado guarda os dados separado do Safari. Se o diário instalado abrir vazio, abra o link do convite de novo, ou leia o QR
            code, dentro dele.
          </p>
        </>
      ) : (
        <p>
          No Chrome, toque no menu <strong>⋮</strong> e depois em <strong>Instalar app</strong> ou <strong>Adicionar à tela inicial</strong>.
        </p>
      )}

      <h2>Lembrete diário</h2>
      <p>O diário não manda notificações. Para lembrar, ponha um evento que se repete todo dia no calendário do celular.</p>
      <p className="d-fraco">O horário vem com 21:00. Você pode mudar: escolha uma hora em que costuma ter um minuto livre, como antes de dormir.</p>
      <div className="d-linha-campos">
        <label className="d-campo">
          <span className="d-campo-rotulo">Horário</span>
          <input type="time" value={hora} onChange={(e) => e.target.value && setHora(e.target.value)} />
        </label>
        <button
          type="button"
          className="d-botao-sec"
          style={{ alignSelf: 'end' }}
          onClick={() => {
            baixar('lembrete-diario.ics', lembreteIcs(hora, window.location.href.split('#')[0]), 'text/calendar')
            setBaixou(true)
          }}
        >
          Adicionar ao calendário
        </button>
      </div>
      {baixou && <p className="d-fraco">Abra o arquivo baixado para salvar o evento no calendário.</p>}
    </>
  )
}
