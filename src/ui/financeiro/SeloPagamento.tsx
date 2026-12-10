// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { rotuloEstado, type EstadoPagamento } from '../../domain/financeiro'
import './financeiro.css'

const CLASSE: Record<EstadoPagamento['tipo'], string> = {
  pago: 'selo-pago',
  pendente: 'selo-pendente',
  pacote: 'selo-pacote',
  'sem-cobranca': 'selo-neutro',
  'nao-informado': 'selo-neutro',
}

/** Situação do pagamento de uma sessão, com texto (a cor nunca é o único sinal). */
export function SeloPagamento({ estado }: { estado: EstadoPagamento | undefined }) {
  if (!estado || estado.tipo === 'nao-informado') return null
  const pacoteSemPagar = estado.tipo === 'pacote' && !estado.pagoEm
  return <span className={`selo ${pacoteSemPagar ? 'selo-pendente' : CLASSE[estado.tipo]}`}>{rotuloEstado(estado)}</span>
}
