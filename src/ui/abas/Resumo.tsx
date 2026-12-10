import { analisarPreMenstrual, ROTULO_DIMENSAO } from '../../domain/premenstrual'
import { detectarSinais, ROTULO_SINAL } from '../../domain/humor'
import { hojeLocal } from '../../domain/datas'
import type { Paciente } from '../../domain/tipos'
import { Dia, Secao, Vazio } from '../comum'
import { useRegistros } from '../contexto'
import { ir } from '../rotas'

/** dd/mm no ano corrente; dd/mm/aaaa nos outros, para a lista de sinais não repetir o ano. */
function dataCurta(dia: string, hoje: string): string {
  const [a, m, d] = dia.split('-')
  return a === hoje.slice(0, 4) ? `${d}/${m}` : `${d}/${m}/${a}`
}

export function Resumo({ pacienteId, paciente }: { pacienteId: string; paciente: Paciente }) {
  const medicacoes = useRegistros('medicacao', pacienteId)
  const sessoes = useRegistros('sessao', pacienteId)
  const diario = useRegistros('diario', pacienteId)
  const menstruacoes = useRegistros('menstruacao', pacienteId)
  const hoje = hojeLocal()

  const emUso = medicacoes.filter((m) => !m.dados.fim || m.dados.fim >= hoje)
  const sinais = detectarSinais(diario.map((d) => d.dados), hoje)
  const pm = paciente.acompanharCiclo ? analisarPreMenstrual(menstruacoes.map((m) => m.dados), diario.map((d) => d.dados)) : null
  const ultimas = [...sessoes].sort((a, b) => (a.dados.data < b.dados.data ? 1 : -1)).slice(0, 3)

  return (
    <div className="grade-resumo">
      <Secao titulo="Medicações em uso" acao={<button className="botao-link" onClick={() => ir(`/paciente/${pacienteId}/ficha`)}>Editar</button>}>
        {emUso.length === 0 ? (
          <Vazio>Nenhuma registrada.</Vazio>
        ) : (
          <ul className="lista-simples">
            {emUso.map((m) => (
              <li key={m.id}>
                <strong>{m.dados.nome}</strong> {m.dados.dose} {m.dados.frequencia && `· ${m.dados.frequencia}`}
                {m.dados.prescritor && <span className="txt-fraco"> · {m.dados.prescritor}</span>}
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <Secao titulo="Sinais para avaliar">
        {sinais.length === 0 && !pm?.padraoConsistente ? (
          <Vazio>Nenhum sinal nos registros diários.</Vazio>
        ) : (
          <ul className="lista-simples">
            {pm?.padraoConsistente && (
              <li>
                <strong>Padrão pré-menstrual consistente</strong> em {pm.ciclosAlterados} ciclos ({pm.dimensoesAlteradas.map((d) => ROTULO_DIMENSAO[d].toLowerCase()).join(', ')}).
                Vale investigar TDPM ou piora pré-menstrual de outro quadro.
              </li>
            )}
            {sinais.map((s, k) => (
              <li key={k}>
                <strong>{ROTULO_SINAL[s.tipo]}</strong>: {s.descricao} ({dataCurta(s.inicio, hoje)}
                {s.fim !== s.inicio && ` a ${dataCurta(s.fim, hoje)}`})
              </li>
            ))}
          </ul>
        )}
        <p className="txt-fraco nota">Sinais são padrões nos registros, não diagnósticos.</p>
      </Secao>

      <Secao titulo="Últimas sessões" acao={<button className="botao-link" onClick={() => ir(`/paciente/${pacienteId}/sessoes`)}>Todas</button>}>
        {ultimas.length === 0 ? (
          <Vazio>Nenhuma sessão registrada.</Vazio>
        ) : (
          <ul className="lista-simples">
            {ultimas.map((s) => (
              <li key={s.id}>
                <strong>
                  <Dia dia={s.dados.data} />
                </strong>{' '}
                {s.dados.resumo.slice(0, 160)}
                {s.dados.resumo.length > 160 && '…'}
              </li>
            ))}
          </ul>
        )}
      </Secao>

      {(paciente.demanda || paciente.objetivos) && (
        <Secao titulo="Demanda e objetivos">
          {paciente.demanda && <p>{paciente.demanda}</p>}
          {paciente.objetivos && <p className="txt-fraco">{paciente.objetivos}</p>}
        </Secao>
      )}
    </div>
  )
}
