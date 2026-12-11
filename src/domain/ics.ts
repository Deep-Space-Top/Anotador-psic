// SPDX-FileCopyrightText: 2026 Space-Red-06 e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { DiaISO } from './datas'
import { mudancasPorOcorrencia, pertenceASerie, type Agendamento, type ConfigAgenda, type ItemComId, type SerieAgenda } from './agenda'
import type { Paciente } from './tipos'

/**
 * Exporta a agenda em iCalendar (RFC 5545) para abrir no Google Agenda, no Calendário do iPhone
 * ou no Outlook. Horário fixo vira um evento repetido (RRULE); semana cancelada vira EXDATE e
 * semana remarcada vira um evento de exceção (RECURRENCE-ID). As horas vão sem fuso ("flutuantes"),
 * valendo a hora local de quem abre, que é o caso de um consultório.
 *
 * O arquivo sai do cofre sem cifra: por padrão o título leva só as iniciais e nada clínico.
 */

export interface OpcoesIcs {
  nomeNoCalendario: ConfigAgenda['nomeNoCalendario']
  /** Só eventos a partir deste dia (as séries continuam valendo a partir do início delas). */
  desde?: DiaISO
  agora?: Date
}

type PacienteIcs = Pick<Paciente, 'nome' | 'nomeSocial' | 'status' | 'encerramento'>

const PARTICULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e'])

export function iniciais(nome: string): string {
  return nome
    .trim()
    .split(/\s+/)
    .filter((p) => p && !PARTICULAS.has(p.toLowerCase()))
    .map((p) => p.match(/\p{L}/u)?.[0])
    .filter((l): l is string => Boolean(l))
    .map((l) => `${l.toUpperCase()}.`)
    .join(' ')
}

export function tituloEvento(p: PacienteIcs | undefined, modo: OpcoesIcs['nomeNoCalendario']): string {
  if (!p || modo === 'generico') return 'Sessão'
  const nome = p.nomeSocial || p.nome
  return modo === 'nome' ? `Sessão · ${nome}` : `Sessão · ${iniciais(nome)}`
}

function escapar(texto: string): string {
  return texto.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

/** Dobra linhas em 75 octetos (UTF-8), sem partir um caractere no meio. */
export function dobrar(linha: string): string {
  const enc = new TextEncoder()
  if (enc.encode(linha).length <= 75) return linha
  const partes: string[] = []
  let atual = ''
  let tamanho = 0
  for (const ch of linha) {
    const t = enc.encode(ch).length
    const max = partes.length === 0 ? 75 : 74
    if (tamanho + t > max) {
      partes.push(atual)
      atual = ''
      tamanho = 0
    }
    atual += ch
    tamanho += t
  }
  partes.push(atual)
  return partes.join('\r\n ')
}

function dataHora(dia: DiaISO, hora: string): string {
  return `${dia.replace(/-/g, '')}T${hora.replace(':', '')}00`
}

function carimbo(agora: Date): string {
  return agora.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

function evento(linhas: string[], campos: [string, string][]) {
  linhas.push('BEGIN:VEVENT')
  for (const [k, v] of campos) linhas.push(dobrar(`${k}:${v}`))
  linhas.push('END:VEVENT')
}

export function gerarIcs(series: ItemComId<SerieAgenda>[], agendamentos: ItemComId<Agendamento>[], pacientes: Map<string, PacienteIcs>, opcoes: OpcoesIcs): string {
  const agora = opcoes.agora ?? new Date()
  const stamp = carimbo(agora)
  const linhas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Prontuario Livre//Agenda//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Sessões (Prontuário Livre)']
  const mudancas = mudancasPorOcorrencia(agendamentos)

  for (const { id, dados: s } of series) {
    const p = pacientes.get(s.pacienteId)
    if (!p) continue
    let fim = s.fim
    if (p.status === 'encerrada') {
      if (!p.encerramento?.data) continue
      if (!fim || p.encerramento.data < fim) fim = p.encerramento.data
    }
    if (fim && fim < s.inicio) continue
    if (opcoes.desde && fim && fim < opcoes.desde) continue
    const titulo = escapar(tituloEvento(p, opcoes.nomeNoCalendario))
    const uid = `${id}@prontuario-livre`
    const regra = `FREQ=WEEKLY;INTERVAL=${Math.max(1, Math.round(s.intervaloSemanas))}${fim ? `;UNTIL=${fim.replace(/-/g, '')}T235959` : ''}`
    const daSerie = [...mudancas.values()].filter((a) => a.dados.serieId === id && pertenceASerie(s, a.dados.ocorrencia!))
    const exdates = daSerie.filter((a) => a.dados.situacao === 'cancelada').map((a) => dataHora(a.dados.ocorrencia!, s.hora))
    const campos: [string, string][] = [
      ['UID', uid],
      ['DTSTAMP', stamp],
      ['DTSTART', dataHora(s.inicio, s.hora)],
      ['DURATION', `PT${s.duracaoMin}M`],
      ['RRULE', regra],
      ['SUMMARY', titulo],
    ]
    if (s.modalidade === 'online') campos.push(['CATEGORIES', 'Online'])
    for (const ex of exdates) campos.push(['EXDATE', ex])
    evento(linhas, campos)

    for (const { dados: a } of daSerie) {
      if (a.situacao === 'cancelada') continue
      const mudou = a.data !== a.ocorrencia || a.hora !== s.hora || a.duracaoMin !== s.duracaoMin || a.modalidade !== s.modalidade
      if (!mudou) continue
      const excecao: [string, string][] = [
        ['UID', uid],
        ['DTSTAMP', stamp],
        ['RECURRENCE-ID', dataHora(a.ocorrencia!, s.hora)],
        ['DTSTART', dataHora(a.data, a.hora)],
        ['DURATION', `PT${a.duracaoMin}M`],
        ['SUMMARY', titulo],
      ]
      if (a.modalidade === 'online') excecao.push(['CATEGORIES', 'Online'])
      evento(linhas, excecao)
    }
  }

  for (const { id, dados: a } of agendamentos) {
    if (a.serieId && a.ocorrencia) continue
    if (a.situacao === 'cancelada') continue
    if (opcoes.desde && a.data < opcoes.desde) continue
    const p = pacientes.get(a.pacienteId)
    if (!p) continue
    if (p.status === 'encerrada' && (!p.encerramento?.data || a.data > p.encerramento.data)) continue
    evento(linhas, [
      ['UID', `${id}@prontuario-livre`],
      ['DTSTAMP', stamp],
      ['DTSTART', dataHora(a.data, a.hora)],
      ['DURATION', `PT${a.duracaoMin}M`],
      ['SUMMARY', escapar(tituloEvento(p, opcoes.nomeNoCalendario))],
    ])
  }

  linhas.push('END:VCALENDAR')
  return linhas.join('\r\n') + '\r\n'
}
