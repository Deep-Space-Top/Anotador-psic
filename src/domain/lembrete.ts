// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { hojeLocal, type DiaISO } from './datas'
import { diaCurto, horaFalada, NOME_DIA, quandoFalado, diaDaSemana, type Modalidade } from './agenda'

/**
 * Lembrete pelo WhatsApp sem servidor nem conta comercial: o app monta um link wa.me com a mensagem
 * pronta e o WhatsApp do próprio aparelho abre a conversa. Quem envia é a profissional.
 * A mensagem sai do cofre em texto aberto, então o modelo padrão não traz nada clínico.
 */

/**
 * Tira um número de WhatsApp de um texto livre ("(11) 98765-4321", "+55 11 98765 4321",
 * "maria@ex.com / 11987654321"). Devolve só dígitos com o código do país, ou null.
 * Sem código de país, assume Brasil (55). Sem DDD não dá para saber: null.
 */
export function numeroWhatsApp(texto: string | undefined): string | null {
  if (!texto) return null
  const candidatos = texto.match(/\+?\d[\d\s().-]{7,}\d/g) ?? []
  for (const c of candidatos) {
    // CPF formatado (000.000.000-00) tem 11 dígitos, como um celular com DDD: não é telefone.
    if (/^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(c.trim())) continue
    const internacional = c.trim().startsWith('+')
    let d = c.replace(/\D/g, '')
    if (internacional) {
      if (d.length >= 10 && d.length <= 15) return d
      continue
    }
    // Prefixo de operadora para interurbano (0 + 2 dígitos) ou só o 0 do DDD.
    if ((d.length === 13 || d.length === 14) && d.startsWith('0')) d = d.slice(3)
    else if ((d.length === 11 || d.length === 12) && d.startsWith('0')) d = d.slice(1)
    if (d.length === 10 || d.length === 11) return `55${d}`
    if ((d.length === 12 || d.length === 13) && d.startsWith('55')) return d
  }
  return null
}

/** "+55 (11) 98765-4321" para mostrar o número que vai ser usado. */
export function formatarWhatsApp(numero: string): string {
  if (numero.startsWith('55') && (numero.length === 12 || numero.length === 13)) {
    const ddd = numero.slice(2, 4)
    const resto = numero.slice(4)
    const meio = resto.length - 4
    return `+55 (${ddd}) ${resto.slice(0, meio)}-${resto.slice(meio)}`
  }
  return `+${numero}`
}

export interface DadosLembrete {
  nome: string
  data: DiaISO
  hora: string
  modalidade: Modalidade
}

export const MARCADORES_LEMBRETE: { marcador: string; descricao: string }[] = [
  { marcador: '{nome}', descricao: 'primeiro nome (o social, se houver)' },
  { marcador: '{quando}', descricao: '"amanhã, quinta (12/12), às 14h"' },
  { marcador: '{dia}', descricao: 'dia da semana' },
  { marcador: '{data}', descricao: '12/12' },
  { marcador: '{hora}', descricao: '14h' },
  { marcador: '{modalidade}', descricao: 'presencial ou online' },
]

export function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? ''
}

export function montarMensagem(modelo: string, d: DadosLembrete, hoje: DiaISO = hojeLocal()): string {
  const valores: Record<string, string> = {
    nome: primeiroNome(d.nome),
    quando: quandoFalado(d.data, d.hora, hoje),
    dia: NOME_DIA[diaDaSemana(d.data)],
    data: diaCurto(d.data, hoje),
    hora: horaFalada(d.hora),
    modalidade: d.modalidade === 'online' ? 'online' : 'presencial',
  }
  return modelo.replace(/\{(\w+)\}/g, (todo, chave: string) => valores[chave] ?? todo)
}

/** Link que abre a conversa no WhatsApp com o texto pronto. Sem número, o WhatsApp pede o contato. */
export function linkWhatsApp(numero: string | null, texto: string): string {
  return `https://wa.me/${numero ?? ''}?text=${encodeURIComponent(texto)}`
}
