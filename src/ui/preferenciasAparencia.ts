// SPDX-FileCopyrightText: 2026 Space-Red-06 e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Preferências de aparência deste aparelho (DESIGN.md, Acessibilidade): tema, tamanho do texto, fonte,
 * espaçamento, contraste, cor principal e paleta para daltonismo. Ficam no localStorage, fora do cofre:
 * não são dado clínico e precisam valer antes do desbloqueio.
 */
export type Tema = 'auto' | 'claro' | 'escuro'
export type Fonte = 'sistema' | 'legivel' | 'serifada'
export type CorPrincipal = 'azul' | 'verde' | 'roxo' | 'grafite'
export type PaletaCores = 'padrao' | 'vermelho-verde' | 'azul-amarelo'

export interface Aparencia {
  tema: Tema
  /** Porcentagem do tamanho do texto na raiz (100 = padrão do navegador). */
  tamanho: number
  fonte: Fonte
  espacoAmplo: boolean
  contrasteAlto: boolean
  cor: CorPrincipal
  paleta: PaletaCores
}

export const TAMANHOS = [100, 112.5, 125, 137.5, 150] as const

export const APARENCIA_PADRAO: Aparencia = {
  tema: 'auto',
  tamanho: 100,
  fonte: 'sistema',
  espacoAmplo: false,
  contrasteAlto: false,
  cor: 'azul',
  paleta: 'padrao',
}

/** Mesma chave lida por public/aparencia-inicial.js, que aplica os atributos antes do CSS desenhar a tela. */
const CHAVE = 'prontuario-livre.aparencia'

const um = <T extends string>(v: unknown, validos: readonly T[], padrao: T): T => (validos.includes(v as T) ? (v as T) : padrao)

/** Lê as preferências salvas, descartando o que não for reconhecido (valor velho ou editado à mão). */
export function sanearAparencia(bruto: unknown): Aparencia {
  const x = bruto && typeof bruto === 'object' ? (bruto as Record<string, unknown>) : {}
  const p = APARENCIA_PADRAO
  return {
    tema: um(x.tema, ['auto', 'claro', 'escuro'], p.tema),
    tamanho: (TAMANHOS as readonly number[]).includes(x.tamanho as number) ? (x.tamanho as number) : p.tamanho,
    fonte: um(x.fonte, ['sistema', 'legivel', 'serifada'], p.fonte),
    espacoAmplo: x.espacoAmplo === true,
    contrasteAlto: x.contrasteAlto === true,
    cor: um(x.cor, ['azul', 'verde', 'roxo', 'grafite'], p.cor),
    paleta: um(x.paleta, ['padrao', 'vermelho-verde', 'azul-amarelo'], p.paleta),
  }
}

export function lerAparencia(): Aparencia {
  try {
    return sanearAparencia(JSON.parse(localStorage.getItem(CHAVE) ?? 'null'))
  } catch {
    return APARENCIA_PADRAO
  }
}

/** Aplica na raiz do documento: atributos data-* lidos pelo aparencia.css e o tamanho da fonte. */
export function aplicarAparencia(a: Aparencia, raiz: HTMLElement = document.documentElement): void {
  const d = raiz.dataset
  const definir = (chave: string, valor: string, padrao: string) => {
    if (valor === padrao) delete d[chave]
    else d[chave] = valor
  }
  definir('tema', a.tema, 'auto')
  definir('fonte', a.fonte, 'sistema')
  definir('cor', a.cor, 'azul')
  definir('paleta', a.paleta, 'padrao')
  definir('espaco', a.espacoAmplo ? 'amplo' : '', '')
  definir('contraste', a.contrasteAlto ? 'alto' : '', '')
  raiz.style.fontSize = a.tamanho === 100 ? '' : `${a.tamanho}%`
  // Barra do navegador e da janela do app instalado na cor principal do tema escolhido.
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  const primaria = getComputedStyle(raiz).getPropertyValue('--primaria').trim()
  if (meta && primaria) meta.content = primaria
}

export function salvarAparencia(a: Aparencia): void {
  aplicarAparencia(a)
  try {
    localStorage.setItem(CHAVE, JSON.stringify(a))
  } catch {
    // Armazenamento cheio ou bloqueado: vale só nesta abertura.
  }
}
