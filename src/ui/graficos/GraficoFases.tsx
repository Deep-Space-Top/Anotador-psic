import { useMemo } from 'react'
import { ROTULO_FASE, segmentosDeFase } from '../../domain/ciclo'
import { somarDias, type DiaISO } from '../../domain/datas'
import { mediasPorFase } from '../../domain/humor'
import type { Menstruacao, RegistroDiario } from '../../domain/tipos'
import { Vazio } from '../comum'
import { estiloFase } from './cores'

type Campo = 'deprimido' | 'elevado' | 'irritavel' | 'ansioso' | 'horasSono'

/** Cada painel tem a sua escala: humor vai de 0 a 3, sono em horas. Nenhum painel divide eixo com outro. */
const PAINEIS: { campo: Campo; rotulo: string; max: number; unidade: string }[] = [
  { campo: 'deprimido', rotulo: 'Humor deprimido', max: 3, unidade: 'de 0 a 3' },
  { campo: 'elevado', rotulo: 'Humor elevado', max: 3, unidade: 'de 0 a 3' },
  { campo: 'irritavel', rotulo: 'Irritabilidade', max: 3, unidade: 'de 0 a 3' },
  { campo: 'ansioso', rotulo: 'Ansiedade', max: 3, unidade: 'de 0 a 3' },
  { campo: 'horasSono', rotulo: 'Sono', max: 10, unidade: 'horas por noite' },
]

const fmt = (v: number) => v.toFixed(1).replace('.', ',')

/** Média de cada campo em cada fase do ciclo, nos últimos 12 meses, em barras horizontais pequenas. */
export function GraficoFases({ registros, menstruacoes, hoje }: { registros: RegistroDiario[]; menstruacoes: Menstruacao[]; hoje: DiaISO }) {
  const medias = useMemo(() => {
    const de = somarDias(hoje, -365)
    return mediasPorFase(registros, segmentosDeFase(menstruacoes, de, hoje))
  }, [registros, menstruacoes, hoje])

  if (medias.length === 0) return <Vazio>Ainda não há registros diários suficientes para comparar as fases.</Vazio>

  return (
    <figure className="grafico">
      <div className="grade-fases">
        {PAINEIS.map((p) => (
          <div key={p.campo} className="painel-fase">
            <h4>{p.rotulo}</h4>
            {medias.map((m) => {
              const v = m[p.campo]
              const pct = v === null ? 0 : Math.min(100, (v / p.max) * 100)
              return (
                <div key={m.fase} className="barra-h">
                  <span className="barra-rotulo" title={ROTULO_FASE[m.fase]}>
                    {ROTULO_FASE[m.fase]} <span className="txt-fraco">({m.dias})</span>
                  </span>
                  <span className="barra-trilho" aria-hidden="true">
                    <span className="barra-preench" style={{ ...estiloFase(m.fase), width: `${pct}%` }} />
                  </span>
                  <span className="barra-valor">{v === null ? '—' : fmt(v)}</span>
                </div>
              )
            })}
            <p className="txt-fraco nota-painel">{p.unidade}</p>
          </div>
        ))}
      </div>
      <figcaption className="grafico-legenda">
        Média por fase nos últimos 12 meses. Entre parênteses, o número de dias registrados em cada fase. Quanto mais cheia a barra, maior a média.
      </figcaption>
    </figure>
  )
}
