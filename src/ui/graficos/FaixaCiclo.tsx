// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { faseNoDia, PARAMETROS_CICLO, ROTULO_FASE, type EstadoCiclo, type FaseOuIndeterminada } from '../../domain/ciclo'
import { formatarDia } from '../../domain/datas'
import { useLargura } from './useLargura'

type EstadoAtivo = Extract<EstadoCiclo, { tipo: 'ativo' }>

const ROTULO_CONFIANCA = { alta: 'alta', media: 'média', baixa: 'baixa' } as const

const ABREVIACAO: Record<FaseOuIndeterminada, string> = {
  menstrual: 'Menst.',
  folicular: 'Folic.',
  ovulatoria: 'Ovul.',
  lutea: 'Lútea',
  premenstrual: 'Pré-m.',
  indeterminada: '?',
}

/** Faixa do ciclo atual: fases estimadas lado a lado e um marcador em "hoje". */
export function FaixaCiclo({ estado }: { estado: EstadoAtivo }) {
  const L = estado.estatistica.duracaoTipica
  const total = Math.min(Math.max(L, estado.dia), L + PARAMETROS_CICLO.toleranciaAtraso)
  const [ref, largura] = useLargura<HTMLElement>(720)
  // Uma unidade do desenho = 1 px na tela, para o texto ter sempre o mesmo tamanho.
  const W = Math.max(280, largura)
  const M = 8
  const dw = (W - 2 * M) / total
  const X = (dia: number) => M + (dia - 1) * dw

  // Agrupa dias contíguos da mesma fase.
  const grupos: { fase: FaseOuIndeterminada; ini: number; fim: number }[] = []
  for (let d = 1; d <= total; d++) {
    let fase = faseNoDia(d, L, estado.diasMenstruacao)
    if (estado.hormonal && fase !== 'menstrual') fase = 'indeterminada'
    const ultimo = grupos.at(-1)
    if (ultimo && ultimo.fase === fase) ultimo.fim = d
    else grupos.push({ fase, ini: d, fim: d })
  }

  const diaMarcado = Math.min(estado.dia, total)
  const xHoje = X(diaMarcado) + dw / 2
  const resumo = `Dia ${estado.dia} do ciclo, fase ${ROTULO_FASE[estado.fase].toLowerCase()}, próxima menstruação prevista em ${formatarDia(estado.proximaPrevista)}`

  return (
    <figure className="grafico" ref={ref}>
      <svg viewBox={`0 0 ${W} 112`} role="img" aria-label={resumo} className="grafico-svg">
        {grupos.map((g) => {
          const x = X(g.ini) + 1
          const w = X(g.fim + 1) - X(g.ini) - 2
          const completo = ROTULO_FASE[g.fase]
          const nome = w >= completo.length * 7 + 10 ? completo : w >= ABREVIACAO[g.fase].length * 6.5 + 6 ? ABREVIACAO[g.fase] : ''
          return (
            <g key={g.ini}>
              <rect x={x} y={34} width={w} height={40} rx={6} className={`fase-${g.fase}`} fillOpacity={0.22} strokeWidth={1.25} />
              {nome && (
                <text x={x + w / 2} y={58} textAnchor="middle" className="txt-forte">
                  {nome}
                </text>
              )}
              <text x={x + w / 2} y={92} textAnchor="middle" className="txt-fraco">
                {g.ini === g.fim || w < 34 ? g.ini : `${g.ini}–${g.fim}`}
              </text>
            </g>
          )
        })}
        <path d={`M${xHoje - 6} 22L${xHoje + 6} 22L${xHoje} 30z`} className="marca-hoje" />
        <text x={Math.min(Math.max(xHoje, 50), W - 50)} y={14} textAnchor="middle" className="txt-forte">
          hoje: dia {estado.dia}
        </text>
      </svg>
      <figcaption className="grafico-legenda">
        <strong>{estado.hormonal ? 'Contracepção hormonal: fases naturais não se aplicam' : `Fase ${ROTULO_FASE[estado.fase].toLowerCase()}`}</strong>
        {' · '}próxima menstruação prevista em {formatarDia(estado.proximaPrevista)}
        {estado.atraso > 0 && <> · <span className="alerta-texto">{estado.atraso} {estado.atraso === 1 ? 'dia' : 'dias'} de atraso</span></>}
        <br />
        Confiança {ROTULO_CONFIANCA[estado.confianca]}: ciclo típico de {L} dias
        {estado.estatistica.ciclosValidos > 0
          ? ` (mediana de ${estado.estatistica.ciclosValidos} ciclo${estado.estatistica.ciclosValidos > 1 ? 's' : ''}${estado.estatistica.desvio !== null ? `, desvio de ${estado.estatistica.desvio.toFixed(1).replace('.', ',')} ${estado.estatistica.desvio === 1 ? 'dia' : 'dias'}` : ''})`
          : ' (padrão, sem histórico)'}
        .{!estado.hormonal && ` Ovulação estimada em ${formatarDia(estado.ovulacaoEstimada)}.`}
      </figcaption>
    </figure>
  )
}
