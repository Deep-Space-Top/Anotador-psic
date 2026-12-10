import { diferencaDias, type DiaISO } from './datas'
import type { Medicacao, Paciente } from './tipos'

/**
 * Alertas que ligam a medicação em uso à fase reprodutiva da paciente.
 * Regra do app: sinalizar, não diagnosticar nem prescrever. Todo alerta termina em "levar ao psiquiatra"
 * (ou ao médico que prescreve) e cita a fonte. A tabela é pequena e curada de propósito:
 * cada regra nova precisa de revisão clínica antes de entrar.
 *
 * A medicação é reconhecida pelo nome digitado (genérico ou marca comum), sem acento e sem caixa.
 */

export interface Fonte {
  rotulo: string
  url: string
}

export type IdRegra = 'lamotrigina-contraceptivo' | 'valproato-idade-fertil' | 'pos-parto-bipolar' | 'indutor-contraceptivo' | 'litio-gestacao-pos-parto'

export interface RegraAlerta {
  id: IdRegra
  titulo: string
  /** Quando a regra dispara, em palavras simples (para a lista de revisão). */
  gatilho: string
  fontes: Fonte[]
}

export type Importancia = 'alta' | 'media'

export interface AlertaMedicacao {
  regra: RegraAlerta
  importancia: Importancia
  /** Uma linha com a consequência, para a visão compacta do Resumo. */
  resumo: string
  texto: string
  /** Nomes, como digitados, das medicações que dispararam o alerta. */
  medicacoes: string[]
  /** Observação sobre os dados que faltam ou que mudariam o alerta. */
  nota?: string
}

export interface ContextoAlertas {
  paciente: Paciente
  /** Medicações em uso hoje (sem fim ou com fim no futuro). */
  medicacoes: Medicacao[]
  hoje: DiaISO
  /** Padrão hipomaníaco, maníaco ou misto nos registros diários. */
  humorElevadoNosRegistros: boolean
}

export interface ResultadoAlertas {
  alertas: AlertaMedicacao[]
  /** Gestante ou pós-parto sem a pergunta do histórico respondida na ficha. */
  perguntarHistorico: boolean
}

export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/**
 * Algum termo aparece no começo de uma palavra do nome (prefixo), sem acento e sem caixa.
 * Termo terminado em `$` só vale como palavra inteira ("diu$" não pega "diurético").
 */
export function citaAlgum(nome: string, termos: string[]): boolean {
  const n = ` ${normalizar(nome)} `
  return termos.some((t) => (t.endsWith('$') ? n.includes(` ${normalizar(t.slice(0, -1))} `) : n.includes(` ${normalizar(t)}`)))
}

export const TERMOS = {
  lamotrigina: ['lamotrigin', 'lamictal'],
  valproato: ['valpro', 'divalpro', 'depakote', 'depakene', 'valpakine', 'torval'],
  litio: ['litio', 'carbolitium'],
  indutores: [
    'carbamazepin',
    'tegretol',
    'oxcarbazepin',
    'trileptal',
    'eslicarbazepin',
    'fenitoin',
    'hidantal',
    'fenobarbital',
    'gardenal',
    'primidon',
    'rufinamid',
    'perampanel',
    'topiramat',
    'topamax',
    'hiperic',
    'hypericum',
    'erva de sao joao',
    'rifampicin',
    'rifaldin',
    'rifabutin',
    'mycobutin',
    'efavirenz',
    'stocrin',
    'nevirapin',
    'viramune',
    'ritonavir',
    'norvir',
    'kaletra',
  ],
  /** Métodos com estrogênio (os que mexem na lamotrigina). */
  estrogenio: [
    'etinilestradiol',
    'etinil',
    'enantato de estradiol',
    'valerato de estradiol',
    'anel vaginal',
    'nuvaring',
    'adesivo anticoncep',
    'evra',
    'mesigyna',
    'perlutan',
    'cyclofemina',
    'yasmin',
    'yaz',
    'diane',
    'selene',
    'microvlar',
    'ciclo 21',
    'qlaira',
    'elani',
    'iumi',
    'tamisa',
  ],
  /** Só progestágeno, por via oral ou implante (afetados pelos indutores): marcas e termos que não deixam dúvida. */
  progestagenio: ['cerazette', 'minipilula', 'mini pilula', 'micronor', 'implanon', 'nexplanon', 'implante', 'desogestrel 75', 'desogestrel 0 075'],
  /**
   * Progestágenos que também entram em pílulas combinadas (Yasmin tem drospirenona, Microvlar tem levonorgestrel).
   * Digitados sem o estrogênio, a composição fica não especificada.
   */
  progestagenioGenerico: ['desogestrel', 'noretisterona', 'drospirenona', 'levonorgestrel', 'etonogestrel', 'gestodeno', 'ciproterona', 'dienogest', 'clormadinona', 'nomegestrol', 'medroxiprogesterona'],
  /** Métodos que os indutores não afetam. */
  diuHormonal: ['mirena', 'kyleena', 'diu$', 'siu$', 'sistema intrauterino'],
  injetavelTrimestral: ['depo provera', 'contracep$', 'injetavel trimestral', 'medroxiprogesterona 150', 'medroxiprogesterona injet'],
  generico: ['anticoncepcional', 'contraceptivo', 'pilula'],
}

export type Metodo = 'estrogenio' | 'progestagenio' | 'diu-hormonal' | 'injetavel-trimestral' | 'nao-especificado'

/** Métodos hormonais reconhecidos na lista de medicações, mais a situação reprodutiva da ficha. */
export function metodosContraceptivos(medicacoes: Medicacao[], paciente: Paciente): Set<Metodo> {
  const out = new Set<Metodo>()
  for (const m of medicacoes) {
    const nome = `${m.nome} ${m.dose ?? ''} ${m.observacao ?? ''}`
    if (citaAlgum(nome, ['diu de cobre', 'diu cobre', 'cobre$'])) continue
    const generico = citaAlgum(nome, TERMOS.generico)
    if (citaAlgum(nome, TERMOS.estrogenio) || (generico && citaAlgum(nome, ['combinad']))) out.add('estrogenio')
    else if (citaAlgum(nome, TERMOS.diuHormonal)) out.add('diu-hormonal')
    else if (citaAlgum(nome, TERMOS.injetavelTrimestral)) out.add('injetavel-trimestral')
    else if (citaAlgum(nome, TERMOS.progestagenio)) out.add('progestagenio')
    else if (generico || citaAlgum(nome, TERMOS.progestagenioGenerico)) out.add('nao-especificado')
  }
  if (out.size === 0 && paciente.situacaoReprodutiva === 'contracepcao-hormonal') out.add('nao-especificado')
  return out
}

const fonte = {
  lamotrigina: { rotulo: 'MGH Center for Women’s Mental Health: lamotrigina e anticoncepcionais', url: 'https://womensmentalhealth.org/?p=399' },
  valproatoMhra: { rotulo: 'MHRA: valproato e riscos reprodutivos (2025)', url: 'https://www.gov.uk/guidance/valproate-reproductive-risks' },
  valproato2018: {
    rotulo: 'MHRA (2018): valproato contraindicado sem programa de prevenção da gravidez',
    url: 'https://www.gov.uk/drug-safety-update/valproate-medicines-epilim-depakote-contraindicated-in-women-and-girls-of-childbearing-potential-unless-conditions-of-pregnancy-prevention-programme-are-met',
  },
  wesseloo: {
    rotulo: 'Wesseloo et al., Am J Psychiatry 2016: recaída pós-parto no transtorno bipolar',
    url: 'https://womensmentalhealth.org/posts/risk-of-postpartum-illness-in-women-with-histories-of-bipolar-disorder-or-postpartum-psychosis/',
  },
  indutores: { rotulo: 'NHS SPS: contracepção com medicamentos indutores enzimáticos', url: 'https://sps.nhs.uk/articles/using-contraception-with-enzyme-inducing-medicines' },
  litio: {
    rotulo: 'NHS GGC: lítio na gestação e na amamentação',
    url: 'https://rightdecisions.scot.nhs.uk/mypsych-app/working-in-greater-glasgow-clyde/medicines-companion/antidepressants-mood-stabilisers/use-of-lithium-in-pregnancy-breastfeeding',
  },
}

export const REGRAS: Record<IdRegra, RegraAlerta> = {
  'lamotrigina-contraceptivo': {
    id: 'lamotrigina-contraceptivo',
    titulo: 'Lamotrigina com anticoncepcional hormonal',
    gatilho:
      'Lamotrigina em uso e contracepção hormonal (na situação reprodutiva da ficha ou um anticoncepcional na lista de medicações). Importância alta quando o método tem estrogênio; média quando o método não é conhecido ou é só de progestágeno.',
    fontes: [fonte.lamotrigina],
  },
  'valproato-idade-fertil': {
    id: 'valproato-idade-fertil',
    titulo: 'Valproato em quem pode engravidar',
    gatilho:
      'Valproato (ácido valproico, divalproato) em uso, situação reprodutiva diferente de menopausa e "não se aplica", e idade de 10 a 55 anos quando a data de nascimento existe. Importância alta sempre; texto próprio para gestante.',
    fontes: [fonte.valproatoMhra, fonte.valproato2018],
  },
  'pos-parto-bipolar': {
    id: 'pos-parto-bipolar',
    titulo: 'Pós-parto com histórico de humor elevado',
    gatilho:
      'Gestante, ou pós-parto há menos de 12 meses, com histórico de transtorno bipolar, mania/hipomania ou psicose pós-parto marcado na ficha, ou com padrão hipomaníaco, maníaco ou misto nos registros diários. Sem o histórico respondido, o app pergunta.',
    fontes: [fonte.wesseloo],
  },
  'indutor-contraceptivo': {
    id: 'indutor-contraceptivo',
    titulo: 'Indutor enzimático com anticoncepcional hormonal',
    gatilho:
      'Carbamazepina, oxcarbazepina, eslicarbazepina, fenitoína, fenobarbital, primidona, rufinamida, perampanel, topiramato (a partir de 200 mg/dia), rifampicina, rifabutina, efavirenz, nevirapina, ritonavir ou hipérico em uso, com contracepção hormonal que não seja só DIU hormonal ou injetável trimestral.',
    fontes: [fonte.indutores],
  },
  'litio-gestacao-pos-parto': {
    id: 'litio-gestacao-pos-parto',
    titulo: 'Lítio na gestação ou no pós-parto',
    gatilho: 'Lítio em uso e situação gestante ou pós-parto há menos de 12 meses.',
    fontes: [fonte.litio],
  },
}

export const ORDEM_REGRAS: IdRegra[] = ['lamotrigina-contraceptivo', 'valproato-idade-fertil', 'pos-parto-bipolar', 'indutor-contraceptivo', 'litio-gestacao-pos-parto']

function idade(nascimento: DiaISO | undefined, hoje: DiaISO): number | null {
  if (!nascimento) return null
  const [a, m, d] = nascimento.split('-').map(Number)
  const [ha, hm, hd] = hoje.split('-').map(Number)
  return ha - a - (hm < m || (hm === m && hd < d) ? 1 : 0)
}

const DIAS_POS_PARTO = 365

/** Pós-parto há menos de 12 meses (sem data, vale enquanto a ficha disser pós-parto). */
function emPosParto(p: Paciente, hoje: DiaISO): boolean {
  if (p.situacaoReprodutiva !== 'pos-parto') return false
  return !p.situacaoDesde || diferencaDias(hoje, p.situacaoDesde) <= DIAS_POS_PARTO
}

function semanasDesde(p: Paciente, hoje: DiaISO): number | null {
  if (!p.situacaoDesde) return null
  return Math.floor(diferencaDias(hoje, p.situacaoDesde) / 7)
}

const nomes = (meds: Medicacao[], termos: string[]) => meds.filter((m) => citaAlgum(m.nome, termos)).map((m) => `${m.nome}${m.dose ? ` ${m.dose}` : ''}`)

export function avaliarAlertas({ paciente: p, medicacoes, hoje, humorElevadoNosRegistros }: ContextoAlertas): ResultadoAlertas {
  const alertas: AlertaMedicacao[] = []
  const metodos = metodosContraceptivos(medicacoes, p)
  const situacao = p.situacaoReprodutiva
  const gestante = situacao === 'gestante'
  const posParto = emPosParto(p, hoje)
  // Sem acompanhar o ciclo e com a situação no padrão, não sabemos se a pessoa pode engravidar.
  const situacaoIncerta = !p.acompanharCiclo && situacao === 'ciclando'

  // 1. Lamotrigina + anticoncepcional
  const lamo = nomes(medicacoes, TERMOS.lamotrigina)
  if (lamo.length && metodos.size) {
    const comEstrogenio = metodos.has('estrogenio')
    const desconhecido = metodos.has('nao-especificado')
    alertas.push({
      regra: REGRAS['lamotrigina-contraceptivo'],
      importancia: comEstrogenio ? 'alta' : 'media',
      medicacoes: lamo,
      resumo: comEstrogenio
        ? 'O estrogênio do anticoncepcional pode baixar o nível da lamotrigina pela metade.'
        : desconhecido
          ? 'Se o anticoncepcional tiver estrogênio, o nível da lamotrigina pode cair pela metade.'
          : 'Método só de progestágeno: interação pequena com a lamotrigina.',
      texto: comEstrogenio
        ? 'O estrogênio do anticoncepcional acelera a eliminação da lamotrigina: o nível cai cerca de 50% e pode dobrar ao fim da semana de pausa. Oscilações de humor ou efeitos colaterais (tontura, visão dupla, falta de coordenação) que acompanham a cartela podem ser efeito da interação, e não do ciclo. Começar ou parar o anticoncepcional costuma pedir ajuste de dose. Levar ao psiquiatra.'
        : desconhecido
          ? 'Se o anticoncepcional tiver estrogênio (pílula combinada, anel, adesivo, injetável mensal), o nível da lamotrigina cai cerca de 50% e pode dobrar ao fim da semana de pausa; oscilações que acompanham a cartela podem ser farmacológicas. Vale confirmar o método e levar ao psiquiatra.'
          : 'Com método só de progestágeno, a interação com a lamotrigina é pequena. Se houver troca para um método com estrogênio, o nível da lamotrigina cai cerca de 50%: vale avisar o psiquiatra.',
      nota: desconhecido && !comEstrogenio ? 'Composição não identificada: registre o anticoncepcional com o nome comercial ou com o estrogênio e o progestágeno (drospirenona e levonorgestrel, por exemplo, também entram em pílulas combinadas).' : undefined,
    })
  }

  // 2. Valproato em quem pode engravidar
  const valp = nomes(medicacoes, TERMOS.valproato)
  const anos = idade(p.nascimento, hoje)
  const podeEngravidar = situacao !== 'menopausa' && situacao !== 'nao-se-aplica' && (anos === null || (anos >= 10 && anos <= 55))
  if (valp.length && podeEngravidar) {
    alertas.push({
      regra: REGRAS['valproato-idade-fertil'],
      importancia: 'alta',
      medicacoes: valp,
      resumo: gestante ? 'Valproato na gestação: alto risco de malformação e de problemas de desenvolvimento.' : 'O valproato exige programa de prevenção da gravidez em quem pode engravidar.',
      texto: gestante
        ? 'Gestante em uso de valproato: cerca de 1 em cada 9 bebês expostos tem malformação e 3 a 4 em cada 10 crianças têm problemas de desenvolvimento. Levar ao psiquiatra e ao obstetra com urgência. Não suspender por conta própria.'
        : `${situacaoIncerta ? 'Se a pessoa pode engravidar: o' : 'O'} valproato é contraindicado em quem pode engravidar, a menos que siga um programa de prevenção da gravidez (contracepção eficaz e revisão anual dos riscos com o especialista). Na gestação, cerca de 1 em cada 9 bebês expostos tem malformação e 3 a 4 em cada 10 crianças têm problemas de desenvolvimento. Vale confirmar com o psiquiatra se o programa está sendo seguido. Não suspender por conta própria.`,
      nota: situacaoIncerta ? 'A ficha não acompanha o ciclo. Se não se aplica, marque a situação reprodutiva como "Não se aplica".' : undefined,
    })
  }

  // 3. Pós-parto (ou gestação) com histórico de humor elevado
  const periodoDeRisco = gestante || posParto
  const perguntarHistorico = periodoDeRisco && p.historicoHumorElevado === undefined
  if (periodoDeRisco && (p.historicoHumorElevado || humorElevadoNosRegistros)) {
    const semanas = posParto ? semanasDesde(p, hoje) : null
    const origem = p.historicoHumorElevado ? 'histórico marcado na ficha' : 'padrão de humor elevado nos registros diários'
    alertas.push({
      regra: REGRAS['pos-parto-bipolar'],
      importancia: 'alta',
      medicacoes: [],
      resumo: gestante ? 'Com histórico de humor elevado, o pós-parto é o período de maior risco de recaída.' : 'Com histórico de humor elevado, a recaída no pós-parto chega a 37%.',
      texto: gestante
        ? 'Com histórico de humor elevado ou bipolar, o pós-parto é o período de maior risco de recaída: 37% no geral, 66% sem medicação na gestação e 23% com profilaxia. Vale planejar com o psiquiatra, antes do parto, a prevenção e o acompanhamento das primeiras semanas.'
        : `${semanas !== null ? `${semanas === 1 ? '1 semana' : `${semanas} semanas`} após o parto. ` : ''}Com histórico de humor elevado ou bipolar, a recaída no pós-parto chega a 37%: 66% sem medicação na gestação e 23% com profilaxia. O risco é maior nas primeiras semanas. Vale acompanhar sono e humor de perto e combinar com o psiquiatra o plano de prevenção.`,
      nota: `Origem: ${origem}.`,
    })
  }

  // 4. Indutor enzimático + anticoncepcional
  const indut = nomes(medicacoes, TERMOS.indutores)
  const afetados = [...metodos].filter((m) => m === 'estrogenio' || m === 'progestagenio' || m === 'nao-especificado')
  if (indut.length && afetados.length) {
    const soTopiramato = indut.every((n) => citaAlgum(n, ['topiramat', 'topamax']))
    alertas.push({
      regra: REGRAS['indutor-contraceptivo'],
      importancia: afetados.includes('nao-especificado') && afetados.length === 1 ? 'media' : 'alta',
      medicacoes: indut,
      resumo: `${soTopiramato ? 'O topiramato (a partir de 200 mg por dia)' : 'O indutor enzimático'} pode reduzir a eficácia do anticoncepcional hormonal.`,
      texto: `${soTopiramato ? 'O topiramato, a partir de 200 mg por dia, ' : 'Indutores enzimáticos '}reduz${soTopiramato ? '' : 'em'} a eficácia da pílula combinada, da minipílula, do anel, do adesivo e do implante, e o efeito dura até 28 dias depois de parar o indutor: há risco de gravidez não planejada, e vários desses remédios fazem mal ao feto. DIU e injetável trimestral não são afetados. Vale confirmar com o psiquiatra e o ginecologista qual método está em uso.`,
    })
  }

  // 5. Lítio na gestação ou no pós-parto
  const lit = nomes(medicacoes, TERMOS.litio)
  if (lit.length && periodoDeRisco) {
    alertas.push({
      regra: REGRAS['litio-gestacao-pos-parto'],
      importancia: 'alta',
      medicacoes: lit,
      resumo: gestante ? 'O nível do lítio muda na gestação e pode subir de repente logo após o parto.' : 'Logo após o parto, o nível do lítio pode subir para a faixa tóxica.',
      texto: gestante
        ? 'Na gestação o nível do lítio muda (tende a cair com o aumento da filtração dos rins) e, logo depois do parto, pode subir de repente para a faixa tóxica. A orientação é dosar o nível a cada 4 semanas, toda semana a partir da 36ª e nas primeiras 24 horas após o parto. Levar ao psiquiatra e ao obstetra.'
        : 'Logo depois do parto o nível do lítio pode subir para a faixa tóxica: tremor grosseiro, diarreia, vômitos ou confusão pedem avaliação médica imediata. Vale combinar com o psiquiatra a dosagem do nível e a amamentação.',
    })
  }

  const ordem = (a: AlertaMedicacao) => (a.importancia === 'alta' ? 0 : 1)
  alertas.sort((a, b) => ordem(a) - ordem(b))
  return { alertas, perguntarHistorico }
}

/** Medicações em uso num dia: sem fim, ou com fim depois do dia; e já iniciadas. */
export function emUso(medicacoes: Medicacao[], hoje: DiaISO): Medicacao[] {
  return medicacoes.filter((m) => (!m.fim || m.fim >= hoje) && (!m.inicio || m.inicio <= hoje))
}
