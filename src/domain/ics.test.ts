// SPDX-FileCopyrightText: 2026 Space-Red-06 e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from 'vitest'
import { dobrar, gerarIcs, iniciais, tituloEvento } from './ics'
import type { Agendamento, ItemComId, SerieAgenda } from './agenda'

const item = <T,>(id: string, dados: T, hlc = '0000000001-00000-a'): ItemComId<T> => ({ id, hlc, dados })
const AGORA = new Date(Date.UTC(2026, 11, 10, 12, 0, 0))

const serie: SerieAgenda = { tipo: 'serie-agenda', pacienteId: 'p1', inicio: '2026-12-03', hora: '14:00', duracaoMin: 50, intervaloSemanas: 1, modalidade: 'presencial' }
const ag = (extra: Partial<Agendamento>): Agendamento => ({ tipo: 'agendamento', pacienteId: 'p1', data: '2026-12-10', hora: '14:00', duracaoMin: 50, modalidade: 'presencial', ...extra })
const pacientes = new Map([['p1', { nome: 'Maria da Silva Souza', status: 'ativa' as const }]])

/** Junta as linhas dobradas para conferir o conteúdo. */
const desdobrar = (ics: string) => ics.replace(/\r\n /g, '')

describe('ics', () => {
  it('iniciais e título sem dado clínico', () => {
    expect(iniciais('Maria da Silva Souza')).toBe('M. S. S.')
    expect(iniciais('Paciente Exemplo (fictícia)')).toBe('P. E. F.')
    expect(tituloEvento({ nome: 'Maria Souza', status: 'ativa' }, 'iniciais')).toBe('Sessão · M. S.')
    expect(tituloEvento({ nome: 'Maria Souza', nomeSocial: 'Mari', status: 'ativa' }, 'nome')).toBe('Sessão · Mari')
    expect(tituloEvento({ nome: 'Maria Souza', status: 'ativa' }, 'generico')).toBe('Sessão')
  })

  it('série vira RRULE, cancelada vira EXDATE e remarcada vira RECURRENCE-ID', () => {
    const ics = gerarIcs(
      [item('s1', serie)],
      [
        item('a1', ag({ serieId: 's1', ocorrencia: '2026-12-10', situacao: 'cancelada' })),
        item('a2', ag({ serieId: 's1', ocorrencia: '2026-12-17', data: '2026-12-18', hora: '10:00' })),
        item('a3', ag({ serieId: 's1', ocorrencia: '2026-12-24', data: '2026-12-24', situacao: 'falta' })),
      ],
      pacientes,
      { nomeNoCalendario: 'iniciais', agora: AGORA },
    )
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true)
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    const t = desdobrar(ics)
    expect(t).toContain('UID:s1@prontuario-livre')
    expect(t).toContain('DTSTART:20261203T140000')
    expect(t).toContain('DURATION:PT50M')
    expect(t).toContain('RRULE:FREQ=WEEKLY;INTERVAL=1')
    expect(t).toContain('EXDATE:20261210T140000')
    expect(t).toContain('RECURRENCE-ID:20261217T140000\r\nDTSTART:20261218T100000')
    expect(t).toContain('SUMMARY:Sessão · M. S. S.')
    expect(t).toContain('DTSTAMP:20261210T120000Z')
    // falta não muda o calendário
    expect(t.match(/BEGIN:VEVENT/g)).toHaveLength(2)
  })

  it('série com fim e paciente encerrada usam UNTIL', () => {
    const encerrada = new Map([['p1', { nome: 'Ana', status: 'encerrada' as const, encerramento: { data: '2026-12-20', motivo: 'alta' } }]])
    const t = desdobrar(gerarIcs([item('s1', { ...serie, intervaloSemanas: 2 })], [], encerrada, { nomeNoCalendario: 'generico', agora: AGORA }))
    expect(t).toContain('RRULE:FREQ=WEEKLY;INTERVAL=2;UNTIL=20261220T235959')
    expect(t).toContain('SUMMARY:Sessão\r\n')
    const semData = new Map([['p1', { nome: 'Ana', status: 'encerrada' as const }]])
    expect(gerarIcs([item('s1', serie)], [], semData, { nomeNoCalendario: 'generico', agora: AGORA })).not.toContain('BEGIN:VEVENT')
  })

  it('avulsos: cancelados e antigos ficam de fora', () => {
    const t = desdobrar(
      gerarIcs([], [item('x', ag({ data: '2026-12-15' })), item('y', ag({ situacao: 'cancelada' })), item('z', ag({ data: '2026-11-01' }))], pacientes, { nomeNoCalendario: 'nome', desde: '2026-12-01', agora: AGORA }),
    )
    expect(t).toContain('UID:x@prontuario-livre')
    expect(t).not.toContain('UID:y@prontuario-livre')
    expect(t).not.toContain('UID:z@prontuario-livre')
    expect(t).toContain('SUMMARY:Sessão · Maria da Silva Souza')
  })

  it('escapa vírgula e ponto e vírgula e dobra em 75 octetos', () => {
    const p = new Map([['p1', { nome: 'Ana, a; Bê', status: 'ativa' as const }]])
    const t = gerarIcs([], [item('x', ag({}))], p, { nomeNoCalendario: 'nome', agora: AGORA })
    expect(desdobrar(t)).toContain('SUMMARY:Sessão · Ana\\, a\\; Bê')
    const longa = dobrar('SUMMARY:' + 'ção'.repeat(40))
    for (const linha of longa.split('\r\n')) expect(new TextEncoder().encode(linha).length).toBeLessThanOrEqual(75)
    expect(longa.replace(/\r\n /g, '')).toBe('SUMMARY:' + 'ção'.repeat(40))
  })
})
