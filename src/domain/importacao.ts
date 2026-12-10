// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { diferencaDias, ehDiaValido, type DiaISO } from './datas'
import type { Alergia, Alerta, Medicacao, Menstruacao, NivelRisco, Paciente, Registro, RegistroRestrito, Sessao } from './tipos'

/**
 * Transforma texto solto (OCR de foto, Word, PDF, bloco de notas) em blocos que o profissional confere
 * antes de salvar. Reconhece marcadores ("#sessao 12/03", "Medicação:", "[Plano]", "## Demanda") e, sem
 * eles, separa sessões pelas datas no começo da linha. O que não der para classificar vira sessão sem
 * data, para a pessoa decidir na revisão. Nada é salvo sem passar pela revisão.
 */

export type Destino = 'sessao' | 'demanda' | 'objetivos' | 'medicacao' | 'alergia' | 'observacao' | 'restrito' | 'menstruacao' | 'ignorar'

export const ROTULO_DESTINO: Record<Destino, string> = {
  sessao: 'Sessão (evolução)',
  demanda: 'Avaliação da demanda',
  objetivos: 'Objetivos',
  medicacao: 'Medicação',
  alergia: 'Alergia',
  observacao: 'Observação',
  restrito: 'Registro restrito',
  menstruacao: 'Menstruação (início)',
  ignorar: 'Não importar',
}

export interface Bloco {
  id: string
  destino: Destino
  data?: DiaISO
  texto: string
  intervencoes?: string
  plano?: string
  risco?: NivelRisco
  /** Medicação já separada em nome, dose e frequência. */
  medicacao?: { nome: string; dose: string; frequencia?: string }
  /** Por que caiu neste destino, para a revisão mostrar. */
  como: 'marcador' | 'data' | 'nenhum'
  /** Marcador original, quando houve ("Queixa principal"). */
  marcador?: string
}

type Acao =
  | { tipo: 'novo'; destino: Destino }
  | { tipo: 'campo'; campo: 'data' | 'intervencoes' | 'plano' | 'risco' | 'evolucao' }

/** Normaliza para comparar: minúsculas, sem acento, sem pontuação nas pontas, espaços simples. */
export function normalizar(t: string): string {
  return t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–—:.#@[\]]+|[\s\-–—:.[\]]+$/g, '')
}

// "Paciente:" fica de fora: aparece no meio do relato ("Paciente: relata cansaço").
const ROTULOS_DE_NOME = ['nome', 'nome da paciente', 'nome do paciente', 'nome completo']

const MARCADORES: [string[], Acao][] = [
  [['sessao', 'atendimento', 'consulta', 'encontro', 'registro de sessao', 'registro da sessao'], { tipo: 'novo', destino: 'sessao' }],
  [['evolucao', 'evolucao da sessao', 'relato', 'resumo', 'resumo da sessao'], { tipo: 'campo', campo: 'evolucao' }],
  [['data', 'dia', 'data da sessao', 'data do atendimento'], { tipo: 'campo', campo: 'data' }],
  [['intervencao', 'intervencoes', 'procedimento', 'procedimentos', 'tecnicas', 'tecnicas utilizadas', 'conduta', 'procedimentos e intervencoes'], { tipo: 'campo', campo: 'intervencoes' }],
  [['plano', 'plano para a proxima sessao', 'plano para proxima sessao', 'proxima sessao', 'tarefa', 'tarefas', 'combinados', 'combinado', 'para casa'], { tipo: 'campo', campo: 'plano' }],
  [['risco', 'avaliacao de risco', 'risco avaliado', 'risco de suicidio'], { tipo: 'campo', campo: 'risco' }],
  [['demanda', 'queixa', 'queixa principal', 'motivo', 'motivo da consulta', 'motivo do atendimento', 'motivo da procura', 'avaliacao da demanda', 'anamnese', 'historia', 'historico', 'historia clinica', 'hipotese', 'hipotese diagnostica'], { tipo: 'novo', destino: 'demanda' }],
  [['objetivo', 'objetivos', 'meta', 'metas', 'objetivos terapeuticos', 'objetivos do trabalho', 'plano terapeutico'], { tipo: 'novo', destino: 'objetivos' }],
  [['medicacao', 'medicacoes', 'medicamento', 'medicamentos', 'remedio', 'remedios', 'medicacao em uso', 'medicacoes em uso', 'uso de medicacao', 'psicofarmacos', 'farmacos'], { tipo: 'novo', destino: 'medicacao' }],
  [['alergia', 'alergias', 'alergico', 'alergica'], { tipo: 'novo', destino: 'alergia' }],
  [['obs', 'observacao', 'observacoes', 'nota', 'notas', 'alerta', 'alertas', 'importante', 'atencao'], { tipo: 'novo', destino: 'observacao' }],
  [['restrito', 'registro restrito', 'privado', 'pessoal', 'anotacao pessoal', 'anotacoes pessoais', 'nota pessoal', 'supervisao'], { tipo: 'novo', destino: 'restrito' }],
  [['dum', 'menstruacao', 'ultima menstruacao', 'data da ultima menstruacao', 'menstruou', 'inicio da menstruacao'], { tipo: 'novo', destino: 'menstruacao' }],
  [[...ROTULOS_DE_NOME, 'idade', 'crp', 'psicologa', 'psicologo', 'prontuario', 'prontuario psicologico', 'ficha', 'ficha de atendimento', 'data de nascimento', 'nascimento', 'telefone', 'cpf', 'endereco'], { tipo: 'novo', destino: 'ignorar' }],
]

const DICIONARIO = new Map<string, Acao>()
for (const [nomes, acao] of MARCADORES) for (const n of nomes) DICIONARIO.set(n, acao)

/** "Sessão 3", "3ª sessão", "Sessão nº 12" também abrem sessão. */
function acaoDoMarcador(rotulo: string): Acao | undefined {
  const n = normalizar(rotulo)
  const direta = DICIONARIO.get(n) ?? DICIONARIO.get(n.replace(/s$/, ''))
  if (direta) return direta
  if (/^(sessao|atendimento|consulta)\s*(n[ºo°.]?\s*)?\d+$/.test(n) || /^\d+\s*[ªao°]?\s*(sessao|atendimento|consulta)$/.test(n)) return { tipo: 'novo', destino: 'sessao' }
  return undefined
}

const MESES: Record<string, number> = {
  janeiro: 1, jan: 1, fevereiro: 2, fev: 2, marco: 3, mar: 3, abril: 4, abr: 4, maio: 5, mai: 5, junho: 6, jun: 6,
  julho: 7, jul: 7, agosto: 8, ago: 8, setembro: 9, set: 9, outubro: 10, out: 10, novembro: 11, nov: 11, dezembro: 12, dez: 12,
}

export interface ContextoData {
  /** Ano para datas sem ano ("12/03"). */
  ano: number
  hoje: DiaISO
  /** Última data lida no documento: anotações seguem em ordem, então "07/01" depois de "20/12/2024" é 2025. */
  ultima?: DiaISO
}

function montar(ano: number, mes: number, dia: number): DiaISO | undefined {
  const d = `${String(ano).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
  return ehDiaValido(d) ? d : undefined
}

function anoCompleto(a: string): number {
  const n = Number(a)
  return a.length <= 2 ? (n > 70 ? 1900 + n : 2000 + n) : n
}

/** Sem ano: usa o do contexto e, se cair no futuro, o anterior (anotações são do passado). */
function semAno(ctx: ContextoData, mes: number, dia: number): DiaISO | undefined {
  const d = montar(ctx.ano, mes, dia)
  if (!d) return undefined
  if (d > ctx.hoje) return montar(ctx.ano - 1, mes, dia)
  if (ctx.ultima && diferencaDias(ctx.ultima, d) > 60) {
    const seguinte = montar(ctx.ano + 1, mes, dia)
    if (seguinte && seguinte <= ctx.hoje) return seguinte
  }
  return d
}

const RE_NUM = /^(\d{1,2})([/.-])(\d{1,2})(?:\2(\d{2}|\d{4}))?(?![\d/.-]\d)/
const RE_ISO = /^(\d{4})-(\d{2})-(\d{2})(?!\d)/
const RE_EXTENSO = /^(\d{1,2})(?:º|°)?\s*(?:de\s+)?([a-zç]{3,9})\.?(?:\s*(?:de\s+)?(\d{4}))?(?![a-z])/i

/** Lê uma data no começo do texto; devolve a data e o que sobra depois dela. */
export function lerDataNoInicio(texto: string, ctx: ContextoData): { dia: DiaISO; resto: string } | undefined {
  const t = texto.replace(/^[\s(]+/, '')
  let m = RE_ISO.exec(t)
  let dia: DiaISO | undefined
  if (m) dia = montar(Number(m[1]), Number(m[2]), Number(m[3]))
  if (!dia && (m = RE_NUM.exec(t))) {
    // Sem ano, só "12/03": "1.5 mg" e "3-4 vezes" não são datas.
    if (m[4]) dia = montar(anoCompleto(m[4]), Number(m[3]), Number(m[1]))
    else if (m[2] === '/') dia = semAno(ctx, Number(m[3]), Number(m[1]))
  }
  if (!dia && (m = RE_EXTENSO.exec(t))) {
    const mes = MESES[normalizar(m[2])]
    if (mes) dia = m[3] ? montar(Number(m[3]), mes, Number(m[1])) : semAno(ctx, mes, Number(m[1]))
  }
  if (!dia || !m) return undefined
  return { dia, resto: t.slice(m[0].length).replace(/^[\s)\-–—:,.|]+/, '') }
}

/** Procura uma data nos primeiros caracteres (por exemplo em "Sessão 3 - 12/03/2025"). */
function procurarData(texto: string, ctx: ContextoData): { dia: DiaISO; resto: string } | undefined {
  const limite = Math.min(texto.length, 40)
  for (let i = 0; i < limite; i++) {
    if (i > 0 && /\d/.test(texto[i - 1])) continue
    if (!/\d/.test(texto[i])) continue
    const r = lerDataNoInicio(texto.slice(i), ctx)
    if (r) return { dia: r.dia, resto: (texto.slice(0, i).replace(/[\s\-–—:,.|]+$/, '') + ' ' + r.resto).trim() }
  }
  return undefined
}

const RE_HASHTAG = /^\s*[#@]([\p{L}][\p{L}\d_-]*(?:\s+[\p{L}][\p{L}\d_-]*)?)\s*[:\-–—]?\s*(.*)$/u
const RE_COLCHETE = /^\s*\[([^\]]{1,40})\]\s*[:\-–—]?\s*(.*)$/
const RE_TITULO = /^\s*#{1,6}\s+(.+?)\s*:?\s*$/
const RE_ROTULO = /^\s*(?:[-•*]\s*)?(?:\*\*|__)?([\p{L}][\p{L}\d ºª°/.]{0,40}?)(?:\*\*|__)?\s*[:：]\s*(?:\*\*|__)?\s*(.*)$/u
const RE_SO_ROTULO = /^\s*(?:\*\*|__)?([\p{L}][\p{L}\d ºª°/.\-–—]{0,40}?)(?:\*\*|__)?\s*$/u
const RE_DATA_QQ = /\d{1,4}[/.-]\d{1,2}(?:[/.-]\d{2,4})?/

interface Marcado {
  acao: Acao
  rotulo: string
  resto: string
}

/** Reconhece um marcador no começo da linha. Rótulo com dois-pontos só conta se estiver no dicionário. */
function lerMarcador(linha: string): Marcado | undefined {
  const tentar = (rotulo: string, resto: string): Marcado | undefined => {
    const acao = acaoDoMarcador(rotulo)
    if (acao) return { acao, rotulo: rotulo.trim(), resto: resto.trim() }
    // "Sessão 12/03/2025", "Sessão do dia 12/03": a data vai para o resto.
    const data = RE_DATA_QQ.exec(rotulo)
    if (!data) return undefined
    const semData = rotulo.replace(RE_DATA_QQ, ' ').replace(/\s+(do dia|no dia|dia|de|em)\s*$/i, '').trim()
    const acao2 = semData ? acaoDoMarcador(semData) : undefined
    return acao2 ? { acao: acao2, rotulo: semData, resto: `${data[0]} ${resto}`.trim() } : undefined
  }
  let m = RE_TITULO.exec(linha)
  if (m) {
    const r = tentar(m[1], '')
    if (r) return r
  }
  m = RE_HASHTAG.exec(linha)
  if (m) {
    // "#sessao 12/03" (palavra única) ou "#queixa principal: ..."
    const partes = m[1].split(/\s+/)
    const r = tentar(m[1], m[2]) ?? tentar(partes[0], [partes.slice(1).join(' '), m[2]].filter(Boolean).join(' '))
    if (r) return r
  }
  m = RE_COLCHETE.exec(linha)
  if (m) {
    const r = tentar(m[1], m[2])
    if (r) return r
  }
  m = RE_ROTULO.exec(linha)
  if (m) {
    const r = tentar(m[1], m[2])
    if (r) return r
  }
  m = RE_SO_ROTULO.exec(linha)
  if (m) {
    const r = tentar(m[1], '')
    if (r) return r
  }
  return undefined
}

/**
 * Linha que começa com data abre uma entrada nova quando a data está sozinha, vem seguida de separador
 * ("12/03 - ...", "12/03: ...") ou de frase com maiúscula ("12/03 Paciente relata"). Assim "1/2 comprimido"
 * não vira sessão.
 */
function abreEntrada(linha: string, resto: string): boolean {
  const t = linha.trim()
  if (!resto) return true
  if (/^\(?\d{1,4}[/.-]\d{1,2}(?:[/.-]\d{2,4})?\)?\s*[-–—:|.]/.test(t)) return true
  if (/^\d{1,2}\s+de\s+\p{L}+/u.test(t)) return true
  return /^\p{Lu}/u.test(resto)
}

const RISCOS: [RegExp, NivelRisco][] = [
  [/nao avaliad/, 'nao-avaliado'],
  [/(ausente|sem risco|nenhum|nega|^nao$|^nao\b)/, 'ausente'],
  [/(alto|grave|elevado|iminente)/, 'alto'],
  [/(moderad|medio)/, 'moderado'],
  [/(baixo|leve)/, 'baixo'],
]

export function lerRisco(texto: string): NivelRisco | undefined {
  const n = normalizar(texto)
  for (const [re, nivel] of RISCOS) if (re.test(n)) return nivel
  return undefined
}

const RE_DOSE = /(\d+(?:[.,]\d+)?\s*(?:mg|mcg|µg|ug|g|ml|ui|gotas?|gts|cp|comp(?:rimidos?)?|caps(?:ulas?)?)\b(?:\s*\/\s*(?:dia|d|ml))?)/i

export function lerMedicacao(texto: string): { nome: string; dose: string; frequencia?: string } {
  const t = texto.replace(/^\s*[-•*\d.)]+\s+/, '').trim()
  const m = RE_DOSE.exec(t)
  if (!m) return { nome: t, dose: '' }
  const nome = t.slice(0, m.index).replace(/[\s,\-–—:]+$/, '').trim()
  const frequencia = t.slice(m.index + m[0].length).replace(/^[\s,\-–—:;·(]+|[\s)]+$/g, '').trim()
  return { nome: nome || t, dose: m[1].replace(/\s+/g, ' ').trim(), frequencia: frequencia || undefined }
}

/** Separa uma lista de medicações numa linha ("sertralina 50 mg, clonazepam 0,5 mg à noite"). */
export function separarItens(texto: string): string[] {
  const partes = texto
    .split(/\s*;\s*|\n/)
    .flatMap((p) => p.split(/,\s+(?=\p{L})/u))
    .map((p) => p.replace(/^\s*[-•*]\s*/, '').trim())
    .filter(Boolean)
  const out: string[] = []
  for (const p of partes) {
    if (out.length && !RE_DOSE.test(p) && RE_DOSE.test(out[out.length - 1])) out[out.length - 1] += `, ${p}`
    else out.push(p)
  }
  return out
}

let contador = 0
const novoId = () => `b${Date.now().toString(36)}${(contador++).toString(36)}`

const LISTAS: Destino[] = ['medicacao', 'alergia']

export function analisarTexto(bruto: string, ctx: ContextoData): Bloco[] {
  const linhas = bruto.replace(/\r\n?/g, '\n').replace(/ /g, ' ').split('\n').map((l) => l.replace(/\s+$/, ''))
  const blocos: Bloco[] = []
  let atual: Bloco | null = null
  let campo: 'texto' | 'intervencoes' | 'plano' = 'texto'
  let brancos = 0
  let anoCorrente = ctx.ano
  let ultima: DiaISO | undefined

  const c = (): ContextoData => ({ ...ctx, ano: anoCorrente, ultima })
  const anotarAno = (d?: DiaISO) => {
    if (d) {
      anoCorrente = Number(d.slice(0, 4))
      ultima = d
    }
  }
  const abrir = (destino: Destino, como: Bloco['como'], marcador?: string, data?: DiaISO): Bloco => {
    fechar()
    atual = { id: novoId(), destino, texto: '', como, marcador, data }
    campo = 'texto'
    anotarAno(data)
    return atual
  }
  const fechar = () => {
    const a = atual as Bloco | null
    if (a) {
      a.texto = a.texto.replace(/\n{3,}/g, '\n\n').trim()
      if (a.intervencoes) a.intervencoes = a.intervencoes.trim()
      if (a.plano) a.plano = a.plano.trim()
      if (a.texto || a.intervencoes || a.plano || a.data) blocos.push(a)
    }
    atual = null
  }
  const acrescentar = (b: Bloco, texto: string) => {
    const k = campo
    const anterior = k === 'texto' ? b.texto : (b[k] ?? '')
    const sep = anterior ? (brancos > 0 ? '\n\n' : '\n') : ''
    const novo = anterior + sep + texto
    if (k === 'texto') b.texto = novo
    else b[k] = novo
  }
  const itensDeLista = (destino: Destino, texto: string, marcador: string, como: Bloco['como']) => {
    for (const item of separarItens(texto)) {
      fechar()
      const b: Bloco = { id: novoId(), destino, texto: item, como, marcador }
      if (destino === 'medicacao') b.medicacao = lerMedicacao(item)
      blocos.push(b)
    }
  }
  const sessaoAtual = (): Bloco | null => {
    const a = atual as Bloco | null
    return a && a.destino === 'sessao' ? a : null
  }

  for (const linha of linhas) {
    if (!linha.trim()) {
      brancos++
      const a = atual as Bloco | null
      if (a && LISTAS.includes(a.destino)) fechar()
      continue
    }
    const marcado = lerMarcador(linha)
    if (marcado) {
      const { acao, rotulo, resto } = marcado
      if (acao.tipo === 'novo') {
        if (acao.destino === 'ignorar') {
          fechar()
          blocos.push({ id: novoId(), destino: 'ignorar', texto: [rotulo, resto].filter(Boolean).join(': '), como: 'marcador', marcador: rotulo })
        } else if (LISTAS.includes(acao.destino)) {
          fechar()
          if (resto) itensDeLista(acao.destino, resto, rotulo, 'marcador')
          atual = { id: novoId(), destino: acao.destino, texto: '', como: 'marcador', marcador: rotulo }
        } else {
          const achada = procurarData(resto, c())
          const b = abrir(acao.destino, 'marcador', rotulo, achada?.dia)
          const texto = achada ? achada.resto : resto
          if (texto) b.texto = texto
        }
      } else {
        let s = sessaoAtual()
        if (acao.campo === 'data') {
          const achada = procurarData(resto, c())
          // "Data:" depois de uma sessão já datada abre outra sessão.
          if (!s || s.data || s.texto) s = abrir('sessao', 'marcador', rotulo)
          if (achada) {
            s.data = achada.dia
            anotarAno(achada.dia)
            if (achada.resto) s.texto = achada.resto
          }
        } else if (acao.campo === 'evolucao') {
          if (!s || s.texto) s = abrir('sessao', 'marcador', rotulo)
          campo = 'texto'
          if (resto) s.texto = resto
        } else {
          if (!s) s = abrir('sessao', 'marcador', rotulo)
          if (acao.campo === 'risco') {
            s.risco = lerRisco(resto)
            campo = 'texto'
          } else {
            campo = acao.campo
            if (resto) s[acao.campo] = (s[acao.campo] ? s[acao.campo] + '\n' : '') + resto
          }
        }
      }
      brancos = 0
      continue
    }

    const datada = lerDataNoInicio(linha, c())
    // Data no começo da linha abre sessão nova (a menos que a sessão atual ainda esteja sem data e vazia).
    if (datada && abreEntrada(linha, datada.resto)) {
      const s = sessaoAtual()
      if (s && !s.data && !s.texto && !s.intervencoes && !s.plano) {
        s.data = datada.dia
        anotarAno(datada.dia)
        if (datada.resto) s.texto = datada.resto
      } else {
        const b = abrir('sessao', 'data', undefined, datada.dia)
        if (datada.resto) b.texto = datada.resto
      }
      brancos = 0
      continue
    }

    let a = atual as Bloco | null
    if (a && LISTAS.includes(a.destino)) {
      itensDeLista(a.destino, linha, a.marcador ?? '', a.como)
      atual = { id: novoId(), destino: a.destino, texto: '', como: a.como, marcador: a.marcador }
      brancos = 0
      continue
    }
    if (!a) a = abrir('sessao', 'nenhum')
    acrescentar(a, linha.trim())
    brancos = 0
  }
  fechar()
  return blocos.filter((b) => b.texto || b.intervencoes || b.plano || b.destino === 'menstruacao' || b.destino === 'sessao')
}

/** Separa um bloco nos seus parágrafos (para quando a leitura juntou coisas diferentes). */
export function separarParagrafos(b: Bloco): Bloco[] {
  const partes = b.texto.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
  if (partes.length < 2) return [b]
  return partes.map((texto, i) => (i === 0 ? { ...b, texto } : { id: novoId(), destino: b.destino, data: b.data, texto, como: b.como, marcador: b.marcador }))
}

/** Junta um bloco ao anterior (mantém destino e data do anterior). */
export function juntarBlocos(anterior: Bloco, b: Bloco): Bloco {
  const junta = (x?: string, y?: string) => [x, y].filter(Boolean).join('\n\n') || undefined
  return { ...anterior, texto: junta(anterior.texto, b.texto) ?? '', intervencoes: junta(anterior.intervencoes, b.intervencoes), plano: junta(anterior.plano, b.plano), risco: anterior.risco ?? b.risco }
}

/** Nome escrito no texto ("Nome: Joana"), para sugerir ao criar uma paciente nova. */
export function nomeSugerido(blocos: Bloco[]): string | null {
  for (const b of blocos) {
    if (b.destino !== 'ignorar' || !b.marcador || !ROTULOS_DE_NOME.includes(normalizar(b.marcador))) continue
    const nome = b.texto.slice(b.marcador.length).replace(/^\s*:\s*/, '').trim()
    if (nome && nome.length <= 80) return nome
  }
  return null
}

/** Problema que impede salvar o bloco, ou null. */
export function problemaDoBloco(b: Bloco): string | null {
  if (b.destino === 'ignorar') return null
  if ((b.destino === 'sessao' || b.destino === 'menstruacao') && !b.data) return 'Falta a data.'
  if (b.destino === 'sessao' && !b.texto.trim()) return 'A evolução está vazia.'
  if (b.destino === 'medicacao' && !(b.medicacao?.nome ?? b.texto).trim()) return 'Falta o nome do medicamento.'
  if (b.destino !== 'menstruacao' && b.destino !== 'sessao' && !b.texto.trim()) return 'Texto vazio.'
  return null
}

export interface ResultadoImportacao {
  registros: Registro[]
  /** Paciente com demanda/objetivos acrescentados, se algum bloco foi para lá. */
  paciente?: Paciente
}

/** Converte os blocos revisados em registros. Demanda e objetivos são acrescentados ao que já existe. */
export function blocosParaRegistros(blocos: Bloco[], pacienteId: string, paciente: Paciente, arquivo: string, hoje: DiaISO): ResultadoImportacao {
  const registros: Registro[] = []
  let p: Paciente | undefined
  const somar = (atual: string | undefined, novo: string) => (atual?.trim() ? `${atual.trim()}\n\n${novo}` : novo)
  for (const b of blocos) {
    if (problemaDoBloco(b) || b.destino === 'ignorar') continue
    const texto = b.texto.trim()
    switch (b.destino) {
      case 'sessao':
        registros.push({
          tipo: 'sessao',
          pacienteId,
          data: b.data!,
          modalidade: 'presencial',
          resumo: texto,
          intervencoes: b.intervencoes?.trim() || undefined,
          plano: b.plano?.trim() || undefined,
          risco: b.risco ?? 'nao-avaliado',
          importadoDe: arquivo,
        } satisfies Sessao)
        break
      case 'demanda':
        p = { ...(p ?? paciente), demanda: somar((p ?? paciente).demanda, texto) }
        break
      case 'objetivos':
        p = { ...(p ?? paciente), objetivos: somar((p ?? paciente).objetivos, texto) }
        break
      case 'medicacao': {
        const m = b.medicacao ?? lerMedicacao(texto)
        registros.push({ tipo: 'medicacao', pacienteId, nome: m.nome, dose: m.dose, frequencia: m.frequencia, inicio: b.data, observacao: `Importado de ${arquivo}` } satisfies Medicacao)
        break
      }
      case 'alergia': {
        const [substancia, ...resto] = texto.split(/\s*[-–—:(]\s*/)
        registros.push({ tipo: 'alergia', pacienteId, substancia: substancia.trim(), reacao: resto.join(' ').replace(/\)\s*$/, '').trim() || undefined } satisfies Alergia)
        break
      }
      case 'observacao':
        registros.push({ tipo: 'alerta', pacienteId, texto, categoria: 'clinico', fixado: false } satisfies Alerta)
        break
      case 'restrito':
        registros.push({ tipo: 'restrito', pacienteId, data: b.data ?? hoje, texto } satisfies RegistroRestrito)
        break
      case 'menstruacao':
        registros.push({ tipo: 'menstruacao', pacienteId, inicio: b.data!, fonte: 'importado' } satisfies Menstruacao)
        break
    }
  }
  return { registros, paciente: p }
}
