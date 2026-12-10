// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { diferencaDias, paraNumero, deNumero, somarDias, hojeLocal, type DiaISO } from './datas'
import type { PagamentoSessao, Paciente, Sessao } from './tipos'

/**
 * Agenda de sessões, sem servidor.
 *
 * Um horário fixo (série semanal ou quinzenal) gera ocorrências virtuais: nada é gravado para cada
 * semana. Uma ocorrência só vira registro (Agendamento com serieId e ocorrencia) quando muda:
 * remarcada, falta, cancelamento, presença ou lembrete enviado. Sessões avulsas são Agendamentos
 * sem serieId. Assim a série pode durar anos sem encher o cofre, e a mudança de uma semana
 * sincroniza sozinha como qualquer outro registro.
 *
 * A sessão registrada (evolução) se liga à agenda pela paciente e pelo dia: se há Sessao no dia de
 * um agendamento, ele conta como realizado, sem precisar marcar nada.
 */

export type Modalidade = 'presencial' | 'online'

/** Mesmo formato do pagamento de sessão da frente financeira (PagamentoSessao em tipos.ts). */
/** O mesmo formato do pagamento da sessão: a falta cobrada entra nas pendências do financeiro. */
export type PagamentoFalta = PagamentoSessao

export interface SerieAgenda {
  tipo: 'serie-agenda'
  pacienteId: string
  /** Primeira ocorrência; define o dia da semana. */
  inicio: DiaISO
  /** HH:MM, hora local. */
  hora: string
  duracaoMin: number
  /** 1 = toda semana, 2 = a cada 2 semanas. */
  intervaloSemanas: number
  modalidade: Modalidade
  /** Última data em que a série ainda pode ter sessão (inclusive). */
  fim?: DiaISO
}

export type SituacaoMarcada = 'realizada' | 'falta' | 'cancelada'

export interface Agendamento {
  tipo: 'agendamento'
  pacienteId: string
  data: DiaISO
  hora: string
  duracaoMin: number
  modalidade: Modalidade
  /** Presente quando o registro é a mudança de uma ocorrência de série. */
  serieId?: string
  /** Data original da ocorrência na série (a chave da ocorrência, mesmo se remarcada). */
  ocorrencia?: DiaISO
  /** Data e hora antes da remarcação mais antiga. */
  remarcadaDe?: { data: DiaISO; hora: string }
  situacao?: SituacaoMarcada
  canceladaPor?: 'paciente' | 'profissional'
  /** Quando a paciente avisou do cancelamento (ISO local, AAAA-MM-DDTHH:MM). */
  avisoEm?: string
  /** Só quando a falta ou o cancelamento é cobrado. Entra nas pendências da frente financeira. */
  pagamento?: PagamentoFalta
  motivo?: string
  /** Quando o lembrete foi enviado (ISO local). */
  lembreteEm?: string
}

export interface ConfigAgenda {
  tipo: 'config-agenda'
  mensagemLembrete: string
  /** Cancelamento com menos horas de aviso que isto sugere cobrança. */
  horasAvisoMinimo: number
  /** Falta sem aviso sugere cobrança. */
  cobrarFaltas: boolean
  duracaoPadrao: number
  /** O que aparece no título do evento no calendário exportado (.ics). */
  nomeNoCalendario: 'iniciais' | 'nome' | 'generico'
}

/** Registro único: id fixo, para todos os aparelhos gravarem por cima do mesmo. */
export const ID_CONFIG_AGENDA = 'config-agenda'

export const MENSAGEM_PADRAO = 'Olá, {nome}! Lembrete da nossa sessão {quando} ({modalidade}). Se precisar remarcar, me avise por aqui.'

export const CONFIG_PADRAO: ConfigAgenda = {
  tipo: 'config-agenda',
  mensagemLembrete: MENSAGEM_PADRAO,
  horasAvisoMinimo: 24,
  cobrarFaltas: true,
  duracaoPadrao: 50,
  nomeNoCalendario: 'iniciais',
}

/** Como a ocorrência aparece: a situação marcada vale; sem ela, deduz-se pela sessão registrada e pelo relógio. */
export type Situacao = 'marcada' | 'pendente' | 'realizada' | 'falta' | 'cancelada'

export const ROTULO_SITUACAO_AGENDA: Record<Situacao, string> = {
  marcada: 'Marcada',
  pendente: 'Sem registro',
  realizada: 'Realizada',
  falta: 'Falta',
  cancelada: 'Desmarcada',
}

export interface ItemComId<T> {
  id: string
  hlc: string
  dados: T
}

export interface Ocorrencia {
  /** Estável entre redesenhos: id do agendamento avulso ou serieId:ocorrencia. */
  chave: string
  pacienteId: string
  data: DiaISO
  hora: string
  duracaoMin: number
  modalidade: Modalidade
  serieId?: string
  ocorrencia?: DiaISO
  /** Id do registro gravado, se houver (avulso ou mudança de série). */
  agendamentoId?: string
  registro?: Agendamento
  situacao: Situacao
  /** Há evolução registrada no dia. */
  temSessao: boolean
}

export interface DadosAgenda {
  series: ItemComId<SerieAgenda>[]
  agendamentos: ItemComId<Agendamento>[]
  sessoes: Pick<Sessao, 'pacienteId' | 'data'>[]
  pacientes: Map<string, Pick<Paciente, 'status' | 'encerramento'>>
}

const RE_HORA = /^([01]\d|2[0-3]):[0-5]\d$/

export function horaValida(h: string): boolean {
  return RE_HORA.test(h)
}

export function minutosDoDia(hora: string): number {
  const [h, m] = hora.split(':').map(Number)
  return h * 60 + m
}

export function horaDeMinutos(min: number): string {
  const h = Math.floor(min / 60) % 24
  return `${String(h).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
}

/** Instante local de início (Date), para comparar com o relógio. */
export function inicioLocal(data: DiaISO, hora: string): Date {
  const [a, m, d] = data.split('-').map(Number)
  const [h, mi] = hora.split(':').map(Number)
  return new Date(a, m - 1, d, h, mi)
}

export function fimLocal(data: DiaISO, hora: string, duracaoMin: number): Date {
  return new Date(inicioLocal(data, hora).getTime() + duracaoMin * 60_000)
}

/** Dia da semana de 0 (domingo) a 6 (sábado). */
export function diaDaSemana(dia: DiaISO): number {
  // 1970-01-01 foi quinta-feira (4).
  return (((paraNumero(dia) + 4) % 7) + 7) % 7
}

/** Segunda-feira da semana do dia. */
export function inicioDaSemana(dia: DiaISO): DiaISO {
  const ds = diaDaSemana(dia)
  return somarDias(dia, ds === 0 ? -6 : 1 - ds)
}

/** Agora em ISO local, AAAA-MM-DDTHH:MM. */
export function agoraLocalIso(agora = new Date()): string {
  return `${hojeLocal(agora)}T${horaDeMinutos(agora.getHours() * 60 + agora.getMinutes())}`
}

export function isoLocalParaDate(iso: string): Date {
  const [dia, hora = '00:00'] = iso.split('T')
  return inicioLocal(dia, hora.slice(0, 5))
}

/** Último dia em que a paciente ainda pode ter sessão da série: encerrada sem data = nenhum. */
function limitePaciente(p: Pick<Paciente, 'status' | 'encerramento'> | undefined): DiaISO | null | undefined {
  if (!p) return null
  if (p.status !== 'encerrada') return undefined
  return p.encerramento?.data ?? null
}

/** Datas da série entre `de` e `ate` (inclusive), respeitando início, fim e o intervalo. */
export function datasDaSerie(s: SerieAgenda, de: DiaISO, ate: DiaISO): DiaISO[] {
  const passo = 7 * Math.max(1, Math.round(s.intervaloSemanas))
  const limite = s.fim && s.fim < ate ? s.fim : ate
  if (limite < s.inicio || limite < de) return []
  let n = paraNumero(s.inicio)
  const alvo = paraNumero(de)
  if (n < alvo) n += Math.ceil((alvo - n) / passo) * passo
  const out: DiaISO[] = []
  const fim = paraNumero(limite)
  for (; n <= fim; n += passo) out.push(deNumero(n))
  return out
}

/** Se `dia` é uma das datas da série (dentro do início e do fim, no intervalo certo). */
export function pertenceASerie(s: SerieAgenda, dia: DiaISO): boolean {
  return datasDaSerie(s, dia, dia).length === 1
}

/**
 * Mudanças de série gravadas em dois aparelhos ao mesmo tempo para a mesma ocorrência viram dois
 * registros. Fica valendo o de HLC maior (o mais recente), como no resto do cofre.
 */
export function mudancasPorOcorrencia(agendamentos: ItemComId<Agendamento>[]): Map<string, ItemComId<Agendamento>> {
  const mapa = new Map<string, ItemComId<Agendamento>>()
  for (const a of agendamentos) {
    if (!a.dados.serieId || !a.dados.ocorrencia) continue
    const chave = `${a.dados.serieId}:${a.dados.ocorrencia}`
    const atual = mapa.get(chave)
    if (!atual || atual.hlc < a.hlc) mapa.set(chave, a)
  }
  return mapa
}

/** Registros de mudança que perderam para outro mais recente da mesma ocorrência (podem ser excluídos). */
export function mudancasDuplicadas(agendamentos: ItemComId<Agendamento>[]): string[] {
  const vencedores = mudancasPorOcorrencia(agendamentos)
  return agendamentos
    .filter((a) => a.dados.serieId && a.dados.ocorrencia && vencedores.get(`${a.dados.serieId}:${a.dados.ocorrencia}`)?.id !== a.id)
    .map((a) => a.id)
}

function situacaoDe(reg: { situacao?: SituacaoMarcada } | undefined, temSessao: boolean, fim: Date, agora: Date): Situacao {
  if (reg?.situacao) return reg.situacao
  if (temSessao) return 'realizada'
  return fim.getTime() < agora.getTime() ? 'pendente' : 'marcada'
}

/** Todas as ocorrências com data entre `de` e `ate` (inclusive), ordenadas por data e hora. */
export function ocorrencias(dados: DadosAgenda, de: DiaISO, ate: DiaISO, agora = new Date()): Ocorrencia[] {
  const sessoesNoDia = new Set(dados.sessoes.map((s) => `${s.pacienteId}:${s.data}`))
  const mudancas = mudancasPorOcorrencia(dados.agendamentos)
  const out: Ocorrencia[] = []

  const montar = (base: Omit<Ocorrencia, 'situacao' | 'temSessao'>, reg?: Agendamento): Ocorrencia => {
    const temSessao = sessoesNoDia.has(`${base.pacienteId}:${base.data}`)
    return { ...base, temSessao, situacao: situacaoDe(reg, temSessao, fimLocal(base.data, base.hora, base.duracaoMin), agora) }
  }

  for (const { id, dados: s } of dados.series) {
    const limite = limitePaciente(dados.pacientes.get(s.pacienteId))
    if (limite === null) continue
    const ate2 = limite && limite < ate ? limite : ate
    for (const data of datasDaSerie(s, de, ate2)) {
      if (mudancas.has(`${id}:${data}`)) continue
      out.push(montar({ chave: `${id}:${data}`, pacienteId: s.pacienteId, data, hora: s.hora, duracaoMin: s.duracaoMin, modalidade: s.modalidade, serieId: id, ocorrencia: data }))
    }
  }

  const vencedores = new Set([...mudancas.values()].map((a) => a.id))
  const seriesPorId = new Map(dados.series.map((s) => [s.id, s.dados]))
  for (const { id, dados: a } of dados.agendamentos) {
    if (a.data < de || a.data > ate) continue
    if (a.serieId && a.ocorrencia) {
      if (!vencedores.has(id)) continue
      // Mudança de uma semana que a série já não tem (série dividida, encerrada ou excluída): não vale mais.
      const s = seriesPorId.get(a.serieId)
      if (!s || !pertenceASerie(s, a.ocorrencia)) continue
    }
    if (!dados.pacientes.has(a.pacienteId)) continue
    const chave = a.serieId && a.ocorrencia ? `${a.serieId}:${a.ocorrencia}` : id
    out.push(
      montar(
        { chave, pacienteId: a.pacienteId, data: a.data, hora: a.hora, duracaoMin: a.duracaoMin, modalidade: a.modalidade, serieId: a.serieId, ocorrencia: a.ocorrencia, agendamentoId: id, registro: a },
        a,
      ),
    )
  }

  return out.sort((x, y) => (x.data !== y.data ? (x.data < y.data ? -1 : 1) : minutosDoDia(x.hora) - minutosDoDia(y.hora)))
}

/**
 * O registro a gravar para mudar uma ocorrência: parte do que já existe (ou da ocorrência virtual)
 * e aplica a mudança. Devolve o id a usar (o do registro existente, se houver).
 */
export function registroDaOcorrencia(o: Ocorrencia, mudanca: Partial<Omit<Agendamento, 'tipo' | 'pacienteId' | 'serieId' | 'ocorrencia'>>): { id?: string; dados: Agendamento } {
  const base: Agendamento = o.registro ?? {
    tipo: 'agendamento',
    pacienteId: o.pacienteId,
    data: o.data,
    hora: o.hora,
    duracaoMin: o.duracaoMin,
    modalidade: o.modalidade,
    ...(o.serieId ? { serieId: o.serieId, ocorrencia: o.ocorrencia } : {}),
  }
  const dados: Agendamento = { ...base, ...mudanca }
  // Campos limpos com undefined não devem ir para o cofre.
  for (const k of Object.keys(dados) as (keyof Agendamento)[]) if (dados[k] === undefined) delete dados[k]
  return { id: o.agendamentoId, dados }
}

/** Remarcar guarda a data e a hora originais na primeira remarcação. */
export function remarcar(o: Ocorrencia, data: DiaISO, hora: string, duracaoMin = o.duracaoMin, modalidade = o.modalidade) {
  const remarcadaDe = o.registro?.remarcadaDe ?? { data: o.data, hora: o.hora }
  const voltouAoOriginal = remarcadaDe.data === data && remarcadaDe.hora === hora
  return registroDaOcorrencia(o, { data, hora, duracaoMin, modalidade, remarcadaDe: voltouAoOriginal ? undefined : remarcadaDe })
}

/** Horas entre o aviso e o início da sessão (negativo se avisou depois do horário). */
export function horasDeAviso(o: Pick<Ocorrencia, 'data' | 'hora'>, avisoEm: string): number {
  return (inicioLocal(o.data, o.hora).getTime() - isoLocalParaDate(avisoEm).getTime()) / 3_600_000
}

/** Sugestão de cobrança ao registrar a ausência; quem decide é a profissional. */
export function sugerirCobranca(tipo: 'falta' | 'cancelada', config: Pick<ConfigAgenda, 'cobrarFaltas' | 'horasAvisoMinimo'>, opcoes: { canceladaPor?: 'paciente' | 'profissional'; horasAviso?: number } = {}): boolean {
  if (tipo === 'falta') return config.cobrarFaltas
  if (opcoes.canceladaPor === 'profissional') return false
  return opcoes.horasAviso !== undefined && opcoes.horasAviso < config.horasAvisoMinimo
}

/**
 * Para mudar o horário fixo a partir de uma data: a série antiga termina na véspera e começa outra.
 * Assim o histórico (faltas e presenças das semanas passadas) continua preso às datas antigas.
 */
export function dividirSerie(s: SerieAgenda, aPartirDe: DiaISO, nova: Partial<Pick<SerieAgenda, 'hora' | 'duracaoMin' | 'intervaloSemanas' | 'modalidade'>> & { inicio: DiaISO }): { antiga: SerieAgenda | null; nova: SerieAgenda } {
  const fimAntiga = somarDias(aPartirDe, -1)
  const antiga = fimAntiga < s.inicio ? null : { ...s, fim: s.fim && s.fim < fimAntiga ? s.fim : fimAntiga }
  const novaSerie: SerieAgenda = { ...s, ...nova }
  if (!s.fim || s.fim < nova.inicio) delete novaSerie.fim
  return { antiga, nova: novaSerie }
}

export interface PlanoMudancas {
  /** Registros a excluir. */
  excluir: string[]
  /** Registros a regravar (mesmo id), já sem a série antiga ou presos à série nova. */
  regravar: { id: string; dados: Agendamento }[]
  /** O que a profissional precisa saber antes de confirmar (uma linha por mudança afetada). */
  avisos: string[]
}

/**
 * Ao mudar o horário fixo a partir de `aPartirDe` (ou encerrá-lo depois de `aPartirDe - 1`), as mudanças
 * já gravadas para as semanas seguintes ficariam presas a datas que a série não tem mais e
 * duplicariam a agenda. Cada uma tem um destino:
 * - se o horário novo tem sessão na mesma semana, a mudança passa para ela (a remarcada fica na data e
 *   hora que já tinha; desmarcação e registros passam para o horário novo);
 * - senão, desmarcada sai da agenda e remarcada ou com registro vira sessão avulsa;
 * - só uma troca de modalidade ou duração naquela semana: sai.
 * Registros perdedores de conflito da mesma ocorrência também saem.
 */
export function planoAoMudarSerie(
  agendamentos: ItemComId<Agendamento>[],
  serieId: string,
  aPartirDe: DiaISO,
  nova?: { id: string; dados: SerieAgenda },
  hoje: DiaISO = hojeLocal(),
): PlanoMudancas {
  const plano: PlanoMudancas = { excluir: [], regravar: [], avisos: [] }
  const daSerie = agendamentos.filter((a) => a.dados.serieId === serieId && a.dados.ocorrencia && a.dados.ocorrencia >= aPartirDe)
  const vencedores = mudancasPorOcorrencia(daSerie)
  const ids = new Set([...vencedores.values()].map((a) => a.id))
  for (const a of daSerie) if (!ids.has(a.id)) plano.excluir.push(a.id)
  const ocupadas = new Set(agendamentos.filter((a) => nova && a.dados.serieId === nova.id && a.dados.ocorrencia).map((a) => a.dados.ocorrencia!))

  for (const { id, dados: a } of vencedores.values()) {
    const quando = diaCurto(a.ocorrencia!, hoje)
    const remarcada = a.data !== a.ocorrencia || Boolean(a.remarcadaDe)
    if (!remarcada && !a.situacao) {
      plano.excluir.push(id) // só uma troca de modalidade ou duração naquela semana
      continue
    }
    const semana = inicioDaSemana(a.ocorrencia!)
    const alvo = nova ? datasDaSerie(nova.dados, semana, somarDias(semana, 6))[0] : undefined
    if (nova && alvo && !ocupadas.has(alvo)) {
      // A semana continua mexida, agora no horário novo: remarcada fica onde estava, o resto vai para o horário novo.
      ocupadas.add(alvo)
      const dados: Agendamento = remarcada
        ? { ...a, serieId: nova.id, ocorrencia: alvo }
        : { ...a, serieId: nova.id, ocorrencia: alvo, data: alvo, hora: nova.dados.hora, duracaoMin: nova.dados.duracaoMin }
      plano.regravar.push({ id, dados })
      plano.avisos.push(
        remarcada
          ? `${quando}: remarcada para ${diaCurto(a.data, hoje)} às ${a.hora}; continua assim.`
          : `${quando}: ${a.situacao === 'cancelada' ? 'desmarcada' : 'com registro'}; passa para ${diaCurto(alvo, hoje)} às ${nova.dados.hora}.`,
      )
    } else if (a.situacao === 'cancelada' && !remarcada) {
      plano.excluir.push(id)
      plano.avisos.push(`${quando}: desmarcada; sai da agenda${a.pagamento && a.pagamento.modo !== 'sem-cobranca' ? ', com a cobrança' : ''}.`)
    } else {
      const avulso: Agendamento = { ...a }
      delete avulso.serieId
      delete avulso.ocorrencia
      plano.regravar.push({ id, dados: avulso })
      plano.avisos.push(`${quando}: ${remarcada ? `remarcada para ${diaCurto(a.data, hoje)} às ${a.hora}` : 'com registro'}; fica como sessão avulsa.`)
    }
  }
  return plano
}

export interface ResumoPresenca {
  realizadas: number
  faltas: number
  faltasCobradas: number
  canceladasPaciente: number
  canceladasProfissional: number
  semRegistro: number
  /** Faltas / (realizadas + faltas), ou null sem base. */
  taxaFaltas: number | null
}

export function resumoPresenca(lista: Ocorrencia[]): ResumoPresenca {
  const r: ResumoPresenca = { realizadas: 0, faltas: 0, faltasCobradas: 0, canceladasPaciente: 0, canceladasProfissional: 0, semRegistro: 0, taxaFaltas: null }
  for (const o of lista) {
    if (o.situacao === 'realizada') r.realizadas++
    else if (o.situacao === 'falta') {
      r.faltas++
      if (o.registro?.pagamento && o.registro.pagamento.modo !== 'sem-cobranca') r.faltasCobradas++
    } else if (o.situacao === 'cancelada') {
      if (o.registro?.canceladaPor === 'profissional') r.canceladasProfissional++
      else r.canceladasPaciente++
    } else if (o.situacao === 'pendente') r.semRegistro++
  }
  const base = r.realizadas + r.faltas
  r.taxaFaltas = base > 0 ? r.faltas / base : null
  return r
}

/** Ocorrências que se sobrepõem a um horário (para avisar antes de marcar por cima). */
export function conflitos(lista: Ocorrencia[], data: DiaISO, hora: string, duracaoMin: number, ignorarChave?: string): Ocorrencia[] {
  const ini = minutosDoDia(hora)
  const fim = ini + duracaoMin
  return lista.filter((o) => {
    if (o.data !== data || o.chave === ignorarChave || o.situacao === 'cancelada') return false
    const oi = minutosDoDia(o.hora)
    return oi < fim && ini < oi + o.duracaoMin
  })
}

/** Descrição curta da série: "Toda quinta às 14:00" ou "A cada 2 semanas, quinta, às 14:00". */
export function descreverSerie(s: Pick<SerieAgenda, 'inicio' | 'hora' | 'intervaloSemanas'>): string {
  const dia = NOME_DIA[diaDaSemana(s.inicio)]
  const toda = diaDaSemana(s.inicio) === 0 || diaDaSemana(s.inicio) === 6 ? 'Todo' : 'Toda'
  if (s.intervaloSemanas <= 1) return `${toda} ${dia} às ${s.hora}`
  return `A cada ${s.intervaloSemanas} semanas, ${dia}, às ${s.hora}`
}

export const NOME_DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
export const NOME_DIA_CURTO = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
export const NOME_MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

/** "12/12" no ano corrente e "12/12/2027" fora dele (DESIGN.md). */
export function diaCurto(dia: DiaISO, hoje: DiaISO = hojeLocal()): string {
  const [a, m, d] = dia.split('-')
  return a === hoje.slice(0, 4) ? `${d}/${m}` : `${d}/${m}/${a}`
}

/** "8 a 14 de dezembro", "29 de dezembro a 4 de janeiro". */
export function rotuloSemana(segunda: DiaISO): string {
  const domingo = somarDias(segunda, 6)
  const [a1, m1, d1] = segunda.split('-').map(Number)
  const [a2, m2, d2] = domingo.split('-').map(Number)
  if (m1 === m2) return `${d1} a ${d2} de ${NOME_MES[m2 - 1]}`
  if (a1 === a2) return `${d1} de ${NOME_MES[m1 - 1]} a ${d2} de ${NOME_MES[m2 - 1]}`
  return `${d1} de ${NOME_MES[m1 - 1]} de ${a1} a ${d2} de ${NOME_MES[m2 - 1]} de ${a2}`
}

/** Hora para fala: "14h", "14h30". */
export function horaFalada(hora: string): string {
  const [h, m] = hora.split(':')
  return m === '00' ? `${Number(h)}h` : `${Number(h)}h${m}`
}

/** "hoje às 14h", "amanhã, quinta (12/12), às 14h", "na quinta (12/12) às 14h". */
export function quandoFalado(data: DiaISO, hora: string, hoje: DiaISO = hojeLocal()): string {
  const dif = diferencaDias(data, hoje)
  const dia = NOME_DIA[diaDaSemana(data)]
  const curto = diaCurto(data, hoje)
  const artigo = diaDaSemana(data) === 0 || diaDaSemana(data) === 6 ? 'no' : 'na'
  if (dif === 0) return `hoje às ${horaFalada(hora)}`
  if (dif === 1) return `amanhã, ${dia} (${curto}), às ${horaFalada(hora)}`
  return `${artigo} ${dia} (${curto}) às ${horaFalada(hora)}`
}
