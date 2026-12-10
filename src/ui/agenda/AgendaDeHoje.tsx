// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { ocorrencias } from '../../domain/agenda'
import { hojeLocal, somarDias } from '../../domain/datas'
import { ir } from '../rotas'
import { ItemOcorrencia } from './Agenda'
import { useDadosAgenda } from './dados'
import './agenda.css'

/** Faixa da lista de pacientes com as sessões de hoje e o caminho para a agenda (no celular, o topo não tem o botão). */
export function AgendaDeHoje() {
  const dados = useDadosAgenda()
  const hoje = hojeLocal()
  const usaAgenda = dados.series.length > 0 || dados.agendamentos.length > 0
  const deHoje = ocorrencias(dados, hoje, hoje).filter((o) => o.situacao !== 'cancelada')
  const pendentes = ocorrencias(dados, somarDias(hoje, -30), hoje).filter((o) => o.situacao === 'pendente').length
  const amanha = somarDias(hoje, 1)
  const semLembrete = ocorrencias(dados, amanha, amanha).filter((o) => o.situacao === 'marcada' && !o.registro?.lembreteEm).length

  if (!usaAgenda) {
    return (
      <p className="agenda-hoje-vazia">
        <button type="button" className="botao-secundario" onClick={() => ir('/agenda')}>
          Abrir agenda
        </button>
        <span className="txt-fraco">Horários fixos, faltas e lembretes pelo WhatsApp.</span>
      </p>
    )
  }

  const avisos = [
    pendentes > 0 ? (pendentes === 1 ? '1 sessão passada sem registro' : `${pendentes} sessões passadas sem registro`) : null,
    semLembrete > 0 ? (semLembrete === 1 ? '1 lembrete para amanhã por enviar' : `${semLembrete} lembretes para amanhã por enviar`) : null,
  ].filter(Boolean)

  return (
    <section className="agenda-hoje" aria-labelledby="titulo-hoje">
      <div className="agenda-hoje-topo">
        <h2 id="titulo-hoje">Hoje</h2>
        <button type="button" className="botao-secundario" onClick={() => ir('/agenda')}>
          Abrir agenda
        </button>
      </div>
      {deHoje.length === 0 ? (
        <p className="vazio">Nenhuma sessão marcada para hoje.</p>
      ) : (
        <ul className="agenda-lista">
          {deHoje.map((o) => (
            <li key={o.chave}>
              <ItemOcorrencia o={o} dados={dados} aoAbrir={() => ir(`/paciente/${o.pacienteId}/sessoes`)} />
            </li>
          ))}
        </ul>
      )}
      {avisos.length > 0 && <p className="nota aviso-texto">{avisos.join(' · ')}.</p>}
    </section>
  )
}
