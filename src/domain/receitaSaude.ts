// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Lancamento, ResumoPeriodo } from './financeiro'
import type { Profissional } from './tipos'

/**
 * Arquivo de importação em lote do Carnê-Leão Web, que emite os recibos do Receita Saúde
 * (Manual Receita Saúde 2.1, out/2025, item 24): CSV com ";", sem cabeçalho, até 1.000 linhas, todas do
 * mesmo ano, uma linha por pagamento, 16 campos. Antes de "Importar", usar "Analisar arquivo" no e-CAC.
 */

export const LIMITE_LINHAS_LOTE = 1000
const CODIGO_RENDIMENTO = 'R01.001.001'
const OCUPACAO_PSICOLOGO = '255'

export function soDigitos(t: string | undefined): string {
  return (t ?? '').replace(/\D/g, '')
}

export function cpfValido(cpf: string | undefined): boolean {
  const d = soDigitos(cpf)
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false
  const dv = (n: number) => {
    let soma = 0
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i)
    const r = (soma * 10) % 11
    return r === 10 ? 0 : r
  }
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10])
}

export function formatarCpf(cpf: string | undefined): string {
  const d = soDigitos(cpf)
  return d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : (cpf ?? '')
}

/** Sem acentos, para não depender da codificação que o e-CAC espera. */
function ascii(t: string): string {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[;\r\n]/g, ' ')
}

export interface ProblemaLote {
  pacienteId?: string
  nome?: string
  motivo: string
}

export interface Lote {
  csv: string
  linhas: number
  incluidos: Lancamento[]
  problemas: ProblemaLote[]
}

/**
 * Monta o lote com os pagamentos do período que ainda não têm recibo emitido. Pagamentos sem CPF válido
 * ficam de fora e aparecem em `problemas`, para a pessoa corrigir na aba Pagamentos da paciente.
 */
export function montarLote(resumo: ResumoPeriodo, profissional: Profissional | undefined): Lote {
  const problemas: ProblemaLote[] = []
  const cpfProf = soDigitos(profissional?.cpf)
  if (!cpfValido(cpfProf)) problemas.push({ motivo: 'Falta o seu CPF (em "Seus dados"), o mesmo usado para entrar no Carnê-Leão.' })
  const anos = new Set(resumo.lancamentos.map((l) => l.data.slice(0, 4)))
  if (anos.size > 1) problemas.push({ motivo: 'O arquivo só pode ter pagamentos de um mesmo ano. Gere um arquivo por ano.' })

  const porPaciente = new Map(resumo.porPaciente.map((l) => [l.pacienteId, l]))
  const semCpf = new Set<string>()
  const incluidos: Lancamento[] = []
  const linhas: string[] = []
  for (const l of resumo.lancamentos) {
    if (l.recibo) continue
    const p = porPaciente.get(l.pacienteId)
    const beneficiario = soDigitos(p?.cpf)
    const pagador = soDigitos(p?.pagadorCpf) || beneficiario
    if (!cpfValido(beneficiario) || !cpfValido(pagador)) {
      if (!semCpf.has(l.pacienteId)) {
        semCpf.add(l.pacienteId)
        problemas.push({ pacienteId: l.pacienteId, nome: p?.nome, motivo: !cpfValido(beneficiario) ? 'CPF da paciente ausente ou inválido.' : 'CPF de quem paga ausente ou inválido.' })
      }
      continue
    }
    if (incluidos.length >= LIMITE_LINHAS_LOTE) {
      problemas.push({ motivo: `Mais de ${LIMITE_LINHAS_LOTE} pagamentos: gere o arquivo por mês.` })
      break
    }
    const [a, m, d] = l.data.split('-')
    const descricao = l.origemTipo === 'pacote' ? ascii(`${l.descricao} de atendimento psicologico`) : ascii(`Atendimento psicologico - ${l.descricao.toLowerCase()}/${a}`)
    linhas.push(
      [
        `${d}/${m}/${a}`,
        CODIGO_RENDIMENTO,
        OCUPACAO_PSICOLOGO,
        (l.valorCentavos / 100).toFixed(2).replace('.', ','),
        '',
        descricao.slice(0, 255),
        'PF',
        pagador,
        beneficiario,
        '',
        '',
        '',
        '',
        'S',
        cpfProf,
        '',
      ].join(';'),
    )
    incluidos.push(l)
  }
  return { csv: linhas.join('\r\n') + (linhas.length ? '\r\n' : ''), linhas: linhas.length, incluidos, problemas }
}
