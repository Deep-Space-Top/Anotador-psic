import { estatisticaCiclo, PARAMETROS_CICLO } from '../../domain/ciclo'
import type { Menstruacao } from '../../domain/tipos'
import { historicoCiclos } from '../../domain/visoes'
import { Vazio } from '../comum'
import { barra } from './geometria'
import { useLargura } from './useLargura'

const H = 240
const MARGEM = { esq: 30, dir: 10, topo: 26, base: 42 }
const PASSO_GRADE = 10
const MAX_CICLOS = 12

/** Duração de cada ciclo em barras, com a mediana como linha de referência. Cada barra é um ciclo fechado. */
export function GraficoCiclos({ menstruacoes }: { menstruacoes: Menstruacao[] }) {
  // Hook antes de qualquer retorno: o elemento precisa existir sempre para medir a largura.
  const [ref, largura] = useLargura<HTMLElement>(640)
  const ciclos = historicoCiclos(menstruacoes, MAX_CICLOS)

  if (ciclos.length === 0) {
    return (
      <figure className="grafico" ref={ref}>
        <Vazio>Registre pelo menos duas menstruações para ver a duração dos ciclos.</Vazio>
      </figure>
    )
  }

  const { duracaoTipica, ciclosValidos } = estatisticaCiclo(menstruacoes)
  // Uma unidade do desenho = 1 px na tela, para o texto manter o tamanho em qualquer largura.
  const W = Math.max(300, largura)
  const plotW = W - MARGEM.esq - MARGEM.dir
  const plotH = H - MARGEM.topo - MARGEM.base
  const maiorDuracao = Math.max(...ciclos.map((c) => c.duracao), duracaoTipica)
  const yMax = Math.max(PASSO_GRADE * 4, Math.ceil((maiorDuracao + 2) / PASSO_GRADE) * PASSO_GRADE)
  const Y = (dias: number) => MARGEM.topo + plotH - (dias / yMax) * plotH
  const slot = plotW / ciclos.length
  const largBarra = Math.min(36, slot * 0.6)
  const grades: number[] = []
  for (let v = 0; v <= yMax; v += PASSO_GRADE) grades.push(v)
  const resumo = `Duração de ${ciclos.length} ciclos, mediana de ${duracaoTipica} dias`

  return (
    <figure className="grafico" ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={resumo} className="grafico-svg">
        {grades.map((v) => (
          <g key={v}>
            <line x1={MARGEM.esq} x2={W - MARGEM.dir} y1={Y(v)} y2={Y(v)} className="grade" />
            <text x={MARGEM.esq - 6} y={Y(v) + 4} textAnchor="end" className="txt-fraco">
              {v}
            </text>
          </g>
        ))}
        <line x1={MARGEM.esq} x2={W - MARGEM.dir} y1={Y(0)} y2={Y(0)} className="eixo" />

        {ciclos.map((c, i) => {
          const x = MARGEM.esq + i * slot + (slot - largBarra) / 2
          const altura = (c.duracao / yMax) * plotH
          return (
            <g key={c.inicio}>
              {c.dentroDaFaixa ? (
                <path d={barra(x, largBarra, Y(0), altura, true)} className="barra-ciclo">
                  <title>{`Ciclo iniciado em ${c.inicio}: ${c.duracao} dias`}</title>
                </path>
              ) : (
                <rect x={x} y={Y(c.duracao)} width={largBarra} height={altura} rx={3} className="barra-ciclo-fora">
                  <title>{`Ciclo iniciado em ${c.inicio}: ${c.duracao} dias, fora da faixa de ${PARAMETROS_CICLO.duracaoMinima} a ${PARAMETROS_CICLO.duracaoMaxima}`}</title>
                </rect>
              )}
              <text x={x + largBarra / 2} y={Y(c.duracao) - 6} textAnchor="middle" className={`rotulo-halo ${c.dentroDaFaixa ? 'txt-medio' : 'txt-fraco'}`}>
                {c.duracao}
              </text>
              <text x={x + largBarra / 2} y={H - 18} textAnchor="middle" className="txt-fraco">
                {`${c.inicio.slice(5, 7)}/${c.inicio.slice(2, 4)}`}
              </text>
            </g>
          )
        })}

        <line x1={MARGEM.esq} x2={W - MARGEM.dir} y1={Y(duracaoTipica)} y2={Y(duracaoTipica)} className="linha-mediana" />
        <text x={MARGEM.esq} y={MARGEM.topo - 10} className="txt-forte">
          Mediana: {duracaoTipica} dias (linha tracejada)
        </text>
      </svg>
      <figcaption className="grafico-legenda">
        Duração de cada ciclo, do início de uma menstruação até a seguinte. A linha tracejada é a mediana dos últimos {ciclosValidos} ciclos válidos. Barras
        tracejadas ficam fora da faixa de {PARAMETROS_CICLO.duracaoMinima} a {PARAMETROS_CICLO.duracaoMaxima} dias e não entram na mediana.
      </figcaption>
    </figure>
  )
}
