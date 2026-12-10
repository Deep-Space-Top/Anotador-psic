import { useState } from 'react'
import { descreverSerie, ocorrencias, resumoPresenca, type Ocorrencia } from '../../domain/agenda'
import { hojeLocal, somarDias } from '../../domain/datas'
import { formatarWhatsApp, numeroWhatsApp } from '../../domain/lembrete'
import type { Paciente } from '../../domain/tipos'
import { Campo, Secao } from '../comum'
import { useCofre } from '../contexto'
import { ir } from '../rotas'
import { ItemOcorrencia } from './Agenda'
import { atualizada, useDadosAgenda, whatsappDaPaciente } from './dados'
import { FolhaOcorrencia } from './FolhaOcorrencia'
import { FormAgendar } from './FormAgendar'
import './agenda.css'

const DIAS_HISTORICO = 90
/** Abaixo disso a porcentagem de faltas engana mais do que informa (DESIGN.md: nunca inventar número). */
const MINIMO_TAXA = 5

function plural(n: number, um: string, varios: string) {
  return `${n} ${n === 1 ? um : varios}`
}

/** Bloco da agenda dentro da paciente: horário fixo, próximas sessões, presença e WhatsApp. */
export function AgendaPaciente({ pacienteId, paciente }: { pacienteId: string; paciente: Paciente }) {
  const cofre = useCofre()
  const dados = useDadosAgenda()
  const hoje = hojeLocal()
  const [aberta, setAberta] = useState<Ocorrencia | null>(null)
  const [agendando, setAgendando] = useState(false)
  const [editandoNumero, setEditandoNumero] = useState(false)
  const [erroNumero, setErroNumero] = useState<string | null>(null)

  const daPaciente = { ...dados, series: dados.series.filter((s) => s.dados.pacienteId === pacienteId), agendamentos: dados.agendamentos.filter((a) => a.dados.pacienteId === pacienteId) }
  const fixas = daPaciente.series.filter((s) => !s.dados.fim || s.dados.fim >= hoje)
  const proximas = ocorrencias(daPaciente, hoje, somarDias(hoje, 60))
    .filter((o) => o.situacao === 'marcada')
    .slice(0, 3)
  const passado = ocorrencias(daPaciente, somarDias(hoje, -DIAS_HISTORICO), hoje).filter((o) => o.situacao !== 'marcada')
  const resumo = resumoPresenca(passado)
  const ausencias = passado.filter((o) => o.situacao === 'falta' || o.situacao === 'cancelada' || o.situacao === 'pendente').reverse()
  const numero = whatsappDaPaciente(paciente)
  const numeroDoContato = !paciente.whatsapp && numero
  const temAlgo = daPaciente.series.length > 0 || daPaciente.agendamentos.length > 0

  const partesResumo = [
    resumo.realizadas > 0 ? plural(resumo.realizadas, 'realizada', 'realizadas') : null,
    resumo.faltas > 0 ? `${plural(resumo.faltas, 'falta', 'faltas')}${resumo.faltasCobradas > 0 ? ` (${resumo.faltasCobradas === resumo.faltas ? (resumo.faltas === 1 ? 'cobrada' : 'todas cobradas') : `${resumo.faltasCobradas} cobrada${resumo.faltasCobradas === 1 ? '' : 's'}`})` : ''}` : null,
    resumo.canceladasPaciente > 0 ? `${plural(resumo.canceladasPaciente, 'desmarcada', 'desmarcadas')} pela paciente` : null,
    resumo.canceladasProfissional > 0 ? `${plural(resumo.canceladasProfissional, 'desmarcada', 'desmarcadas')} por você` : null,
    resumo.semRegistro > 0 ? plural(resumo.semRegistro, 'sem registro', 'sem registro') : null,
  ].filter(Boolean)

  return (
    <Secao
      titulo="Agenda"
      acao={
        paciente.status === 'ativa' && (
          <button type="button" className="botao-secundario agenda-acao" onClick={() => setAgendando(true)}>
            Agendar
          </button>
        )
      }
    >
      {!temAlgo && <p className="vazio">Nenhum horário marcado. {paciente.status === 'ativa' ? 'Toque em Agendar para marcar um horário fixo ou uma sessão avulsa.' : ''}</p>}

      {fixas.length > 0 && (
        <p className="agenda-fixo">
          <span className="campo-rotulo">Horário fixo:</span>{' '}
          {fixas.map((s) => `${descreverSerie(s.dados)} (${s.dados.modalidade})`).join('; ')}
        </p>
      )}

      {proximas.length > 0 && (
        <div className="agenda-paciente-bloco">
          <span className="campo-rotulo">Próximas</span>
          <ul className="agenda-lista">
            {proximas.map((o) => (
              <li key={o.chave}>
                <ItemOcorrencia o={o} dados={dados} comData semNome aoAbrir={() => setAberta(o)} />
              </li>
            ))}
          </ul>
        </div>
      )}

      {temAlgo && (
        <p className="nota">
          <span className="campo-rotulo">Últimos {DIAS_HISTORICO} dias:</span>{' '}
          {partesResumo.length ? partesResumo.join(' · ') : 'sem sessões marcadas.'}
          {resumo.taxaFaltas !== null && resumo.faltas > 0 && resumo.realizadas + resumo.faltas >= MINIMO_TAXA && <span className="txt-fraco"> · {Math.round(resumo.taxaFaltas * 100)}% de faltas</span>}
        </p>
      )}

      {ausencias.length > 0 && (
        <details className="historico agenda-paciente-historico">
          <summary>Faltas, desmarcações e sessões sem registro</summary>
          <ul className="agenda-lista">
            {ausencias.map((o) => (
              <li key={o.chave}>
                <ItemOcorrencia o={o} dados={dados} comData semNome aoAbrir={() => setAberta(o)} />
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="agenda-whatsapp">
        {editandoNumero ? (
          <form
            className="linha-form"
            onSubmit={async (e) => {
              e.preventDefault()
              const texto = String(new FormData(e.currentTarget).get('numero') ?? '').trim()
              if (!texto) {
                const { whatsapp: _, ...semNumero } = paciente
                await cofre.salvar(semNumero, pacienteId)
                setEditandoNumero(false)
                return
              }
              const n = numeroWhatsApp(texto)
              if (!n) {
                setErroNumero('Não reconheci o número. Inclua o DDD, por exemplo (11) 98765-4321.')
                return
              }
              await cofre.salvar({ ...paciente, whatsapp: n }, pacienteId)
              setErroNumero(null)
              setEditandoNumero(false)
            }}
          >
            <Campo rotulo="WhatsApp para lembretes" dica="Com DDD. Deixe em branco para usar o contato da ficha.">
              <input name="numero" type="tel" inputMode="tel" autoComplete="off" defaultValue={numero ? formatarWhatsApp(numero) : ''} autoFocus />
            </Campo>
            <button type="button" className="botao-secundario" onClick={() => setEditandoNumero(false)}>
              Cancelar
            </button>
            <button className="botao">Salvar número</button>
            {erroNumero && <p className="erro">{erroNumero}</p>}
          </form>
        ) : (
          <p className="nota">
            <span className="campo-rotulo">WhatsApp para lembretes:</span>{' '}
            {numero ? (
              <>
                {formatarWhatsApp(numero)}
                {numeroDoContato && <span className="txt-fraco"> (lido do contato)</span>}
              </>
            ) : (
              <span className="txt-fraco">nenhum número</span>
            )}{' '}
            <button type="button" className="botao-link" onClick={() => setEditandoNumero(true)}>
              {numero ? 'Alterar número' : 'Adicionar número'}
            </button>
          </p>
        )}
      </div>

      {temAlgo && (
        <p className="nota agenda-voltar-semana">
          <button type="button" className="botao-link" onClick={() => ir('/agenda')}>
            Abrir a agenda da semana
          </button>
        </p>
      )}

      {aberta && <FolhaOcorrencia ocorrencia={atualizada(dados, aberta)} aoFechar={() => setAberta(null)} />}
      {agendando && <FormAgendar pacienteId={pacienteId} aoFechar={() => setAgendando(false)} />}
    </Secao>
  )
}
