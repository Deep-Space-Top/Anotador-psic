// SPDX-FileCopyrightText: 2026 Space-Red-06 e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { diferencaDias, hojeLocal, type DiaISO } from '../domain/datas'

/** Dias para trás que a paciente ainda pode preencher ou corrigir. */
export const DIAS_EDITAVEIS = 7

export function podeEditar(dia: DiaISO, hoje = hojeLocal()): boolean {
  const d = diferencaDias(hoje, dia)
  return d >= 0 && d <= DIAS_EDITAVEIS
}

/**
 * Dia que a tela "Hoje" deve mostrar quando a data do aparelho muda com o diário aberto (passou da
 * meia-noite com o app em segundo plano). Quem estava no dia de hoje, sem nada por salvar, vai para o
 * dia novo; um rascunho por salvar fica onde está (o rótulo passa a dizer "Ontem").
 */
export function diaAoVirar(data: DiaISO, hojeAntes: DiaISO, hojeAgora: DiaISO, sujo: boolean): DiaISO {
  return hojeAgora !== hojeAntes && data === hojeAntes && !sujo ? hojeAgora : data
}

const noMeioDoDia = (dia: DiaISO) => new Date(`${dia}T12:00:00`)

/** "qua., 10 de dez." */
export function diaPorExtenso(dia: DiaISO): string {
  return noMeioDoDia(dia).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' })
}

/** "Hoje", "Ontem" ou "Há 3 dias". */
export function distancia(dia: DiaISO, hoje = hojeLocal()): string {
  const d = diferencaDias(hoje, dia)
  if (d === 0) return 'Hoje'
  if (d === 1) return 'Ontem'
  return `Há ${d} dias`
}

export function mesPorExtenso(ano: number, mes: number): string {
  const t = new Date(ano, mes, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** "hoje às 08:12", "ontem às 21:40" ou "03/12 às 10:00". */
export function quando(iso: string, agora = new Date()): string {
  const d = new Date(iso)
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  const dif = diferencaDias(hojeLocal(agora), hojeLocal(d))
  if (dif === 0) return `hoje às ${hora}`
  if (dif === 1) return `ontem às ${hora}`
  return `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${hora}`
}

/** Evento diário no calendário do celular (.ics), com alarme na hora. Substitui a notificação push. */
export function lembreteIcs(hora: string, endereco: string, agora = new Date()): string {
  const [h, m] = hora.split(':').map(Number)
  const inicio = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate(), h, m)
  if (inicio <= agora) inicio.setDate(inicio.getDate() + 1)
  const p = (n: number) => String(n).padStart(2, '0')
  const local = `${inicio.getFullYear()}${p(inicio.getMonth() + 1)}${p(inicio.getDate())}T${p(h)}${p(m)}00`
  const fim = `${inicio.getFullYear()}${p(inicio.getMonth() + 1)}${p(inicio.getDate())}T${p(h)}${p(Math.min(59, m + 5))}00`
  const carimbo = agora.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Prontuario Livre//Diario//PT-BR',
    'BEGIN:VEVENT',
    `UID:diario-${carimbo}@prontuario-livre`,
    `DTSTAMP:${carimbo}`,
    `DTSTART:${local}`,
    `DTEND:${fim}`,
    'RRULE:FREQ=DAILY',
    'SUMMARY:Preencher o diário',
    `DESCRIPTION:Leva menos de um minuto. ${endereco}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Preencher o diário',
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}

export function baixar(nome: string, conteudo: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }))
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
