// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { SINTOMAS_CICLO, type SintomaCiclo } from '../convite/tipos'
import { analisarSintomasCiclo, resumoTdpm } from '../domain/diarioPaciente'
import { ROTULO_DIMENSAO, type AnalisePreMenstrual, type Dimensao } from '../domain/premenstrual'
import type { Menstruacao, RegistroDiario } from '../domain/tipos'
import { Dia, Secao } from './comum'

const fmt = (v: number | null) => (v === null ? '—' : v.toFixed(1).replace('.', ','))
const CURTO = Object.fromEntries(SINTOMAS_CICLO.map((s) => [s.id, s.curto])) as Record<SintomaCiclo, string>
const rotulo = (i: Dimensao | SintomaCiclo) => (i in CURTO ? CURTO[i as SintomaCiclo] : ROTULO_DIMENSAO[i as Dimensao])
/** Ciclos mostrados na tabela: os mais recentes, para caber no celular com rolagem curta. */
const CICLOS_NA_TABELA = 4

/**
 * Os 9 sintomas do ciclo que a paciente marca no diário, na mesma comparação de semanas da tabela do
 * C-PASS adaptado, e um resumo do que o DSM-5 pede para TDPM. Sinaliza, não diagnostica.
 */
export function SintomasDoCiclo({ menstruacoes, registros, humor }: { menstruacoes: Menstruacao[]; registros: RegistroDiario[]; humor: AnalisePreMenstrual }) {
  const a = analisarSintomasCiclo(menstruacoes, registros)
  if (!a || a.ciclos.length === 0) return null
  const ciclos = a.ciclos.slice(-CICLOS_NA_TABELA).reverse()
  const resumo = resumoTdpm(humor, a)
  return (
    <Secao titulo="Sintomas do ciclo: semana pré × pós-menstrual (relato da paciente)">
      <p className="txt-fraco nota">
        Mesma comparação da tabela acima, com os sintomas marcados no diário de 0 (nada) a 3 (forte). Um dia sem resposta não conta como zero. {a.ciclosAvaliaveis} de{' '}
        {a.ciclos.length} ciclos têm registros suficientes (3 dias em cada semana).
      </p>
      {a.ciclosAvaliaveis === 0 && (
        <p>Ainda não dá para comparar: faltam dias com os sintomas marcados na semana antes e na semana depois da menstruação.</p>
      )}
      {a.ciclosAvaliaveis > 0 && (
        <p>
          {resumo.itens.length
            ? `Piora antes da menstruação em 2 ou mais ciclos: ${resumo.itens.map(rotulo).join(', ')} (${resumo.itens.length} ${resumo.itens.length === 1 ? 'item' : 'itens'}). Prejuízo na rotina: ${resumo.prejuizo ? 'sim' : 'não'}.`
            : 'Nenhum item piorou antes da menstruação em 2 ou mais ciclos.'}
        </p>
      )}
      {a.ciclosAvaliaveis > 0 && (
        <div className="tabela-rolagem" tabIndex={0} role="region" aria-label="Sintomas do ciclo por ciclo">
          <table className="tabela">
            <thead>
              <tr>
                <th>Sintoma</th>
                {ciclos.map((c) => (
                  <th key={c.inicioCiclo}>
                    <Dia dia={c.inicioCiclo} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SINTOMAS_CICLO.map((s) => (
                <tr key={s.id} className={a.dimensoesAlteradas.includes(s.id) ? 'linha-destaque' : undefined}>
                  <td>{s.curto}</td>
                  {ciclos.map((c) => {
                    const r = c.dimensoes[s.id]
                    return (
                      <td key={c.inicioCiclo}>
                        {r.dadosSuficientes ? `${fmt(r.mediaPre)} → ${fmt(r.mediaPos)}${r.alterado ? ' ▲' : ''}` : <span className="txt-fraco">poucos dados</span>}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="txt-fraco nota">
        Para TDPM, o DSM-5 pede 5 ou mais itens, com pelo menos um entre oscilação, irritação, tristeza e ansiedade, prejuízo, e confirmação em registro diário de 2
        ciclos. Isto é um sinal para avaliar, não um diagnóstico.
      </p>
    </Secao>
  )
}
