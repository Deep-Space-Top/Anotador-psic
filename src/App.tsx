// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useEffect, useRef, useState } from 'react'
import { ArmazenamentoIndexedDB } from './cofre/armazenamento'
import { Cofre } from './cofre/cofre'
import { CofreContexto } from './ui/contexto'
import { Agenda } from './ui/agenda/Agenda'
import { Entrada } from './ui/Entrada'
import { Pacientes } from './ui/Pacientes'
import { PacienteDetalhe } from './ui/PacienteDetalhe'
import { Sincronizacao } from './ui/Sincronizacao'
import { useDiariosAuto } from './ui/diariosAuto'
import { Sobre, URL_CODIGO } from './ui/Sobre'
import { PaginaFinanceiro } from './ui/financeiro/PaginaFinanceiro'
import { Importar } from './ui/importar/Importar'
import { useLinkDePareamento } from './ui/linkPareamento'
import { ir, useRota } from './ui/rotas'
import { SyncContexto, useSincronizacaoAuto } from './ui/sincronizacaoAuto'
import './ui/modulos.css'

const arm = new ArmazenamentoIndexedDB()

/** Tranca o cofre se o app ficar escondido por mais de 10 minutos. */
const BLOQUEIO_MS = 10 * 60_000

async function pedirArmazenamentoPersistente() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist()
  } catch {
    /* navegador sem suporte */
  }
}

export default function App() {
  const [cofre, setCofre] = useState<Cofre | null>(null)
  const [existe, setExiste] = useState<boolean | null>(null)
  const escondidoEm = useRef<number | null>(null)

  useEffect(() => {
    void Cofre.existe(arm).then(setExiste)
  }, [])

  useEffect(() => {
    const aoMudar = () => {
      if (document.visibilityState === 'hidden') escondidoEm.current = Date.now()
      else if (escondidoEm.current && Date.now() - escondidoEm.current > BLOQUEIO_MS) setCofre(null)
    }
    document.addEventListener('visibilitychange', aoMudar)
    return () => document.removeEventListener('visibilitychange', aoMudar)
  }, [])

  if (existe === null) return <div className="carregando">Abrindo…</div>

  if (!cofre) {
    return (
      <Entrada
        arm={arm}
        existe={existe}
        aoAbrir={(c) => {
          setCofre(c)
          setExiste(true)
          void pedirArmazenamentoPersistente()
        }}
        aoApagar={() => setExiste(false)}
      />
    )
  }

  return (
    <CofreContexto.Provider value={cofre}>
      <Painel cofre={cofre} aoBloquear={() => setCofre(null)} />
    </CofreContexto.Provider>
  )
}

function Painel({ cofre, aoBloquear }: { cofre: Cofre; aoBloquear: () => void }) {
  const rota = useRota()
  const topoRef = useRef<HTMLElement>(null)
  // As abas fixas ficam logo abaixo do topo, qualquer que seja a altura dele (texto ampliado, quebra de linha).
  useEffect(() => {
    const el = topoRef.current
    if (!el) return
    const ajustar = () => document.documentElement.style.setProperty('--altura-topo', `${el.offsetHeight}px`)
    ajustar()
    const observador = new ResizeObserver(ajustar)
    observador.observe(el)
    return () => observador.disconnect()
  }, [])
  const sync = useSincronizacaoAuto(cofre)
  useDiariosAuto(cofre)
  // Com o cofre aberto, um link de pareamento não serve aqui, mas a chave dele sai da barra de endereço.
  useLinkDePareamento()
  const [secao, id, aba] = rota.partes

  let conteudo
  if (secao === 'paciente' && id) conteudo = <PacienteDetalhe id={id} aba={aba} />
  else if (secao === 'agenda') conteudo = <Agenda />
  else if (secao === 'sincronizacao') conteudo = <Sincronizacao />
  else if (secao === 'financeiro') conteudo = <PaginaFinanceiro />
  else if (secao === 'importar') conteudo = <Importar key={rota.params.get('t') ?? 'inicial'} />
  else if (secao === 'sobre') conteudo = <Sobre />
  else if (secao === 'parear') conteudo = <p className="aviso">Este aparelho já tem um cofre. Para parear, abra o link num aparelho sem cofre.</p>
  else conteudo = <Pacientes />

  const rotuloSync = !sync.relay ? 'Sem sincronização' : sync.rodando ? 'Sincronizando…' : sync.erro ? 'Erro ao sincronizar' : 'Sincronizado'
  const rotuloSyncCurto = !sync.relay ? 'Local' : sync.rodando ? 'Sincronizando…' : sync.erro ? 'Erro' : 'Sincronizado'

  return (
    <SyncContexto.Provider value={sync}>
      <header className="topo" ref={topoRef}>
        <button type="button" className="marca" onClick={() => ir('/')}>
          Anotador
        </button>
        <nav className="topo-nav">
          <button type="button" className={secao === 'agenda' ? 'botao-secundario topo-secao topo-ativo' : 'botao-secundario topo-secao'} aria-current={secao === 'agenda' ? 'page' : undefined} onClick={() => ir('/agenda')}>
            Agenda
          </button>
          <button type="button" className={`botao-secundario botao-financeiro${secao === 'financeiro' ? ' ativo' : ''}`} onClick={() => ir('/financeiro')} aria-current={secao === 'financeiro' ? 'page' : undefined}>
            {/* Sem aria-label: o nome lido ("R$ Financeiro") contém o texto visível (WCAG 2.5.3). */}
            <span className="icone-financeiro">R$</span>
            <span className="texto-financeiro">Financeiro</span>
          </button>
          <button
            type="button"
            className={`indicador-sync ${sync.erro ? 'com-erro' : sync.relay && !sync.rodando ? 'sincronizado' : ''}`}
            onClick={() => ir('/sincronizacao')}
            title={sync.erro ?? undefined}
            aria-label={rotuloSync}
          >
            <span className="ponto-sync" aria-hidden="true" />
            <span className="texto-sync">
              <span className="rotulo-sync-longo">{rotuloSync}</span>
              <span className="rotulo-sync-curto">{rotuloSyncCurto}</span>
            </span>
          </button>
          <button type="button" className="botao-secundario" onClick={aoBloquear} aria-label="Bloquear">
            <svg className="icone-cadeado" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M7 10V7a5 5 0 0 1 10 0v3h1.5v11h-13V10H7Zm2 0h6V7a3 3 0 0 0-6 0v3Z" />
            </svg>
            <span className="texto-bloquear">Bloquear</span>
          </button>
        </nav>
      </header>
      <main className="conteudo">{conteudo}</main>
      <footer className="rodape-app">
        <button type="button" className="botao-link" onClick={() => ir('/sobre')}>
          Sobre o Anotador
        </button>
        <span aria-hidden="true"> · </span>
        <span>Software livre (AGPLv3), sem garantia</span>
        <span aria-hidden="true"> · </span>
        <a href={URL_CODIGO} target="_blank" rel="noopener noreferrer">
          Código-fonte
        </a>
      </footer>
    </SyncContexto.Provider>
  )
}
