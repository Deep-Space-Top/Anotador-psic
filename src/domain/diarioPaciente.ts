// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { ROTULO_SANGRAMENTO, SINTOMAS_CICLO, type EntradaDiario, type Modulo, type Sangramento, type SintomaCiclo } from '../convite/tipos'
import { diferencaDias, ehDiaValido, hojeLocal, type DiaISO } from './datas'
import { compararSemanas, type AnalisePreMenstrual, type Dimensao } from './premenstrual'
import type { Menstruacao, RegistroDiario } from './tipos'

/**
 * Como os dias do diário da paciente entram no prontuário (docs/DIARIO.md).
 * Tudo aqui é determinístico. Os ids no cofre vêm de Cofre.idDeterministico (HMAC com chave derivada da
 * chave do cofre, no formato de UUID): dois aparelhos da psicóloga chegam ao mesmo id, e o relay não
 * distingue um dia do diário ou uma menstruação derivada de qualquer outro registro.
 */

/** Textos que geram os ids no cofre (ver Cofre.idDeterministico). */
export const chaveIdDoDia = (pacienteId: string, data: DiaISO) => `diario|dia|${pacienteId}|${data}`
export const chaveIdDaMenstruacao = (pacienteId: string, inicio: DiaISO) => `diario|menstruacao|${pacienteId}|${inicio}`

const ehNivel = (v: unknown): v is 0 | 1 | 2 | 3 => v === 0 || v === 1 || v === 2 || v === 3
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/

/** Campos de cada módulo do convite. Humor e a nota livre estão sempre ligados. */
const CAMPOS_DO_MODULO: Record<Modulo, (keyof EntradaDiario)[]> = {
  sono: ['horasSono', 'deitar', 'levantar'],
  menstruacao: ['sangramento'],
  sintomas: ['sintomas'],
  medicacao: ['adesao'],
  substancias: ['alcool', 'drogas'],
}

/**
 * Quem tem o link do convite escreve na caixa: o que chega é validado campo a campo antes de entrar no
 * prontuário. Data inválida descarta o dia; campo fora do formato é ignorado. Com `modulos` (os do
 * convite), some também o campo de um módulo que a psicóloga não ligou.
 */
export function sanearEntrada(e: unknown, modulos?: readonly Modulo[]): EntradaDiario | null {
  if (!e || typeof e !== 'object') return null
  const x = e as Record<string, unknown>
  if (x.tipo !== 'dia' || typeof x.data !== 'string' || !ehDiaValido(x.data)) return null
  if (typeof x.preenchidoEm !== 'string' || Number.isNaN(Date.parse(x.preenchidoEm))) return null
  const out: EntradaDiario = { tipo: 'dia', data: x.data, preenchidoEm: x.preenchidoEm }
  for (const k of ['deprimido', 'elevado', 'irritavel', 'ansioso'] as const) if (ehNivel(x[k])) out[k] = x[k]
  if (typeof x.horasSono === 'number' && x.horasSono >= 0 && x.horasSono <= 24) out.horasSono = x.horasSono
  for (const k of ['deitar', 'levantar'] as const) if (typeof x[k] === 'string' && HORA.test(x[k])) out[k] = x[k]
  if (typeof x.sangramento === 'string' && Object.hasOwn(ROTULO_SANGRAMENTO, x.sangramento)) out.sangramento = x.sangramento as Sangramento
  if (x.sintomas && typeof x.sintomas === 'object') {
    const s = x.sintomas as Record<string, unknown>
    const validos = Object.fromEntries(SINTOMAS_CICLO.filter((c) => ehNivel(s[c.id])).map((c) => [c.id, s[c.id]]))
    if (Object.keys(validos).length) out.sintomas = validos
  }
  if (x.adesao === 'total' || x.adesao === 'parcial' || x.adesao === 'nenhuma') out.adesao = x.adesao
  if (typeof x.alcool === 'boolean') out.alcool = x.alcool
  if (typeof x.drogas === 'boolean') out.drogas = x.drogas
  if (typeof x.nota === 'string') out.nota = x.nota.slice(0, 2000)
  if (modulos) {
    for (const [modulo, campos] of Object.entries(CAMPOS_DO_MODULO) as [Modulo, (keyof EntradaDiario)[]][]) {
      if (!modulos.includes(modulo)) for (const k of campos) delete out[k]
    }
  }
  return out
}

/**
 * Marca, na lista de aparelhos do convite, que chegou algo sem o id do celular. O diário sempre manda
 * esse id; sem ele, o registro pode não ter vindo do app da paciente.
 */
export const APARELHO_SEM_ID = 'sem-identificacao'

/** Leitura da lista de aparelhos do convite para o aviso de link vazado. */
export function situacaoAparelhos(aparelhos: readonly string[] | undefined): { celulares: number; semIdentificacao: boolean; suspeito: boolean } {
  const lista = aparelhos ?? []
  const semIdentificacao = lista.includes(APARELHO_SEM_ID)
  const celulares = lista.filter((a) => a !== APARELHO_SEM_ID).length
  return { celulares, semIdentificacao, suspeito: semIdentificacao || celulares > 1 }
}

/** Converte o dia preenchido pela paciente no registro diário do prontuário. */
export function registroDaEntrada(pacienteId: string, conviteId: string, e: EntradaDiario, hlc: string): RegistroDiario {
  const r: RegistroDiario = {
    tipo: 'diario',
    pacienteId,
    data: e.data,
    deprimido: e.deprimido,
    elevado: e.elevado,
    irritavel: e.irritavel,
    ansioso: e.ansioso,
    horasSono: e.horasSono,
    deitar: e.deitar,
    levantar: e.levantar,
    adesao: e.adesao,
    alcool: e.alcool,
    drogas: e.drogas,
    nota: e.nota,
    sangramento: e.sangramento,
    sintomas: e.sintomas && Object.keys(e.sintomas).length ? e.sintomas : undefined,
    fonte: 'paciente',
    origem: { convite: conviteId, hlc, preenchidoEm: e.preenchidoEm },
  }
  // Sem campos undefined: o JSON cifrado fica menor e a comparação de conteúdo, estável.
  for (const k of Object.keys(r) as (keyof RegistroDiario)[]) if (r[k] === undefined) delete r[k]
  return r
}

const ORDEM_FLUXO: Sangramento[] = ['leve', 'moderado', 'intenso']
const sangra = (s?: Sangramento) => s === 'leve' || s === 'moderado' || s === 'intenso'

/** Dias sem anotação que ainda contam como a mesma menstruação (a paciente esqueceu um dia no meio). */
const BURACO_MAXIMO = 1
/** Dias seguidos sem sangramento anotado que fecham a menstruação. */
const DIAS_PARA_FECHAR = 2
/** Uma menstruação registrada na sessão com início até esta distância vence a derivada do diário. */
export const TOLERANCIA_MANUAL = 3

export interface EpisodioDiario {
  inicio: DiaISO
  fim?: DiaISO
  fluxo: NonNullable<Menstruacao['fluxo']>
}

/**
 * Junta os dias com sangramento (leve, moderado ou intenso) em menstruações. Escape não inicia nem
 * estende. Um dia anotado como "não" separa episódios; um dia sem anotação no meio, não.
 * O fim só é gravado quando a paciente já anotou dias sem sangramento depois (senão fica em aberto).
 */
export function episodiosDoDiario(registros: RegistroDiario[]): EpisodioDiario[] {
  const anotados = registros.filter((r) => r.sangramento !== undefined).sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0))
  const out: (EpisodioDiario & { ultimo: DiaISO })[] = []
  let aberto: (EpisodioDiario & { ultimo: DiaISO }) | null = null
  for (const r of anotados) {
    if (sangra(r.sangramento)) {
      const fluxo = r.sangramento as EpisodioDiario['fluxo']
      if (aberto && diferencaDias(r.data, aberto.ultimo) <= BURACO_MAXIMO + 1) {
        aberto.ultimo = r.data
        if (ORDEM_FLUXO.indexOf(fluxo) > ORDEM_FLUXO.indexOf(aberto.fluxo)) aberto.fluxo = fluxo
      } else {
        aberto = { inicio: r.data, fluxo, ultimo: r.data }
        out.push(aberto)
      }
    } else if (r.sangramento === 'nenhum') {
      aberto = null
    }
  }
  const ultimaAnotacao = anotados.at(-1)?.data
  return out.map(({ inicio, ultimo, fluxo }) => {
    const fechado = ultimaAnotacao !== undefined && diferencaDias(ultimaAnotacao, ultimo) >= 1 && fechou(anotados, ultimo)
    return fechado ? { inicio, fim: ultimo, fluxo } : { inicio, fluxo }
  })
}

/** Depois do último dia de sangramento, há um "não" anotado ou dois dias anotados sem sangramento? */
function fechou(anotados: RegistroDiario[], ultimo: DiaISO): boolean {
  const depois = anotados.filter((r) => r.data > ultimo)
  return depois.some((r) => r.sangramento === 'nenhum') || depois.filter((r) => !sangra(r.sangramento)).length >= DIAS_PARA_FECHAR
}

export interface PlanoMenstruacoes {
  salvar: { id: string; dados: Menstruacao }[]
  excluir: string[]
}

/**
 * Compara as menstruações derivadas do diário com as que estão no cofre e diz o que gravar e o que
 * excluir. As registradas à mão (na sessão) vencem: um episódio do diário que começa até 3 dias de
 * uma delas não é criado, para não duplicar.
 */
export function planejarMenstruacoes(
  pacienteId: string,
  registros: RegistroDiario[],
  existentes: { id: string; dados: Menstruacao }[],
  idDoInicio: (inicio: DiaISO) => string,
): PlanoMenstruacoes {
  const doDiario = registros.filter((r) => r.pacienteId === pacienteId && r.origem)
  const daPaciente = existentes.filter((m) => m.dados.pacienteId === pacienteId)
  const manuais = daPaciente.filter((m) => !m.dados.derivadaDoDiario)
  const derivadasAtuais = new Map(daPaciente.filter((m) => m.dados.derivadaDoDiario).map((m) => [m.id, m.dados]))

  const desejadas = new Map<string, Menstruacao>()
  for (const e of episodiosDoDiario(doDiario)) {
    if (manuais.some((m) => Math.abs(diferencaDias(m.dados.inicio, e.inicio)) <= TOLERANCIA_MANUAL)) continue
    const dados: Menstruacao = { tipo: 'menstruacao', pacienteId, inicio: e.inicio, fluxo: e.fluxo, fonte: 'diario', derivadaDoDiario: true }
    if (e.fim) dados.fim = e.fim
    desejadas.set(idDoInicio(e.inicio), dados)
  }

  const salvar: PlanoMenstruacoes['salvar'] = []
  for (const [id, dados] of desejadas) {
    const atual = derivadasAtuais.get(id)
    if (!atual || atual.fim !== dados.fim || atual.fluxo !== dados.fluxo) salvar.push({ id, dados })
  }
  const excluir = [...derivadasAtuais.keys()].filter((id) => !desejadas.has(id))
  return { salvar, excluir }
}

/**
 * Um registro por dia para gráficos e sinais. Quando há o da paciente (diário) e o da sessão no mesmo
 * dia, vale o da paciente e o da sessão completa o que faltar.
 */
export function unificarDiario(registros: RegistroDiario[]): RegistroDiario[] {
  const porDia = new Map<DiaISO, { paciente?: RegistroDiario; sessao?: RegistroDiario }>()
  for (const r of registros) {
    const g = porDia.get(r.data) ?? {}
    if (r.origem) {
      if (!g.paciente || (g.paciente.origem && g.paciente.origem.hlc < r.origem.hlc)) g.paciente = r
    } else {
      g.sessao = r
    }
    porDia.set(r.data, g)
  }
  const out: RegistroDiario[] = []
  for (const { paciente, sessao } of porDia.values()) {
    if (paciente && sessao) {
      const junto: RegistroDiario = { ...sessao }
      for (const [k, v] of Object.entries(paciente)) if (v !== undefined) (junto as unknown as Record<string, unknown>)[k] = v
      out.push(junto)
    } else {
      out.push((paciente ?? sessao)!)
    }
  }
  return out.sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0))
}

/** Dia preenchido depois (mais de 1 dia depois da data): o prospectivo do TDPM pede o registro no próprio dia. */
export function preenchidoDepois(r: RegistroDiario): boolean {
  if (!r.origem) return false
  // preenchidoEm vem em UTC: compara pela data local, senão um registro feito à noite (depois das 21h no Brasil) vira "depois".
  const quando = new Date(r.origem.preenchidoEm)
  const dia = Number.isNaN(quando.getTime()) ? r.origem.preenchidoEm.slice(0, 10) : hojeLocal(quando)
  return diferencaDias(dia, r.data) > 1
}

/**
 * Sintomas do ciclo (os 9 itens do diário) na mesma comparação de semanas do C-PASS adaptado (premenstrual.ts).
 * Um dia só conta para um sintoma quando ele tem resposta; sem nenhum sintoma registrado, devolve null.
 */
export function analisarSintomasCiclo(menstruacoes: Menstruacao[], registros: RegistroDiario[]): AnalisePreMenstrual<SintomaCiclo> | null {
  if (!registros.some((r) => r.sintomas && Object.values(r.sintomas).some((v) => typeof v === 'number'))) return null
  return compararSemanas(
    menstruacoes,
    registros,
    SINTOMAS_CICLO.map((s) => ({ id: s.id, valor: (r: RegistroDiario) => r.sintomas?.[s.id] })),
  )
}

/** Itens afetivos que o DSM-5 exige entre os de TDPM (pelo menos um). */
const AFETIVOS: (Dimensao | SintomaCiclo)[] = ['oscilacao', 'irritavel', 'deprimido', 'ansioso']

export interface ResumoTdpm {
  /** Itens com piora pré-menstrual em 2 ou mais ciclos (humor sem euforia + sintomas, sem o item de prejuízo). */
  itens: (Dimensao | SintomaCiclo)[]
  algumAfetivo: boolean
  prejuizo: boolean
}

/** Junta o humor e os sintomas do diário no que o DSM-5 pede para TDPM. É um sinal para avaliar, nunca um diagnóstico. */
export function resumoTdpm(humor: AnalisePreMenstrual, sintomas: AnalisePreMenstrual<SintomaCiclo>): ResumoTdpm {
  const itens = [...humor.dimensoesAlteradas.filter((d) => d !== 'elevado'), ...sintomas.dimensoesAlteradas.filter((s) => s !== 'prejuizo')]
  return { itens, algumAfetivo: itens.some((i) => AFETIVOS.includes(i)), prejuizo: sintomas.dimensoesAlteradas.includes('prejuizo') }
}
