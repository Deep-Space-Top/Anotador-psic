// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useMemo, useState } from 'react'
import { segmentosDeFase, type FaseOuIndeterminada } from '../../domain/ciclo'
import { diferencaDias, formatarDia, somarDias, type DiaISO } from '../../domain/datas'
import {
  composicaoJanela,
  DIAS_JANELA,
  ESCALAS,
  janelaDeRecordacao,
  metadeDaJanela,
  ORDEM_ESCALAS,
  ROTULO_METADE,
  serieEscala,
  type IdEscala,
  type PontoEscala,
} from '../../domain/escalas'
import type { AplicacaoEscala, Menstruacao } from '../../domain/tipos'
import { LegendaFases } from '../graficos/Legendas'
import { useLargura } from '../graficos/useLargura'

interface Props {
  aplicacoes: AplicacaoEscala[]
  menstruacoes: Menstruacao[]
  hoje: DiaISO
  mostrarFases: boolean
  /** Desde quando a situação atual (ciclando) vale: antes disso, sem fases (sangramento de pausa não é ciclo). */
  inicioCiclo?: DiaISO
}

const PERIODOS = [
  { dias: 0, rotulo: 'Tudo' },
  { dias: 180, rotulo: '6 meses' },
  { dias: 365, rotulo: '12 meses' },
]

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const ORDEM_FASES: FaseOuIndeterminada[] = ['menstrual', 'folicular', 'ovulatoria', 'lutea', 'premenstrual', 'indeterminada']

const ESQ = 30
const DIR_ESTREITO = 12
const DIR_COM_FAIXAS = 92
/** Largura a partir da qual os nomes das faixas de gravidade aparecem à direita dos painéis. */
const LARGURA_ROTULOS = 560
const TITULO = 18
const ALTURA_PAINEL = 96
const ENTRE = 16
const ALTURA_FASE = 12

const sinal = (v: number) => (v > 0 ? `+${v}` : `${v}`)

function ancoraDica(fracao: number): string {
  if (fracao > 0.6) return 'translateX(calc(-100% + 14px))'
  if (fracao < 0.2) return 'translateX(-14px)'
  return 'translateX(-50%)'
}

/**
 * Pontuação do PHQ-9 e do GAD-7 ao longo do tempo, um painel (e um eixo) por escala, com a faixa de fases
 * do ciclo embaixo. Cada escala pergunta sobre as 2 últimas semanas: ao focar um ponto, a janela aparece
 * sobre a faixa de fases, e a dica diz que metade do ciclo ela cobriu.
 */
export function GraficoEscalas({ aplicacoes, menstruacoes, hoje, mostrarFases, inicioCiclo }: Props) {
  const [periodo, setPeriodo] = useState(0)
  const [tabela, setTabela] = useState(false)
  const [foco, setFoco] = useState<{ escala: IdEscala; i: number } | null>(null)
  const [ref, largura] = useLargura<HTMLDivElement>(720)

  const primeira = aplicacoes.reduce<DiaISO | null>((m, a) => (m === null || a.data < m ? a.data : m), null)
  // "Tudo" mostra desde 2 semanas antes da primeira aplicação, com no mínimo 90 dias.
  const minimo = somarDias(hoje, -89)
  const desdePrimeira = primeira ? somarDias(primeira, -DIAS_JANELA) : minimo
  const de = periodo ? somarDias(hoje, -(periodo - 1)) : desdePrimeira < minimo ? desdePrimeira : minimo
  const nDias = diferencaDias(hoje, de) + 1

  // A faixa começa 2 semanas antes, para a janela da primeira aplicação do período ter fase.
  const inicioFases = inicioCiclo && inicioCiclo > somarDias(de, -DIAS_JANELA) ? inicioCiclo : somarDias(de, -DIAS_JANELA)
  const segmentos = mostrarFases ? segmentosDeFase(menstruacoes, inicioFases, hoje) : []
  const series = useMemo(
    () =>
      ORDEM_ESCALAS.map((id) => ({ id, pontos: serieEscala(aplicacoes, id) })).filter((s) => s.pontos.length > 0),
    [aplicacoes],
  )
  const visiveis = series.map((s) => ({ ...s, pontos: s.pontos.filter((p) => p.data >= de && p.data <= hoje) }))

  const W = Math.max(280, largura)
  const comRotulos = W >= LARGURA_ROTULOS
  const DIR = comRotulos ? DIR_COM_FAIXAS : DIR_ESTREITO
  const dw = (W - ESQ - DIR) / nDias
  const X = (d: DiaISO) => ESQ + (diferencaDias(d, de) + 0.5) * dw
  const topoPainel = (k: number) => k * (TITULO + ALTURA_PAINEL + ENTRE) + TITULO
  const yFase = visiveis.length * (TITULO + ALTURA_PAINEL + ENTRE) + (mostrarFases ? TITULO : 0)
  const yEixo = yFase + (mostrarFases ? ALTURA_FASE + 18 : 4)
  const H = yEixo + 6

  const ticks: { x: number; rotulo: string }[] = []
  {
    const [a, m] = de.split('-').map(Number)
    let ano = a
    let mes = m
    let ultimoX = -Infinity
    for (;;) {
      mes++
      if (mes > 12) {
        mes = 1
        ano++
      }
      const dia = `${ano}-${String(mes).padStart(2, '0')}-01`
      if (dia > hoje) break
      const x = X(dia)
      if (x - ultimoX < 40) continue
      ticks.push({ x, rotulo: mes === 1 || nDias > 400 ? `${MESES[mes - 1]}/${String(ano).slice(2)}` : MESES[mes - 1] })
      ultimoX = x
    }
  }

  const pontoFoco: PontoEscala | undefined = foco ? visiveis.find((s) => s.id === foco.escala)?.pontos[foco.i] : undefined
  const comp = pontoFoco && mostrarFases ? composicaoJanela(pontoFoco.data, segmentos) : null
  const metadeFoco = comp ? metadeDaJanela(comp) : null
  const janela = pontoFoco ? janelaDeRecordacao(pontoFoco.data) : null
  const fasesPresentes = ORDEM_FASES.filter((f) => segmentos.some((s) => s.fase === f && s.fim >= de))
  const algumRisco = visiveis.some((s) => s.pontos.some((p) => p.risco))

  if (series.length === 0) return null

  const linhasTabela = visiveis
    .flatMap((s) => s.pontos.map((p) => ({ s: s.id, p })))
    .sort((a, b) => (a.p.data < b.p.data ? 1 : a.p.data > b.p.data ? -1 : 0))

  return (
    <figure className="grafico grafico-escalas">
      <div className="grafico-topo">
        <div className="seletor-visoes" role="group" aria-label="Período">
          {PERIODOS.map((p) => (
            <button key={p.dias} type="button" className="visao-botao" aria-pressed={periodo === p.dias} onClick={() => setPeriodo(p.dias)}>
              {p.rotulo}
            </button>
          ))}
        </div>
        <button type="button" className="botao-link" onClick={() => setTabela((t) => !t)}>
          {tabela ? 'Ver gráfico' : 'Ver tabela'}
        </button>
      </div>

      {tabela ? (
        <div className="tabela-rolagem" tabIndex={0} role="region" aria-label="Tabela das aplicações">
          <table className="tabela">
            <thead>
              <tr>
                <th>Data</th>
                <th>Escala</th>
                <th>Total</th>
                <th>Faixa</th>
                <th>Variação</th>
                {mostrarFases && <th>2 semanas avaliadas</th>}
                <th>Item 9</th>
              </tr>
            </thead>
            <tbody>
              {linhasTabela.map(({ s, p }) => (
                <tr key={`${s}-${p.data}-${p.aplicacao.respostas.join('')}`}>
                  <td>{formatarDia(p.data)}</td>
                  <td>{ESCALAS[s].sigla}</td>
                  <td>{p.total === null ? 'incompleta' : `${p.total} de ${ESCALAS[s].maximo}`}</td>
                  <td>{p.faixa?.rotulo ?? '—'}</td>
                  <td>{p.variacao === null ? '—' : `${sinal(p.variacao)}${p.mudanca === 'estavel' ? '' : p.mudanca === 'piora' ? ' (piora confiável)' : ' (melhora confiável)'}`}</td>
                  {mostrarFases && <td>{ROTULO_METADE[metadeDaJanela(composicaoJanela(p.data, segmentos))]}</td>}
                  <td>{s === 'phq9' ? (p.valorItemRisco ?? '—') : 'não se aplica'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {linhasTabela.length === 0 && <p className="vazio">Nenhuma aplicação neste período.</p>}
        </div>
      ) : (
        <div className="grafico-area-escalas" ref={ref} onPointerLeave={() => setFoco(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Pontuação das escalas desde ${formatarDia(de)}${mostrarFases ? ', sobre as fases do ciclo' : ''}`} className="grafico-svg">
            {visiveis.map((s, k) => {
              const def = ESCALAS[s.id]
              const topo = topoPainel(k)
              const base = topo + ALTURA_PAINEL
              const Y = (v: number) => base - (v / def.maximo) * ALTURA_PAINEL
              const completos = s.pontos.filter((p) => p.total !== null)
              const caminho = completos.map((p, j) => `${j ? 'L' : 'M'}${X(p.data).toFixed(1)} ${Y(p.total!).toFixed(1)}`).join('')
              return (
                <g key={s.id}>
                  <text x={4} y={topo - 6} className="txt-forte">
                    {def.sigla}
                  </text>
                  <text x={4 + def.sigla.length * 8 + 6} y={topo - 6} className="txt-fraco">
                    de 0 a {def.maximo}
                  </text>
                  {/* Faixas de gravidade sombreadas, mais escuras quanto mais grave, com o nome à direita (telas largas). */}
                  {def.faixas.map((f, j) => {
                    const teto = j + 1 < def.faixas.length ? def.faixas[j + 1].minimo : def.maximo
                    const y0 = Y(teto)
                    const y1 = Y(f.minimo)
                    return (
                      <g key={`faixa-${f.minimo}`}>
                        {j > 0 && <rect x={ESQ} y={y0} width={W - DIR - ESQ} height={y1 - y0} className="faixa-gravidade" fillOpacity={0.035 * j} />}
                        {comRotulos && (
                          <text x={W - DIR + 6} y={(y0 + y1) / 2 + 4} className="txt-fraco rotulo-faixa">
                            {f.rotulo.replace('moderadamente grave', 'mod. grave')}
                          </text>
                        )}
                      </g>
                    )
                  })}
                  {def.faixas.slice(1).map((f) => (
                    <g key={f.minimo}>
                      <line x1={ESQ} x2={W - DIR} y1={Y(f.minimo)} y2={Y(f.minimo)} className="grade" />
                      <text x={ESQ - 5} y={Y(f.minimo) + 4} textAnchor="end" className="txt-fraco">
                        {f.minimo}
                      </text>
                    </g>
                  ))}
                  <line x1={ESQ} x2={W - DIR} y1={base} y2={base} className="eixo" />
                  <text x={ESQ - 5} y={base + 4} textAnchor="end" className="txt-fraco">
                    0
                  </text>
                  {foco?.escala === s.id && pontoFoco && <line x1={X(pontoFoco.data)} x2={X(pontoFoco.data)} y1={topo} y2={base} className="linha-foco" />}
                  {caminho && <path d={caminho} className="linha-escala" />}
                  {s.pontos.map((p, i) =>
                    p.total === null ? null : (
                      <g key={i}>
                        <circle cx={X(p.data)} cy={Y(p.total)} r={foco?.escala === s.id && foco.i === i ? 6 : 4.5} className={p.risco ? 'ponto-escala ponto-risco' : 'ponto-escala'} />
                        {p.risco && (
                          <text x={X(p.data)} y={Y(p.total) - 9} textAnchor="middle" className="marca-risco">
                            !
                          </text>
                        )}
                      </g>
                    ),
                  )}
                  {/* Alvos de toque maiores que os pontos */}
                  {s.pontos.map((p, i) => (
                    <rect
                      key={`alvo-${i}`}
                      x={X(p.data) - 14}
                      y={topo - 4}
                      width={28}
                      height={ALTURA_PAINEL + 8}
                      fill="transparent"
                      onPointerEnter={() => setFoco({ escala: s.id, i })}
                      onPointerDown={() => setFoco({ escala: s.id, i })}
                    />
                  ))}
                </g>
              )
            })}

            {mostrarFases && (
              <g>
                <text x={4} y={yFase - 6} className="txt-medio">
                  Fase do ciclo
                </text>
                {segmentos
                  .filter((sg) => sg.fim >= de)
                  .map((sg) => {
                    const ini = sg.inicio < de ? de : sg.inicio
                    const x0 = X(ini) - dw / 2
                    const x1 = X(sg.fim) + dw / 2
                    return (
                      <rect
                        key={sg.inicio}
                        x={x0 + 0.5}
                        y={yFase}
                        width={Math.max(1, x1 - x0 - 1)}
                        height={ALTURA_FASE}
                        rx={2}
                        className={`fase-${sg.fase}${sg.previsto ? ' fase-prevista' : ''}`}
                        fillOpacity={sg.previsto || sg.estimado ? 0.4 : 0.9}
                        strokeWidth={0}
                      />
                    )
                  })}
                {janela && (
                  <g className="janela-foco">
                    <path
                      d={`M${Math.max(ESQ, X(janela.de) - dw / 2)} ${yFase - 2}v-5H${X(janela.ate) + dw / 2}v5`}
                      fill="none"
                    />
                  </g>
                )}
              </g>
            )}

            {ticks.map((t) => (
              <text key={t.x} x={t.x} y={yEixo} textAnchor="middle" className="txt-fraco">
                {t.rotulo}
              </text>
            ))}
          </svg>

          {pontoFoco && foco && (
            <div className="dica-grafico" style={{ left: `${(X(pontoFoco.data) / W) * 100}%`, top: `${topoPainel(visiveis.findIndex((s) => s.id === foco.escala)) + ALTURA_PAINEL + 6}px`, transform: ancoraDica(X(pontoFoco.data) / W) }}>
              <strong>
                {ESCALAS[foco.escala].sigla} · {formatarDia(pontoFoco.data)}
              </strong>
              <div>
                {pontoFoco.total} de {ESCALAS[foco.escala].maximo} · {pontoFoco.faixa?.rotulo}
              </div>
              {pontoFoco.variacao !== null && (
                <div>
                  {sinal(pontoFoco.variacao)} desde a anterior
                  {pontoFoco.mudanca === 'piora' ? ' · piora confiável' : pontoFoco.mudanca === 'melhora' ? ' · melhora confiável' : ''}
                </div>
              )}
              {pontoFoco.risco && <div className="dica-risco">Risco: item 9 = {pontoFoco.valorItemRisco}</div>}
              {janela && (
                <div className="txt-fraco">
                  2 semanas avaliadas: {formatarDia(janela.de).slice(0, 5)} a {formatarDia(janela.ate).slice(0, 5)}
                  {metadeFoco && comp && metadeFoco !== 'indeterminada' && (
                    <>
                      {' · '}
                      {metadeFoco === 'mista'
                        ? 'metades misturadas'
                        : `${metadeFoco === 'lutea' ? 'metade lútea' : 'metade folicular'} (${metadeFoco === 'lutea' ? comp.lutea + comp.premenstrual : comp.menstrual + comp.folicular} de ${DIAS_JANELA} dias)`}
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <figcaption className="grafico-legenda legenda">
        {mostrarFases && <LegendaFases fases={fasesPresentes} />}
        {mostrarFases && <span className="legenda-item txt-fraco">faixa mais fraca = estimada (ciclo em aberto)</span>}
        {algumRisco && (
          <span className="legenda-item">
            <span className="amostra amostra-risco" aria-hidden="true" /> ! = item 9 pontuou
          </span>
        )}
        <span className="legenda-item txt-fraco">Linhas nos limites das faixas (5, 10, 15, 20). Toque num ponto para ver as 2 semanas avaliadas.</span>
      </figcaption>
    </figure>
  )
}

