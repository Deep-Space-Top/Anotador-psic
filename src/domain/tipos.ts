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

/** Resposta à pergunta "Menstrua atualmente?". Nunca se deduz do gênero. Ausente em cadastros antigos. */
export type Menstrua = 'sim' | 'nao' | 'nao-informado'

export interface Paciente {
  tipo: 'paciente'
  nome: string
  nomeSocial?: string
  /** Texto livre com sugestões na interface; opcional. */
  genero?: string
  pronomes?: string
  menstrua?: Menstrua
  nascimento?: DiaISO
  contato?: string
  contatoEmergencia?: string
  demanda?: string
  objetivos?: string
  acompanharCiclo: boolean
  situacaoReprodutiva: SituacaoReprodutiva
  situacaoDesde?: DiaISO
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

export type Registro =
  | Paciente
  | Medicacao
  | Alergia
  | Alerta
  | Sessao
  | RegistroRestrito
  | Menstruacao
  | RegistroDiario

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
