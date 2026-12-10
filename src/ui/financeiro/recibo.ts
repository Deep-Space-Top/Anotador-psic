// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Cofre } from '../../cofre/cofre'
import type { DiaISO } from '../../domain/datas'
import { formatarDia } from '../../domain/datas'
import { formatarReais, valorPorExtenso, type ItemRecibo, type Lancamento } from '../../domain/financeiro'
import { formatarCpf, soDigitos } from '../../domain/receitaSaude'
import { dataPorExtenso, type Documento } from '../../domain/relatorio'
import type { Paciente, Profissional } from '../../domain/tipos'
import { nomeExibido } from '../Pacientes'

/** Recibo de reembolso (plano de saúde): quem recebeu, quanto, de que sessões e a assinatura do profissional. */
export function montarRecibo(a: { paciente: Paciente; profissional?: Profissional; itens: ItemRecibo[]; hoje: DiaISO }): Documento {
  const { paciente, profissional, itens, hoje } = a
  const total = itens.reduce((s, i) => s + i.valorCentavos, 0)
  const n = itens.length
  const cobranca = paciente.cobranca
  const pagador = cobranca?.pagadorNome?.trim()
  const cpfPagador = cobranca?.pagadorCpf ? formatarCpf(cobranca.pagadorCpf) : ''
  const cpfPaciente = cobranca?.cpf ? formatarCpf(cobranca.cpf) : ''
  const cidade = profissional?.cidade?.trim()

  const quem = pagador || nomeExibido(paciente)
  const cpfQuem = (pagador ? cpfPagador : cpfPaciente) || '___'
  const sessoes = n === 1 ? '1 sessão' : `${n} sessões`
  const nomePaciente = `${nomeExibido(paciente)}${pagador && cpfPaciente ? `, CPF ${cpfPaciente}` : ''}`
  const texto = `Recebi de ${quem}, CPF ${cpfQuem}, a importância de ${formatarReais(total)} (${valorPorExtenso(total)}), referente a ${sessoes} de atendimento psicológico de ${nomePaciente}.`

  const assinatura: string[] = []
  if (profissional?.nome) assinatura.push(profissional.nome)
  if (profissional?.cpf && soDigitos(profissional.cpf)) assinatura.push(`CPF ${formatarCpf(profissional.cpf)}`)
  if (profissional?.crp) assinatura.push(`Psicólogo(a) · CRP ${profissional.crp}`)

  return {
    titulo: 'Recibo',
    secoes: [
      {
        titulo: 'Valor recebido',
        blocos: [
          { tipo: 'paragrafo', texto },
          { tipo: 'lista', itens: itens.map((i) => `${formatarDia(i.data)} · ${formatarReais(i.valorCentavos)}`) },
        ],
      },
    ],
    local: `${cidade ? `${cidade}, ` : ''}${dataPorExtenso(hoje)}.`,
    assinatura,
    rodape: 'Recibo para reembolso de despesa com atendimento psicológico. Para dedução no Imposto de Renda vale o recibo emitido no Receita Saúde.',
  }
}

/** Marca (ou desmarca) o recibo emitido no Receita Saúde de um lançamento: sessão ou pacote. */
export async function marcarRecibo(cofre: Cofre, lancamento: Lancamento, recibo: boolean): Promise<void> {
  if (lancamento.origemTipo === 'sessao') {
    const s = cofre.obter(lancamento.origem, 'sessao')
    if (s?.dados.pagamento) await cofre.salvar({ ...s.dados, pagamento: { ...s.dados.pagamento, recibo } }, lancamento.origem)
  } else {
    const p = cofre.obter(lancamento.origem, 'pacote')
    if (p) await cofre.salvar({ ...p.dados, recibo }, lancamento.origem)
  }
}
