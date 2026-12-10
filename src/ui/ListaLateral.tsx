// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useState } from 'react'
import { useRegistros } from './contexto'
import { nomeExibido } from './Pacientes'
import { nomeComparavel } from '../domain/medicacao'
import { irComAviso } from './textoNaoSalvo'

/**
 * Lista lateral de pacientes nas telas a partir de 1200 px (DESIGN.md, Navegação): troca de paciente sem
 * voltar à lista. Abaixo disso o CSS esconde a lista e a navegação segue pelo "← Pacientes".
 */
export function ListaLateral({ atual }: { atual: string }) {
  const pacientes = useRegistros('paciente')
  const [busca, setBusca] = useState('')
  const termo = nomeComparavel(busca)
  const lista = pacientes
    .filter((p) => p.dados.status === 'ativa' || p.id === atual)
    .filter((p) => !termo || nomeComparavel(`${p.dados.nome} ${p.dados.nomeSocial ?? ''}`).includes(termo))
    .sort((a, b) => nomeExibido(a.dados).localeCompare(nomeExibido(b.dados), 'pt-BR'))

  return (
    <aside className="lista-lateral" aria-label="Pacientes">
      <label className="lista-lateral-busca">
        <span className="so-leitor">Buscar paciente</span>
        <input type="search" placeholder="Buscar paciente" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </label>
      {lista.length === 0 ? (
        <p className="txt-fraco">Nenhuma paciente encontrada.</p>
      ) : (
        <ul>
          {lista.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className={p.id === atual ? 'lista-lateral-item ativo' : 'lista-lateral-item'}
                aria-current={p.id === atual ? 'page' : undefined}
                onClick={() => p.id !== atual && irComAviso(`/paciente/${p.id}`)}
              >
                {nomeExibido(p.dados)}
                {p.dados.status === 'encerrada' && <span className="txt-fraco"> (encerrada)</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </aside>
  )
}
