// SPDX-FileCopyrightText: 2026 Space-Red-06 e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Registro, TipoRegistro } from '../domain/tipos'
import { cifrar, decifrar, desembrulharChave, embrulharChave, gerarChaveCofre, importarChaveAes, ITERACOES_PBKDF2, type ChaveEmbrulhada, type Envelope } from './cripto'

/**
 * Arquivo de transferência de uma paciente para outro psicólogo que também use o Prontuário Livre (Código de Ética,
 * art. 15: zelar pelo destino dos arquivos ao interromper o trabalho). Leva o prontuário cifrado com uma
 * senha combinada à parte, nunca no mesmo canal do arquivo. Registro restrito e pagamentos não vão.
 */

export interface ArquivoTransferencia {
  formato: 'prontuario-livre-transferencia'
  versao: 1
  criadoEm: string
  chave: ChaveEmbrulhada
  conteudo: Envelope
}

export interface ConteudoTransferencia {
  paciente: Registro & { tipo: 'paciente' }
  registros: Registro[]
}

const ID = 'transferencia'

/**
 * O que vai para o outro psicólogo, tipo a tipo. É um Record de todos os tipos de propósito: um tipo novo de
 * registro só compila depois de alguém decidir aqui se ele sai do consultório (lista de inclusão, nunca de
 * exclusão). 'paciente' vai à parte, sem o combinado de cobrança.
 */
export const VAI_NA_TRANSFERENCIA: Record<TipoRegistro, boolean> = {
  paciente: false,
  medicacao: true,
  alergia: true,
  alerta: true,
  sessao: true, // sem o pagamento
  menstruacao: true,
  diario: true,
  documento: true,
  escala: true, // PHQ-9 e GAD-7: as respostas fazem parte do acompanhamento
  restrito: false, // anotação pessoal do profissional
  pacote: false,
  fechamento: false,
  profissional: false,
  'serie-agenda': false, // agenda e cobrança de falta ficam no consultório
  agendamento: false,
  'config-agenda': false,
  convite: false, // segredo e chave privada da caixa do diário: nunca saem do cofre
}

/**
 * Deixa só o que pode sair do consultório: os tipos marcados em VAI_NA_TRANSFERENCIA, sessões sem o pagamento
 * e a paciente sem o combinado de cobrança (com os CPFs). Aplicado ao criar o arquivo e de novo ao abrir.
 */
export function semDadosDoConsultorio(c: ConteudoTransferencia): ConteudoTransferencia {
  const { cobranca: _c, ...paciente } = c.paciente
  const registros: Registro[] = []
  for (const r of c.registros) {
    if (!('pacienteId' in r) || VAI_NA_TRANSFERENCIA[r.tipo] !== true) continue
    if (r.tipo === 'sessao') {
      const { pagamento: _p, ...s } = r
      registros.push(s)
    } else registros.push(r)
  }
  return { paciente, registros }
}

export async function criarTransferencia(conteudo: ConteudoTransferencia, senha: string, iteracoes = ITERACOES_PBKDF2): Promise<string> {
  const bruta = gerarChaveCofre()
  const criadoEm = new Date().toISOString()
  const env = await cifrar(await importarChaveAes(bruta), ID, criadoEm, semDadosDoConsultorio(conteudo))
  const arquivo: ArquivoTransferencia = { formato: 'prontuario-livre-transferencia', versao: 1, criadoEm, chave: await embrulharChave(bruta, senha, iteracoes), conteudo: env }
  return JSON.stringify(arquivo)
}

export function ehTransferencia(texto: string): boolean {
  return texto.trimStart().startsWith('{') && texto.includes('"prontuario-livre-transferencia"')
}

export async function abrirTransferencia(texto: string, senha: string): Promise<ConteudoTransferencia> {
  let arq: ArquivoTransferencia
  try {
    arq = JSON.parse(texto)
  } catch {
    throw new Error('Arquivo de transferência ilegível.')
  }
  if (arq?.formato !== 'prontuario-livre-transferencia' || arq.versao !== 1) throw new Error('Este arquivo não é uma transferência do Prontuário Livre.')
  const bruta = await desembrulharChave(arq.chave, senha)
  const c = await decifrar<ConteudoTransferencia>(await importarChaveAes(bruta), arq.conteudo)
  if (c?.paciente?.tipo !== 'paciente' || !Array.isArray(c.registros)) throw new Error('Transferência incompleta.')
  return c
}

/**
 * Prepara os registros para entrar em outro cofre: ids novos, pacienteId trocado e campos que não fazem
 * sentido no outro consultório removidos (pagamento das sessões, combinado de cobrança).
 */
export function registrosParaNovoCofre(c: ConteudoTransferencia, novoPacienteId: string): { paciente: Registro & { tipo: 'paciente' }; registros: Registro[] } {
  const limpo = semDadosDoConsultorio(c)
  const registros = limpo.registros.map((r) => ({ ...r, pacienteId: novoPacienteId }) as Registro)
  return { paciente: { ...limpo.paciente, status: 'ativa', encerramento: undefined }, registros }
}
