// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useMemo, useState } from 'react'
import { somarDias, type DiaISO } from '../../domain/datas'
import type { RegistroDiario } from '../../domain/tipos'
import { FAIXAS_SONO, matrizSonoHumor, ROTULO_CAMPO, type CampoNivel } from '../../domain/visoes'
import { Vazio } from '../comum'
import { corIntensidade } from './cores'
import { EscalaIntensidade } from './Legendas'

const NIVEIS = ['Nada', 'Leve', 'Moderado', 'Grave']

interface Props {
  registros: RegistroDiario[]
  hoje: DiaISO
  dias: number
}

/**
 * Matriz de contagem: horas de sono da noite de um lado, nível de humor do dia do outro.
 * Mostra associação entre registros do mesmo dia, não causa.
 */
export function GraficoSonoHumor({ registros, hoje, dias }: Props) {
  const [campo, setCampo] = useState<CampoNivel>('deprimido')
  const de = somarDias(hoje, -(dias - 1))
  const matriz = useMemo(() => matrizSonoHumor(registros, campo, de, hoje), [registros, campo, de, hoje])

  return (
    <figure className="grafico">
      <div className="grafico-topo">
        <label className="seletor-compacto">
          <span className="txt-fraco">Humor</span>
          <select value={campo} onChange={(e) => setCampo(e.target.value as CampoNivel)}>
            {(Object.keys(ROTULO_CAMPO) as CampoNivel[]).map((c) => (
              <option key={c} value={c}>
                {ROTULO_CAMPO[c]}
              </option>
            ))}
          </select>
        </label>
        <span className="txt-fraco">
          {matriz.total} {matriz.total === 1 ? 'dia' : 'dias'} com sono e {ROTULO_CAMPO[campo].toLowerCase()} registrados
        </span>
      </div>

      {matriz.total === 0 ? (
        <Vazio>Nenhum dia com sono e humor informados neste período.</Vazio>
      ) : (
        <div className="tabela-rolagem" tabIndex={0} role="region" aria-label="Sono e humor, matriz com rolagem">
          <table className="matriz">
            <caption className="sr-only">
              Dias por nível de {ROTULO_CAMPO[campo].toLowerCase()} e horas de sono, últimos {dias} dias
            </caption>
            <thead>
              <tr>
                <th scope="col">Humor</th>
                {FAIXAS_SONO.map((f) => (
                  <th key={f.rotulo} scope="col">
                    {f.rotulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[3, 2, 1, 0].map((nivel) => (
                <tr key={nivel}>
                  <th scope="row">{NIVEIS[nivel]}</th>
                  {matriz.contagem[nivel].map((n, j) => (
                    <td
                      key={j}
                      className={`matriz-celula${n === 0 ? ' matriz-vazia' : ''}`}
                      style={n === 0 ? undefined : { background: corIntensidade(0.1 + (n / matriz.maximo) * 0.52) }}
                      title={`${n} ${n === 1 ? 'dia' : 'dias'}: ${ROTULO_CAMPO[campo].toLowerCase()} ${NIVEIS[nivel].toLowerCase()}, sono ${FAIXAS_SONO[j].rotulo}`}
                    >
                      {n}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <figcaption className="grafico-legenda legenda">
        <EscalaIntensidade passos={[0.1, 0.4, 0.62]} rotulos={['poucos dias', 'alguns', 'muitos']} />
        <span className="txt-fraco">Associação entre registros do mesmo dia; não indica causa.</span>
      </figcaption>
    </figure>
  )
}
