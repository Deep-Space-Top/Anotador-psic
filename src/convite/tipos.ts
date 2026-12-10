// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { DiaISO } from '../domain/datas'
import type { Nivel } from '../domain/tipos'

/**
 * O que trafega do diário da paciente para o prontuário, comum aos dois apps.
 * Ver docs/DIARIO.md.
 */

/** Partes do diário que a psicóloga liga no convite. Humor está sempre ligado. */
export type Modulo = 'sono' | 'menstruacao' | 'sintomas' | 'medicacao' | 'substancias'

export const MODULOS: { id: Modulo; rotulo: string; codigo: string }[] = [
  { id: 'sono', rotulo: 'Sono', codigo: 's' },
  { id: 'menstruacao', rotulo: 'Menstruação', codigo: 'm' },
  { id: 'sintomas', rotulo: 'Sintomas do ciclo', codigo: 'c' },
  { id: 'medicacao', rotulo: 'Medicação', codigo: 'r' },
  { id: 'substancias', rotulo: 'Álcool e outras drogas', codigo: 'a' },
]

export type Sangramento = 'nenhum' | 'escape' | 'leve' | 'moderado' | 'intenso'

export const ROTULO_SANGRAMENTO: Record<Sangramento, string> = {
  nenhum: 'Não',
  escape: 'Escape',
  leve: 'Leve',
  moderado: 'Moderado',
  intenso: 'Intenso',
}

/**
 * Sintomas do ciclo: itens próprios, escritos a partir dos critérios do DSM-5 para TDPM (B e C, mais o
 * prejuízo do critério D). Não é a DRSP. Humor deprimido, irritabilidade e ansiedade (B2 a B4) já vêm
 * das perguntas de humor.
 */
export type SintomaCiclo = 'oscilacao' | 'interesse' | 'concentracao' | 'cansaco' | 'apetite' | 'sono' | 'sobrecarga' | 'fisico' | 'prejuizo'

export const SINTOMAS_CICLO: { id: SintomaCiclo; rotulo: string; curto: string }[] = [
  { id: 'oscilacao', rotulo: 'Mudanças bruscas de humor, choro fácil ou sensibilidade a críticas', curto: 'Oscilação de humor' },
  { id: 'interesse', rotulo: 'Menos interesse nas coisas de sempre', curto: 'Menos interesse' },
  { id: 'concentracao', rotulo: 'Dificuldade para se concentrar', curto: 'Concentração' },
  { id: 'cansaco', rotulo: 'Cansaço ou falta de energia', curto: 'Cansaço' },
  { id: 'apetite', rotulo: 'Mais fome, comer demais ou vontade de comidas específicas', curto: 'Apetite' },
  { id: 'sono', rotulo: 'Dormir demais ou dificuldade para dormir', curto: 'Sono alterado' },
  { id: 'sobrecarga', rotulo: 'Sensação de sobrecarga ou de perder o controle', curto: 'Sobrecarga' },
  { id: 'fisico', rotulo: 'Seios doloridos, inchaço, dor nas articulações ou nos músculos', curto: 'Sintomas físicos' },
  { id: 'prejuizo', rotulo: 'Isso atrapalhou o trabalho, os estudos, a rotina ou as relações', curto: 'Prejuízo na rotina' },
]

export type Adesao = 'total' | 'parcial' | 'nenhuma'

/** Um dia do diário, como a paciente preencheu. */
export interface EntradaDiario {
  tipo: 'dia'
  data: DiaISO
  deprimido?: Nivel
  elevado?: Nivel
  irritavel?: Nivel
  ansioso?: Nivel
  horasSono?: number
  deitar?: string
  levantar?: string
  sangramento?: Sangramento
  sintomas?: Partial<Record<SintomaCiclo, Nivel>>
  adesao?: Adesao
  alcool?: boolean
  drogas?: boolean
  nota?: string
  /** Data e hora reais do preenchimento (ISO). Mostra quando o dia foi completado depois. */
  preenchidoEm: string
}

export interface EventoConsentimento {
  tipo: 'consentimento'
  versao: number
  aceitoEm: string
  modulos: Modulo[]
}

export interface EventoSaida {
  tipo: 'saida'
  em: string
}

/**
 * O que vai cifrado na caixa. `aparelho` é o id aleatório do celular que enviou: o prontuário avisa
 * quando um convite recebe de mais de um (link vazado, ou o iPhone com o diário no Safari e na Tela de Início).
 */
export type ConteudoCaixa = (EntradaDiario | EventoConsentimento | EventoSaida) & { aparelho?: string }

/** Ids dos envelopes na caixa: um por dia (opaco, ver idDoDiaNaCaixa em cripto.ts), mais o aceite do termo e a saída. */
export const ID_CONSENTIMENTO = 'consentimento'
export const ID_SAIDA = 'saida'
