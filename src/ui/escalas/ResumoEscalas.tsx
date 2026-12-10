// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { formatarDia } from '../../domain/datas'
import { ESCALAS, resumoEscalas } from '../../domain/escalas'
import { Secao } from '../comum'
import { useRegistros } from '../contexto'
import { ir } from '../rotas'
import './escalas.css'

/** Última pontuação de cada escala, no Resumo da paciente. Some quando nenhuma escala foi aplicada. */
export function ResumoEscalas({ pacienteId }: { pacienteId: string }) {
  const aplicacoes = useRegistros('escala', pacienteId).map((a) => a.dados)
  const ultimas = resumoEscalas(aplicacoes)
  if (ultimas.length === 0) return null
  return (
    <Secao
      titulo="Escalas"
      acao={
        <button type="button" className="botao-link" onClick={() => ir(`/paciente/${pacienteId}/escalas`)}>
          Ver escalas
        </button>
      }
    >
      <ul className="lista-simples">
        {ultimas.map((u) => (
          <li key={u.escala}>
            <strong>{u.sigla}</strong> {u.total === null ? 'incompleta' : `${u.total} de ${ESCALAS[u.escala].maximo} · ${u.faixa}`}{' '}
            <span className="txt-fraco">
              em {formatarDia(u.data)}
              {u.variacao !== null && ` · ${u.variacao > 0 ? '+' : ''}${u.variacao}`}
              {u.mudanca === 'piora' ? ' (piora confiável)' : u.mudanca === 'melhora' ? ' (melhora confiável)' : ''}
            </span>
            {u.risco && <span className="selo selo-risco selo-resumo">Risco: item 9</span>}
          </li>
        ))}
      </ul>
    </Secao>
  )
}
