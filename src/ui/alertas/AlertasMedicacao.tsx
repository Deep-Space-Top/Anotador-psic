// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { avaliarAlertas, emUso, suspensasRecentes } from '../../domain/alertasMedicacao'
import { hojeLocal } from '../../domain/datas'
import { detectarSinais } from '../../domain/humor'
import type { Paciente } from '../../domain/tipos'
import { Secao } from '../comum'
import { useCofre, useRegistros } from '../contexto'
import './alertas.css'

export const AVISO_ALERTAS =
  'Guia de apoio para lembrar interações conhecidas entre medicação e fase reprodutiva. Não substitui a avaliação de quem prescreve nem a bula, e não indica dose nem conduta. A lista é curta e reconhece a medicação pelo nome digitado: não ver alerta não quer dizer que não haja interação.'

const TIPOS_ELEVACAO = new Set(['hipomania', 'mania', 'misto'])

/**
 * Alertas que cruzam a medicação em uso com a fase reprodutiva. Só aparece quando há algo a dizer
 * (um alerta, ou a pergunta do histórico para gestante e pós-parto). Sinalizar, não diagnosticar.
 */
export function AlertasMedicacao({ pacienteId, paciente }: { pacienteId: string; paciente: Paciente }) {
  const cofre = useCofre()
  const medicacoes = useRegistros('medicacao', pacienteId).map((m) => m.dados)
  const diario = useRegistros('diario', pacienteId).map((d) => d.dados)
  const hoje = hojeLocal()
  const humorElevado = detectarSinais(diario, hoje).some((s) => TIPOS_ELEVACAO.has(s.tipo))
  const { alertas, perguntarHistorico } = avaliarAlertas({ paciente, medicacoes: emUso(medicacoes, hoje), suspensas: suspensasRecentes(medicacoes, hoje), hoje, humorElevadoNosRegistros: humorElevado })

  if (alertas.length === 0 && !perguntarHistorico) return null

  const responder = (valor: boolean) => cofre.salvar({ ...paciente, historicoHumorElevado: valor }, pacienteId)

  return (
    <Secao titulo="Medicação e fase reprodutiva">
      <p className="txt-fraco nota alerta-med-aviso">{AVISO_ALERTAS}</p>
      {perguntarHistorico && (
        <div className="pergunta-historico">
          <p>
            {paciente.situacaoReprodutiva === 'gestante' ? 'Gestante' : 'Pós-parto'}: há histórico de transtorno bipolar, mania ou hipomania, ou psicose pós-parto?
          </p>
          <div className="acoes-pergunta">
            <button type="button" className="botao-secundario" onClick={() => responder(true)}>
              Sim, há histórico
            </button>
            <button type="button" className="botao-secundario" onClick={() => responder(false)}>
              Não há
            </button>
          </div>
        </div>
      )}
      <ul className="lista-alertas-med">
        {alertas.map((a) => (
          <li key={a.regra.id} className={`alerta-med alerta-med-${a.importancia}`}>
            <p className="alerta-med-titulo">
              <span className="alerta-med-rotulo">{a.importancia === 'alta' ? 'Levar a quem prescreve' : 'Para conferir'}</span>
              <strong>{a.regra.titulo}</strong>
            </p>
            <p className="alerta-med-resumo">{a.resumo}</p>
            <details className="alerta-med-detalhes">
              <summary>Ver detalhes</summary>
              {a.medicacoes.length > 0 && <p className="txt-fraco alerta-med-meds">Em uso: {a.medicacoes.join(', ')}</p>}
              <p>{a.texto}</p>
              {a.nota && <p className="txt-fraco nota">{a.nota}</p>}
              <p className="alerta-med-fontes">
                Fonte:{' '}
                {a.regra.fontes.map((f, k) => (
                  <span key={f.url}>
                    {k > 0 && '; '}
                    <a href={f.url} target="_blank" rel="noreferrer noopener">
                      {f.rotulo}
                    </a>
                  </span>
                ))}
              </p>
            </details>
          </li>
        ))}
      </ul>
      {paciente.historicoHumorElevado !== undefined && (paciente.situacaoReprodutiva === 'gestante' || paciente.situacaoReprodutiva === 'pos-parto') && (
        <p className="txt-fraco nota">
          Histórico de humor elevado: {paciente.historicoHumorElevado ? 'sim' : 'não'}.{' '}
          <button type="button" className="botao-link" onClick={() => cofre.salvar({ ...paciente, historicoHumorElevado: undefined }, pacienteId)}>
            Mudar resposta
          </button>
        </p>
      )}
    </Secao>
  )
}
