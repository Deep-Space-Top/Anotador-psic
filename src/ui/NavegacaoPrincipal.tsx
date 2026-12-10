// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { ReactNode } from 'react'
import { ocorrencias } from '../domain/agenda'
import { hojeLocal, somarDias } from '../domain/datas'
import { useDadosAgenda } from './agenda/dados'
import { ir } from './rotas'
import './navegacao.css'

/** Seções de primeiro nível, num lugar só (DESIGN.md, Navegação). Seção nova só com o ok do Space; no máximo 5. */
const SECOES: { id: string; rotulo: string; rota: string; icone: ReactNode }[] = [
  {
    id: 'pacientes',
    rotulo: 'Pacientes',
    rota: '/',
    icone: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M9 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm0-2a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm-7 11c0-3.3 3.1-6 7-6s7 2.7 7 6h-2c0-2.2-2.2-4-5-4s-5 1.8-5 4H2Zm15.5-9a3 3 0 1 1 0-6 3 3 0 0 1 0 6Zm0-2a1 1 0 1 0 0-2 1 1 0 0 0 0 2ZM22 20h-2c0-1.7-1-3-2.6-3.6l.7-1.9C20.4 15.4 22 17.5 22 20Z" />
      </svg>
    ),
  },
  {
    id: 'agenda',
    rotulo: 'Agenda',
    rota: '/agenda',
    icone: (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M7 2h2v2h6V2h2v2h3v17H4V4h3V2Zm11 8H6v9h12v-9ZM6 8h12V6H6v2Zm2 4h3v3H8v-3Z" />
      </svg>
    ),
  },
  {
    id: 'financeiro',
    rotulo: 'Financeiro',
    rota: '/financeiro',
    icone: (
      <span className="nav-icone-texto" aria-hidden="true">
        R$
      </span>
    ),
  },
]

/** Janela das sessões passadas sem registro que contam como pendência da agenda. */
const DIAS_PENDENCIA = 90

function useSemRegistro(): number {
  const dados = useDadosAgenda()
  const hoje = hojeLocal()
  return ocorrencias(dados, somarDias(hoje, -DIAS_PENDENCIA), hoje).filter((o) => o.situacao === 'pendente').length
}

/** Qual seção a rota atual mostra; vazio fora das telas de primeiro nível. */
export function secaoAtual(primeiraParte: string | undefined): string {
  if (!primeiraParte) return 'pacientes'
  return SECOES.some((s) => s.id === primeiraParte) ? primeiraParte : ''
}

/**
 * Navegação entre seções. A partir de 600 px: links de texto no topo. Abaixo de 600 px: barra inferior
 * com ícone e rótulo, só nas telas de primeiro nível (dentro da paciente a barra de ações ocupa o lugar).
 */
export function NavegacaoPrincipal({ local, secao }: { local: 'topo' | 'inferior'; secao: string }) {
  const semRegistro = useSemRegistro()
  if (local === 'inferior' && !secao) return null

  return (
    <nav className={local === 'topo' ? 'nav-topo' : 'nav-inferior'} aria-label="Seções">
      {SECOES.map((s) => {
        const ativa = s.id === secao
        const contador = s.id === 'agenda' && semRegistro > 0 ? semRegistro : 0
        return (
          <button key={s.id} type="button" className={ativa ? 'nav-item ativo' : 'nav-item'} aria-current={ativa ? 'page' : undefined} onClick={() => ir(s.rota)}>
            {local === 'inferior' && <span className="nav-icone">{s.icone}</span>}
            <span className="nav-rotulo">{s.rotulo}</span>
            {contador > 0 && (
              <span className="nav-contador">
                {contador > 99 ? '99+' : contador}
                <span className="so-leitor"> {contador === 1 ? 'sessão sem registro' : 'sessões sem registro'}</span>
              </span>
            )}
          </button>
        )
      })}
    </nav>
  )
}
