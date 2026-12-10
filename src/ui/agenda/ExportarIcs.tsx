// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useState } from 'react'
import { ID_CONFIG_AGENDA, type ConfigAgenda } from '../../domain/agenda'
import { hojeLocal, somarDias } from '../../domain/datas'
import { gerarIcs, tituloEvento } from '../../domain/ics'
import { baixarArquivo } from '../comum'
import { useCofre } from '../contexto'
import { useConfigAgenda, useDadosAgenda } from './dados'
import { Dialogo } from './Dialogo'

const OPCOES: { valor: ConfigAgenda['nomeNoCalendario']; rotulo: string }[] = [
  { valor: 'iniciais', rotulo: 'Só as iniciais' },
  { valor: 'nome', rotulo: 'Nome completo' },
  { valor: 'generico', rotulo: 'Só "Sessão", sem nome' },
]

export function ExportarIcs({ pacienteId, aoFechar }: { pacienteId?: string; aoFechar: () => void }) {
  const cofre = useCofre()
  const config = useConfigAgenda()
  const dados = useDadosAgenda()
  const [modo, setModo] = useState(config.nomeNoCalendario)
  const exemplo = pacienteId ? dados.fichas.get(pacienteId) : { nome: 'Ana Paula Souza', status: 'ativa' as const }
  const series = dados.series.filter((s) => !pacienteId || s.dados.pacienteId === pacienteId)
  const agendamentos = dados.agendamentos.filter((a) => !pacienteId || a.dados.pacienteId === pacienteId)
  const vazio = series.length === 0 && agendamentos.length === 0

  return (
    <Dialogo titulo="Exportar para o calendário" aoFechar={aoFechar}>
      <div className="folha">
        <ol className="passos">
          <li>Baixe o arquivo .ics com os horários fixos e as sessões marcadas.</li>
          <li>Abra o arquivo no Calendário do iPhone ou no Outlook. No Google Agenda, use, no computador, Configurações › Importar e exportar.</li>
          <li>Depois de mudar a agenda, exporte de novo.</li>
        </ol>
        <fieldset className="grupo-opcoes">
          <legend className="campo-rotulo">O que aparece no título do evento</legend>
          {OPCOES.map((o) => (
            <label key={o.valor} className="opcao">
              <input type="radio" name="nomeNoCalendario" checked={modo === o.valor} onChange={() => setModo(o.valor)} /> {o.rotulo}
            </label>
          ))}
        </fieldset>
        <p className="txt-fraco nota">
          Exemplo: “{tituloEvento(exemplo, modo)}”. O arquivo sai sem a cifra do app e não leva nada clínico. Faltas não ficam marcadas no calendário (a sessão aparece como marcada); desmarcações somem.
        </p>
        {vazio && <p className="vazio">Nada agendado ainda.</p>}
        <div className="acoes">
          <button type="button" className="botao-secundario" onClick={aoFechar}>
            Cancelar
          </button>
          <button
            type="button"
            className="botao"
            disabled={vazio}
            onClick={async () => {
              if (modo !== config.nomeNoCalendario) await cofre.salvar({ ...config, nomeNoCalendario: modo }, ID_CONFIG_AGENDA)
              const ics = gerarIcs(series, agendamentos, dados.fichas, { nomeNoCalendario: modo, desde: somarDias(hojeLocal(), -30) })
              baixarArquivo(pacienteId ? `sessoes-${hojeLocal()}-paciente.ics` : `sessoes-${hojeLocal()}.ics`, ics, 'text/calendar;charset=utf-8')
              aoFechar()
            }}
          >
            Baixar arquivo .ics
          </button>
        </div>
      </div>
    </Dialogo>
  )
}
