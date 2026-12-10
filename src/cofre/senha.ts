// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Regra da senha do cofre. Vale só para criar o cofre ou trocar a senha:
 * um cofre que já existe continua abrindo com a senha que tinha.
 */

export const SENHA_MINIMA = 12

export const DICA_SENHA_NOVA =
  `Mínimo de ${SENHA_MINIMA} caracteres. Uma frase com 4 ou mais palavras soltas, como "janela café bicicleta outono", ` +
  'é fácil de lembrar e difícil de adivinhar.'

/** Devolve a mensagem de erro, ou null quando a senha nova serve. */
export function problemaSenhaNova(senha: string, confirmacao: string): string | null {
  if (senha.length < SENHA_MINIMA) return `A senha precisa de pelo menos ${SENHA_MINIMA} caracteres. Experimente uma frase com 4 ou mais palavras.`
  if (senha !== confirmacao) return 'As senhas não conferem.'
  return null
}
