// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Menstrua, Paciente, SituacaoReprodutiva } from './tipos'

/** Situações que aparecem quando a paciente menstrua (resposta "Sim"). */
export const SITUACOES_COM_MENSTRUACAO: readonly SituacaoReprodutiva[] = ['ciclando', 'contracepcao-hormonal', 'perimenopausa']

/**
 * Motivos quando não menstrua (resposta "Não"). "outro" não é uma situação do modelo: vira nao-se-aplica.
 * Não há campo de texto para ele, por decisão de produto.
 */
export const MOTIVOS_SEM_MENSTRUACAO: readonly string[] = ['gestante', 'pos-parto', 'menopausa', 'contracepcao-hormonal', 'outro', 'nao-se-aplica']

export interface RespostasCiclo {
  menstrua: Menstrua
  acompanharCiclo: boolean
  situacaoReprodutiva: SituacaoReprodutiva
}

/**
 * Traduz as respostas do cadastro para o modelo atual, sem migração. O acompanhamento do ciclo só fica ligado
 * com "Sim". "Não", "Não informado" e a falta de resposta nunca mostram fases. O gênero não entra aqui.
 */
export function interpretarMenstrua(menstrua: Menstrua | undefined, escolha: string | undefined): RespostasCiclo {
  if (menstrua === 'sim') {
    const situacao = SITUACOES_COM_MENSTRUACAO.find((s) => s === escolha) ?? 'ciclando'
    return { menstrua, acompanharCiclo: true, situacaoReprodutiva: situacao }
  }
  if (menstrua === 'nao') {
    const motivo = MOTIVOS_SEM_MENSTRUACAO.includes(escolha ?? '') && escolha !== 'outro' ? (escolha as SituacaoReprodutiva) : 'nao-se-aplica'
    return { menstrua, acompanharCiclo: false, situacaoReprodutiva: motivo }
  }
  return { menstrua: 'nao-informado', acompanharCiclo: false, situacaoReprodutiva: 'nao-se-aplica' }
}

/**
 * Respostas que o formulário mostra ao abrir um cadastro. Cadastros antigos, sem o campo `menstrua`, são lidos
 * pelo que já tinham: com ciclo ligado viram "Sim"; com a situação gestante, pós-parto ou menopausa viram "Não".
 */
export function respostasDe(p: Pick<Paciente, 'menstrua' | 'acompanharCiclo' | 'situacaoReprodutiva'>): { menstrua: Menstrua; escolha: string } {
  const situacao = p.situacaoReprodutiva
  const menstrua: Menstrua = p.menstrua ?? (p.acompanharCiclo ? 'sim' : situacao === 'nao-se-aplica' || situacao === 'ciclando' ? 'nao-informado' : 'nao')
  if (menstrua === 'sim') return { menstrua, escolha: SITUACOES_COM_MENSTRUACAO.includes(situacao) ? situacao : 'ciclando' }
  if (menstrua === 'nao') return { menstrua, escolha: MOTIVOS_SEM_MENSTRUACAO.includes(situacao) ? situacao : '' }
  return { menstrua, escolha: '' }
}
