// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { ocorrencias, quandoFalado } from '../../domain/agenda'
import { formatarDia, hojeLocal, somarDias } from '../../domain/datas'
import { sessoesPendentes } from '../../domain/financeiro'
import type { NivelRisco } from '../../domain/tipos'
import { useDadosAgenda } from '../agenda/dados'
import { useRegistros } from '../contexto'
import { useCobraveis, useSituacao } from '../financeiro/dados'
import { ir } from '../rotas'

const ROTULO_RISCO: Record<Exclude<NivelRisco, 'nao-avaliado'>, string> = {
  ausente: 'ausente',
  baixo: 'baixo',
  moderado: 'moderado',
  alto: 'alto',
}

/** Janela das sessões da agenda sem registro que viram pendência (a mesma da faixa da agenda). */
const DIAS_PENDENCIA = 90

function plural(n: number, um: string, varios: string) {
  return `${n} ${n === 1 ? um : varios}`
}

/**
 * Topo do Resumo: o que a profissional precisa ver antes de começar a sessão. Só mostra o que existe nos
 * registros (DESIGN.md, regras clínicas): última avaliação de risco, o que ficou combinado na última sessão
 * e o que está pendente. Nada aqui é calculado além de contagens.
 */
export function ParaEstaSessao({ pacienteId }: { pacienteId: string }) {
  const hoje = hojeLocal()
  const sessoes = useRegistros('sessao', pacienteId)
  const cobraveis = useCobraveis(pacienteId)
  const situacao = useSituacao(pacienteId)
  const dados = useDadosAgenda()

  const ordenadas = [...sessoes].sort((a, b) => b.dados.data.localeCompare(a.dados.data) || b.id.localeCompare(a.id))
  const ultima = ordenadas[0]?.dados
  const ultimaComRisco = ordenadas.find((s) => s.dados.risco !== 'nao-avaliado')?.dados

  const daPaciente = {
    ...dados,
    series: dados.series.filter((s) => s.dados.pacienteId === pacienteId),
    agendamentos: dados.agendamentos.filter((a) => a.dados.pacienteId === pacienteId),
  }
  const semRegistro = ocorrencias(daPaciente, somarDias(hoje, -DIAS_PENDENCIA), hoje).filter((o) => o.situacao === 'pendente').length
  const proxima = ocorrencias(daPaciente, hoje, somarDias(hoje, 60)).find((o) => o.situacao === 'marcada')
  const naoPagas = sessoesPendentes(cobraveis, situacao).length

  const pendencias = [
    semRegistro > 0 && { chave: 'agenda', texto: `${plural(semRegistro, 'sessão passada', 'sessões passadas')} da agenda sem registro`, acao: 'Ver agenda', rota: `/agenda` },
    naoPagas > 0 && { chave: 'pag', texto: `${plural(naoPagas, 'sessão não paga', 'sessões não pagas')}`, acao: 'Ver pagamentos', rota: `/paciente/${pacienteId}/pagamentos` },
  ].filter((x): x is { chave: string; texto: string; acao: string; rota: string } => !!x)

  if (!ultima && pendencias.length === 0 && !proxima) return null

  const riscoAlto = ultimaComRisco && (ultimaComRisco.risco === 'moderado' || ultimaComRisco.risco === 'alto')

  return (
    <section className="secao para-esta-sessao" aria-labelledby="titulo-para-esta-sessao">
      <header className="secao-topo">
        <h2 id="titulo-para-esta-sessao">Para esta sessão</h2>
      </header>
      <dl className="pes-lista">
        {ultimaComRisco && ultimaComRisco.risco !== 'nao-avaliado' && (
          <div className={riscoAlto ? 'pes-item pes-risco' : 'pes-item'}>
            <dt>Risco</dt>
            <dd>
              {riscoAlto && <strong>{ROTULO_RISCO[ultimaComRisco.risco]}</strong>}
              {!riscoAlto && ROTULO_RISCO[ultimaComRisco.risco]}
              <span className="txt-fraco"> · avaliado em {formatarDia(ultimaComRisco.data)}</span>
            </dd>
          </div>
        )}
        {ultima && (
          <div className="pes-item">
            <dt>Última sessão</dt>
            <dd>
              <span className="txt-fraco">{formatarDia(ultima.data)}. </span>
              {ultima.plano ? (
                <>
                  <span className="pes-rotulo-plano">Plano: </span>
                  {ultima.plano}
                </>
              ) : (
                <>
                  {ultima.resumo.slice(0, 200)}
                  {ultima.resumo.length > 200 && '…'}
                </>
              )}
            </dd>
          </div>
        )}
        {proxima && (
          <div className="pes-item">
            <dt>Próxima na agenda</dt>
            <dd>{quandoFalado(proxima.data, proxima.hora, hoje)}</dd>
          </div>
        )}
        {pendencias.length > 0 && (
          <div className="pes-item">
            <dt>Pendências</dt>
            <dd>
              <ul className="pes-pendencias">
                {pendencias.map((p) => (
                  <li key={p.chave}>
                    {p.texto}
                    {' · '}
                    <button type="button" className="botao-link" onClick={() => ir(p.rota)}>
                      {p.acao}
                    </button>
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        )}
      </dl>
    </section>
  )
}
