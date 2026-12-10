// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useMemo } from 'react'
import { ROTULO_FASE, segmentosDeFase, type FaseOuIndeterminada } from '../../domain/ciclo'
import { somarDias, type DiaISO } from '../../domain/datas'
import { mediasPorFase, MIN_DIAS_PROPORCAO, proporcaoPorFase } from '../../domain/humor'
import type { Menstruacao, RegistroDiario } from '../../domain/tipos'
import { Vazio } from '../comum'
import { estiloFase } from './cores'

type Campo = 'deprimido' | 'elevado' | 'irritavel' | 'ansioso' | 'horasSono'

interface Painel {
  campo: Campo
  rotulo: string
  /** Humor: nível a partir do qual o dia conta (2 = moderado). Sono: horas abaixo das quais a noite conta. */
  limiar: number
}

const PAINEIS: Painel[] = [
  { campo: 'deprimido', rotulo: 'Dias com humor deprimido moderado ou grave', limiar: 2 },
  { campo: 'elevado', rotulo: 'Dias com humor elevado moderado ou grave', limiar: 2 },
  { campo: 'irritavel', rotulo: 'Dias com irritabilidade moderada ou grave', limiar: 2 },
  { campo: 'ansioso', rotulo: 'Dias com ansiedade moderada ou grave', limiar: 2 },
  { campo: 'horasSono', rotulo: 'Noites com menos de 6 h de sono', limiar: 6 },
]

const fmt = (v: number) => v.toFixed(1).replace('.', ',')
const semNumero = (v: number | null) => (v === null ? '—' : fmt(v))
const porcento = (p: number) => `${Math.round(p * 100)}%`
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

/**
 * Em cada fase, a proporção de dias com sintoma moderado ou grave (sono: noites com menos de 6 h).
 * Todos os painéis usam a mesma escala, de 0 a 100%. A média de 0 a 3 fica só na tabela.
 * O cálculo está em `src/domain/humor.ts`; aqui só se desenha.
 */
export function GraficoFases({ registros, menstruacoes, hoje }: { registros: RegistroDiario[]; menstruacoes: Menstruacao[]; hoje: DiaISO }) {
  const { segmentos, medias } = useMemo(() => {
    const segs = segmentosDeFase(menstruacoes, somarDias(hoje, -365), hoje)
    return { segmentos: segs, medias: mediasPorFase(registros, segs) }
  }, [registros, menstruacoes, hoje])

  const paineis = useMemo(
    () => PAINEIS.map((p) => ({ ...p, linhas: proporcaoPorFase(registros, segmentos, p.campo, p.limiar) })),
    [registros, segmentos],
  )

  if (medias.length === 0) return <Vazio>Ainda não há registros diários suficientes para comparar as fases.</Vazio>

  const mediaSono = (fase: FaseOuIndeterminada) => medias.find((m) => m.fase === fase)?.horasSono ?? null

  return (
    <figure className="grafico">
      <div className="grade-fases">
        {paineis.map((p) => {
          const valores = p.linhas.flatMap((l) => (l.proporcao === null ? [] : [l.proporcao]))
          const maior = valores.length >= 2 ? Math.max(...valores) : null
          const menor = valores.length >= 2 ? Math.min(...valores) : null
          return (
            <div key={p.campo} className="painel-fase">
              <h4>{p.rotulo}</h4>
              {p.linhas.map((l) => {
                const destaque = maior !== null && menor !== null && maior > menor && l.proporcao === maior
                const horas = p.campo === 'horasSono' ? mediaSono(l.fase) : null
                const unidade = p.campo === 'horasSono' ? 'noite' : 'dia'
                const detalhe = l.proporcao === null ? plural(l.dias, 'dia', 'dias') : `${l.comSintoma} de ${plural(l.dias, unidade, unidade === 'dia' ? 'dias' : 'noites')}`
                return (
                  <div key={l.fase} className={destaque ? 'barra-h destaque' : 'barra-h'}>
                    <span className="barra-rotulo" title={ROTULO_FASE[l.fase]}>
                      {ROTULO_FASE[l.fase]}
                      <small className="barra-detalhe">
                        {detalhe}
                        {horas !== null && ` · ${fmt(horas)} h por noite`}
                      </small>
                    </span>
                    {l.proporcao === null ? (
                      <span className="txt-fraco barra-poucos">poucos dados</span>
                    ) : (
                      <>
                        <span className="barra-trilho" aria-hidden="true">
                          <span className="barra-preench" style={{ ...estiloFase(l.fase), width: porcento(l.proporcao) }} />
                        </span>
                        <span className="barra-valor">{porcento(l.proporcao)}</span>
                      </>
                    )}
                  </div>
                )
              })}
              <p className="txt-fraco nota-painel">
                {p.campo === 'horasSono' ? 'Noites com menos de 6 h, em % das noites registradas' : 'Dias com nível 2 ou 3, em % dos dias registrados'}
              </p>
            </div>
          )
        })}
      </div>
      <figcaption className="grafico-legenda">
        Últimos 12 meses. Em cada fase, a parte dos dias com o sintoma em nível moderado ou grave. A fase com a maior proporção aparece em negrito. Fases com
        menos de {MIN_DIAS_PROPORCAO} dias mostram "poucos dados".
      </figcaption>
      <details className="ver-tabela">
        <summary>Ver tabela</summary>
        <p className="txt-fraco nota">Média de cada fase na escala 0 nada · 1 leve · 2 moderado · 3 grave. Sono em horas por noite.</p>
        <div className="tabela-rolagem" tabIndex={0} role="region" aria-label="Médias por fase, tabela com rolagem">
          <table className="tabela">
            <thead>
              <tr>
                <th>Fase</th>
                <th>Dias</th>
                <th>Deprimido</th>
                <th>Elevado</th>
                <th>Irritab.</th>
                <th>Ansied.</th>
                <th>Sono (h)</th>
              </tr>
            </thead>
            <tbody>
              {medias.map((m) => (
                <tr key={m.fase}>
                  <td>
                    <span className={`amostra fase-${m.fase}`} /> {ROTULO_FASE[m.fase]}
                  </td>
                  <td>{m.dias}</td>
                  <td>{semNumero(m.deprimido)}</td>
                  <td>{semNumero(m.elevado)}</td>
                  <td>{semNumero(m.irritavel)}</td>
                  <td>{semNumero(m.ansioso)}</td>
                  <td>{semNumero(m.horasSono)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  )
}
