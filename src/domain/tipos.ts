import type { DiaISO } from './datas'

export type Nivel = 0 | 1 | 2 | 3

export type SituacaoReprodutiva =
  | 'ciclando'
  | 'contracepcao-hormonal'
  | 'gestante'
  | 'pos-parto'
  | 'perimenopausa'
  | 'menopausa'
  | 'nao-se-aplica'

export interface Paciente {
  tipo: 'paciente'
  nome: string
  nomeSocial?: string
  pronomes?: string
  nascimento?: DiaISO
  contato?: string
  contatoEmergencia?: string
  demanda?: string
  objetivos?: string
  acompanharCiclo: boolean
  situacaoReprodutiva: SituacaoReprodutiva
  situacaoDesde?: DiaISO
  /** Histórico de transtorno bipolar, mania/hipomania ou psicose pós-parto (usado nos alertas de medicação e fase reprodutiva). Ausente = não informado. */
  historicoHumorElevado?: boolean
  status: 'ativa' | 'encerrada'
  encerramento?: { data: DiaISO; motivo: string; encaminhamento?: string }
}

export interface Medicacao {
  tipo: 'medicacao'
  pacienteId: string
  nome: string
  dose: string
  frequencia?: string
  prescritor?: string
  inicio?: DiaISO
  fim?: DiaISO
  observacao?: string
}

export interface Alergia {
  tipo: 'alergia'
  pacienteId: string
  substancia: string
  reacao?: string
  gravidade?: 'leve' | 'moderada' | 'grave'
}

export interface Alerta {
  tipo: 'alerta'
  pacienteId: string
  texto: string
  categoria: 'risco' | 'clinico' | 'administrativo'
  fixado: boolean
}

export type NivelRisco = 'nao-avaliado' | 'ausente' | 'baixo' | 'moderado' | 'alto'

export interface Sessao {
  tipo: 'sessao'
  pacienteId: string
  data: DiaISO
  duracaoMin?: number
  modalidade: 'presencial' | 'online'
  resumo: string
  intervencoes?: string
  plano?: string
  risco: NivelRisco
}

/** Anotações que não entram no prontuário entregue à paciente (registro documental restrito). */
export interface RegistroRestrito {
  tipo: 'restrito'
  pacienteId: string
  data: DiaISO
  texto: string
}

export interface Menstruacao {
  tipo: 'menstruacao'
  pacienteId: string
  inicio: DiaISO
  fim?: DiaISO
  fluxo?: 'leve' | 'moderado' | 'intenso'
  fonte: 'sessao' | 'diario' | 'importado'
}

export interface RegistroDiario {
  tipo: 'diario'
  pacienteId: string
  data: DiaISO
  elevado?: Nivel
  deprimido?: Nivel
  irritavel?: Nivel
  ansioso?: Nivel
  energia?: Nivel
  horasSono?: number
  deitar?: string
  levantar?: string
  adesao?: 'total' | 'parcial' | 'nenhuma'
  alcool?: boolean
  drogas?: boolean
  nota?: string
  fonte: 'paciente' | 'retrospectivo'
}

/** Uma aplicação de escala de rastreio (PHQ-9 ou GAD-7). A pontuação não é gravada: sai de `respostas`. */
export interface AplicacaoEscala {
  tipo: 'escala'
  pacienteId: string
  escala: 'phq9' | 'gad7'
  data: DiaISO
  /** Uma resposta por item, de 0 (nenhuma vez) a 3 (quase todos os dias). */
  respostas: Nivel[]
  /** Pergunta final de dificuldade funcional (não entra na soma). */
  dificuldade?: Nivel
  modo: 'sessao' | 'autopreenchida'
  observacao?: string
  /** Alerta de risco criado a partir desta aplicação (item 9 do PHQ-9 acima de 0). */
  alertaId?: string
}

export type Registro =
  | Paciente
  | Medicacao
  | Alergia
  | Alerta
  | Sessao
  | RegistroRestrito
  | Menstruacao
  | RegistroDiario
  | AplicacaoEscala

export type TipoRegistro = Registro['tipo']

export type RegistroDoTipo<T extends TipoRegistro> = Extract<Registro, { tipo: T }>

export const ROTULO_SITUACAO: Record<SituacaoReprodutiva, string> = {
  ciclando: 'Ciclando naturalmente',
  'contracepcao-hormonal': 'Contracepção hormonal',
  gestante: 'Gestante',
  'pos-parto': 'Pós-parto',
  perimenopausa: 'Perimenopausa',
  menopausa: 'Menopausa',
  'nao-se-aplica': 'Não se aplica',
}
