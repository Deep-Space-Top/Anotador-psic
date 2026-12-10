// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { carimbo, faltasNoPerfil } from '../../domain/documentos'
import type { Profissional } from '../../domain/tipos'
import { SeusDados } from '../financeiro/SeusDados'

/** Seus dados nos documentos: resumo do carimbo e, ao editar, o mesmo formulário de Seus dados do financeiro. */
export function PerfilProfissional({ profissional, abrir, aoFechar }: { profissional: Profissional | undefined; abrir: boolean; aoFechar: (aberto: boolean) => void }) {
  const faltas = faltasNoPerfil(profissional)

  if (abrir) {
    return (
      <div id="perfil-profissional" className="perfil-doc-form">
        <div className="perfil-doc-form-topo">
          <h3 className="titulo-form-doc">Seus dados nos documentos</h3>
          <button type="button" className="botao-link" onClick={() => aoFechar(false)}>
            Fechar
          </button>
        </div>
        <SeusDados aoSalvar={() => aoFechar(false)} />
      </div>
    )
  }

  return (
    <div className={faltas.length ? 'perfil-doc perfil-doc-incompleto' : 'perfil-doc'}>
      {faltas.length ? (
        <p>
          <strong>Faltam seus dados:</strong> {faltas.join(', ')}. Nome e CRP vão no carimbo de todo documento; a cidade, no local e data.
        </p>
      ) : (
        <p>
          <span className="txt-fraco">Carimbo:</span> {carimbo(profissional!).join(' · ')}
          {profissional?.cidade && <span className="txt-fraco"> · {profissional.cidade}</span>}
        </p>
      )}
      <button type="button" className={faltas.length ? 'botao' : 'botao-secundario'} onClick={() => aoFechar(true)}>
        {faltas.length ? 'Preencher seus dados' : 'Editar seus dados'}
      </button>
    </div>
  )
}
