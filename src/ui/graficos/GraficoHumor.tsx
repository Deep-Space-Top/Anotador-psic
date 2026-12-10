// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useEffect, useMemo, useRef, useState } from 'react'
import { ROTULO_FASE, segmentosDeFase, type FaseOuIndeterminada, type SegmentoFase } from '../../domain/ciclo'
import { diferencaDias, formatarDia, somarDias, type DiaISO } from '../../domain/datas'
import type { Medicacao, Menstruacao, RegistroDiario } from '../../domain/tipos'
import { barra } from './geometria'
import { EscalaIntensidade, LegendaFases } from './Legendas'

/**
 * Linha do tempo no formato do NIMH Life Chart: humor elevado para cima, deprimido para baixo (0 a 3),
 * a fase do ciclo numa faixa logo abaixo, irritabilidade e ansiedade como intensidade, e o sono num
 * painel próprio (um eixo por painel). Passar o dedo ou o mouse sobre um dia mostra os valores.
 *
 * Os rótulos ficam numa coluna fixa à esquerda, fora da área que rola: no celular, os dias rolam e o nome
 * de cada faixa continua visível. As duas partes usam a mesma escala, medida na largura disponível.
 */

interface Props {
  registros: RegistroDiario[]
  menstruacoes: Menstruacao[]
  medicacoes: Medicacao[]
  hoje: DiaISO
  dias?: number
  mostrarCiclo: boolean
}

const W = 720
const ESQ = 96
const DIR = 12
const NIVEL = 18
const Y_TOPO = 12
const Y_ZERO = Y_TOPO + 3 * NIVEL + 2
const Y_FUNDO_HUMOR = Y_ZERO + 3 * NIVEL + 2
const Y_FASE = Y_FUNDO_HUMOR + 12
const Y_IRRIT = Y_FASE + 22
const Y_ANS = Y_IRRIT + 16
const Y_SONO_TOPO = Y_ANS + 28
const PX_HORA = 5
const Y_SONO_BASE = Y_SONO_TOPO + 12 * PX_HORA
const Y_EIXO = Y_SONO_BASE + 16
const H = Y_EIXO + 8

const OPACIDADE_NIVEL = [0, 0.3, 0.6, 0.95]
const ROTULO_ADESAO = { total: 'tomou tudo', parcial: 'tomou parte', nenhuma: 'não tomou' } as const

/** Balão perto da borda do gráfico se alinha para dentro, para não sair da área visível no celular. */
function ancoraDica(fracao: number): string {
  if (fracao > 0.6) return 'translateX(calc(-100% + 14px))'
  if (fracao < 0.15) return 'translateX(-14px)'
  return 'translateX(-50%)'
}

export function GraficoHumor({ registros, menstruacoes, medicacoes, hoje, dias = 60, mostrarCiclo }: Props) {
  const [foco, setFoco] = useState<number | null>(null)
  const [tabela, setTabela] = useState(false)
  const [largura, setLargura] = useState(0)
  const corpo = useRef<HTMLDivElement>(null)
  const de = somarDias(hoje, -(dias - 1))
  const segmentos = useMemo(() => (mostrarCiclo ? segmentosDeFase(menstruacoes, de, hoje) : []), [menstruacoes, de, hoje, mostrarCiclo])
  const porDia = useMemo(() => new Map(registros.map((r) => [r.data, r])), [registros])
  const dw = (W - ESQ - DIR) / dias
  const X = (i: number) => ESQ + i * dw
  const idx = (d: DiaISO) => diferencaDias(d, de)
  const lb = Math.max(1, dw - 2)
  // Pixels por unidade do desenho: 1 no celular (a área rola), e o que couber quando há espaço.
  const s = Math.max(1, largura / W)

  useEffect(() => {
    const el = corpo.current
    if (!el) return
    const medir = () => setLargura(el.clientWidth)
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(el)
    return () => observador.disconnect()
  }, [tabela])

  const faseDoIndice = (i: number): SegmentoFase | undefined => {
    const d = somarDias(de, i)
    return segmentos.find((seg) => seg.inicio <= d && d <= seg.fim)
  }

  const marcasMedicacao = medicacoes.flatMap((m) => {
    const out: { i: number; texto: string }[] = []
    if (m.inicio && m.inicio >= de && m.inicio <= hoje) out.push({ i: idx(m.inicio), texto: `Início: ${m.nome} ${m.dose}` })
    if (m.fim && m.fim >= de && m.fim <= hoje) out.push({ i: idx(m.fim), texto: `Fim: ${m.nome} ${m.dose}` })
    return out
  })

  const ticks: number[] = []
  for (let i = dias - 1; i >= 0; i -= 7) ticks.push(i)

  const diaFoco = foco !== null ? somarDias(de, foco) : null
  const regFoco = diaFoco ? porDia.get(diaFoco) : undefined
  const faseFoco = foco !== null ? faseDoIndice(foco) : undefined

  const ORDEM: FaseOuIndeterminada[] = ['menstrual', 'folicular', 'ovulatoria', 'lutea', 'premenstrual', 'indeterminada']
  const fasesPresentes = ORDEM.filter((f) => segmentos.some((seg) => seg.fase === f))
  const rolagem = useRef<HTMLDivElement>(null)
  // Em tela estreita o gráfico rola na horizontal; começa mostrando o fim (hoje).
  useEffect(() => {
    const el = rolagem.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [dias, tabela])
  const comRegistro = registros.filter((r) => r.data >= de && r.data <= hoje).sort((a, b) => (a.data < b.data ? 1 : -1))

  return (
    <figure className="grafico">
      <div className="grafico-topo">
        <div className="legenda">
          <LegendaFases fases={fasesPresentes} />
          {fasesPresentes.length > 0 && <span className="legenda-item txt-fraco">faixa clara = estimada; tracejada = prevista</span>}
          <span className="legenda-item">
            <EscalaIntensidade passos={OPACIDADE_NIVEL.slice(1)} rotulos={['leve', 'moderado', 'grave']} />
          </span>
          {marcasMedicacao.length > 0 && (
            <span className="legenda-item">
              <svg className="icone-losango" width="11" height="11" viewBox="-6 -6 12 12" aria-hidden="true" focusable="false">
                <path d="M0 -5l5 5l-5 5l-5 -5z" />
              </svg>
              mudança de medicação
            </span>
          )}
        </div>
        <button type="button" className="botao-link" onClick={() => setTabela((t) => !t)}>
          {tabela ? 'Ver gráfico' : 'Ver tabela'}
        </button>
      </div>

      {tabela ? (
        <div className="tabela-rolagem" tabIndex={0} role="region" aria-label="Humor, fase e sono por dia, tabela com rolagem">
          <table className="tabela">
            <thead>
              <tr>
                <th>Dia</th>
                {mostrarCiclo && <th>Fase</th>}
                <th>Elevado</th>
                <th>Deprimido</th>
                <th>Irritab.</th>
                <th>Ansied.</th>
                <th>Sono (h)</th>
                <th>Medicação</th>
              </tr>
            </thead>
            <tbody>
              {comRegistro.map((r) => (
                <tr key={r.data}>
                  <td>{formatarDia(r.data)}</td>
                  {mostrarCiclo && <td>{ROTULO_FASE[faseDoIndice(idx(r.data))?.fase ?? 'indeterminada']}</td>}
                  <td>{r.elevado ?? '—'}</td>
                  <td>{r.deprimido ?? '—'}</td>
                  <td>{r.irritavel ?? '—'}</td>
                  <td>{r.ansioso ?? '—'}</td>
                  <td>{r.horasSono == null ? '—' : String(r.horasSono).replace('.', ',')}</td>
                  <td>{r.adesao ? ROTULO_ADESAO[r.adesao] : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grafico-corpo" ref={corpo}>
          {/* Rótulos fixos: não rolam com os dias. */}
          {/* Tamanho em `style`: a classe grafico-svg tem width 100%, e o CSS vence o atributo width. */}
          <svg
            className="grafico-svg grafico-rotulos"
            viewBox={`0 0 ${ESQ} ${H}`}
            style={{ width: ESQ * s, height: H * s }}
            aria-hidden="true"
            focusable="false"
          >
            {[3, 2, 1, -1, -2, -3].map((n) => (
              <text key={n} x={ESQ - 6} y={Y_ZERO - n * NIVEL + 4} textAnchor="end" className="txt-fraco">
                {Math.abs(n)}
              </text>
            ))}
            <text x={4} y={Y_TOPO + 12} className="txt-medio">↑ Elevado</text>
            <text x={4} y={Y_FUNDO_HUMOR - 4} className="txt-medio">↓ Deprimido</text>
            {mostrarCiclo && <text x={4} y={Y_FASE + 10} className="txt-medio">Fase do ciclo</text>}
            <text x={4} y={Y_IRRIT + 10} className="txt-medio">Irritabilidade</text>
            <text x={4} y={Y_ANS + 10} className="txt-medio">Ansiedade</text>
            <text x={4} y={Y_SONO_TOPO + 10} className="txt-medio">Sono (h)</text>
            {[4, 8, 12].map((h) => (
              <text key={h} x={ESQ - 6} y={Y_SONO_BASE - h * PX_HORA + 4} textAnchor="end" className="txt-fraco">
                {h}
              </text>
            ))}
          </svg>

          <div className="grafico-rolagem" ref={rolagem} tabIndex={0} role="region" aria-label="Gráfico de humor, fase e sono, com rolagem">
            <div className="grafico-area" onPointerLeave={() => setFoco(null)}>
              <svg
                viewBox={`${ESQ} 0 ${W - ESQ} ${H}`}
                style={{ width: (W - ESQ) * s, height: H * s }}
                role="img"
                aria-label={`Humor, fase do ciclo e sono nos últimos ${dias} dias`}
                className="grafico-svg"
              >
                {foco !== null && <rect x={X(foco)} y={0} width={dw} height={Y_SONO_BASE} className="coluna-foco" />}

                {/* Grade do humor */}
                {[3, 2, 1, -1, -2, -3].map((n) => (
                  <line key={n} x1={ESQ} x2={W - DIR} y1={Y_ZERO - n * NIVEL} y2={Y_ZERO - n * NIVEL} className="grade" />
                ))}
                <line x1={ESQ} x2={W - DIR} y1={Y_ZERO} y2={Y_ZERO} className="eixo" />

                {Array.from({ length: dias }, (_, i) => {
                  const r = porDia.get(somarDias(de, i))
                  if (!r) return null
                  return (
                    <g key={i}>
                      {!!r.elevado && <path d={barra(X(i) + 1, lb, Y_ZERO - 1, r.elevado * NIVEL - 1, true)} className="barra-humor" />}
                      {!!r.deprimido && <path d={barra(X(i) + 1, lb, Y_ZERO + 1, r.deprimido * NIVEL - 1, false)} className="barra-humor" />}
                      {[['irritavel', Y_IRRIT], ['ansioso', Y_ANS]].map(([campo, y]) => {
                        const v = r[campo as 'irritavel' | 'ansioso']
                        if (v === undefined) return null
                        return v === 0 ? (
                          <rect key={campo} x={X(i) + 1} y={y as number} width={lb} height={11} rx={2} className="celula-zero" />
                        ) : (
                          <rect key={campo} x={X(i) + 1} y={y as number} width={lb} height={11} rx={2} className="celula" fillOpacity={OPACIDADE_NIVEL[v]} />
                        )
                      })}
                      {typeof r.horasSono === 'number' && r.horasSono > 0 && (
                        <path d={barra(X(i) + 1, lb, Y_SONO_BASE, Math.min(r.horasSono, 12) * PX_HORA, true)} className="barra-sono" />
                      )}
                    </g>
                  )
                })}

                {/* Fase do ciclo */}
                {mostrarCiclo &&
                  segmentos.map((seg) => (
                    <rect
                      key={seg.inicio}
                      x={X(idx(seg.inicio)) + 1}
                      y={Y_FASE}
                      width={Math.max(1, X(idx(seg.fim) + 1) - X(idx(seg.inicio)) - 2)}
                      height={12}
                      rx={3}
                      className={`fase-${seg.fase}${seg.previsto ? ' fase-prevista' : ''}`}
                      fillOpacity={seg.previsto || seg.estimado ? 0.4 : 0.9}
                      strokeWidth={0}
                    />
                  ))}

                {/* Sono */}
                {[4, 8, 12].map((h) => (
                  <line key={h} x1={ESQ} x2={W - DIR} y1={Y_SONO_BASE - h * PX_HORA} y2={Y_SONO_BASE - h * PX_HORA} className="grade" />
                ))}
                <line x1={ESQ} x2={W - DIR} y1={Y_SONO_BASE} y2={Y_SONO_BASE} className="eixo" />

                {/* Mudanças de medicação */}
                {marcasMedicacao.map((m, k) => (
                  <path key={k} d={`M${X(m.i) + dw / 2} ${Y_TOPO - 10}l5 5l-5 5l-5 -5z`} className="marca-medicacao">
                    <title>{m.texto}</title>
                  </path>
                ))}

                {/* Eixo do tempo */}
                {ticks.map((i) => (
                  <text key={i} x={X(i) + dw / 2} y={Y_EIXO} textAnchor="middle" className="txt-fraco">
                    {i === dias - 1 ? 'hoje' : formatarDia(somarDias(de, i)).slice(0, 5)}
                  </text>
                ))}

                {/* Alvos de toque/hover, maiores que as marcas */}
                {Array.from({ length: dias }, (_, i) => (
                  <rect key={i} x={X(i)} y={0} width={dw} height={Y_SONO_BASE} fill="transparent" onPointerEnter={() => setFoco(i)} onPointerDown={() => setFoco(i)} />
                ))}
              </svg>

              {foco !== null && diaFoco && (
                <div
                  className="dica-grafico"
                  style={{ left: `${((X(foco) + dw / 2 - ESQ) / (W - ESQ)) * 100}%`, transform: ancoraDica((X(foco) + dw / 2 - ESQ) / (W - ESQ)) }}
                >
                  <strong>{formatarDia(diaFoco)}</strong>
                  {faseFoco && <div>Fase: {ROTULO_FASE[faseFoco.fase]}{faseFoco.previsto ? ' (prevista)' : faseFoco.estimado ? ' (estimada)' : ''}</div>}
                  {regFoco ? (
                    <>
                      <div>Elevado {regFoco.elevado ?? '—'} · Deprimido {regFoco.deprimido ?? '—'}</div>
                      <div>Irritab. {regFoco.irritavel ?? '—'} · Ansied. {regFoco.ansioso ?? '—'}</div>
                      <div>Sono {regFoco.horasSono == null ? '—' : String(regFoco.horasSono).replace('.', ',')} h{regFoco.adesao ? ` · ${ROTULO_ADESAO[regFoco.adesao]}` : ''}</div>
                      {regFoco.nota && <div className="txt-fraco">{regFoco.nota}</div>}
                    </>
                  ) : (
                    <div className="txt-fraco">Sem registro</div>
                  )}
                  {marcasMedicacao.filter((m) => m.i === foco).map((m, k) => (
                    <div key={k}>{m.texto}</div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </figure>
  )
}
