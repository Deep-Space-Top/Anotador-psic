import type { Modulo, Sangramento, SintomaCiclo } from '../convite/tipos'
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
  /** Sangramento do dia, vindo do diário da paciente. As menstruações derivadas saem daqui. */
  sangramento?: Sangramento
  /** Sintomas do ciclo (itens a partir do DSM-5 para TDPM), vindos do diário da paciente. */
  sintomas?: Partial<Record<SintomaCiclo, Nivel>>
  /** Presente quando o dia veio do app da paciente: de qual convite, a versão e quando ela preencheu. */
  origem?: { convite: string; hlc: string; preenchidoEm: string }
}

/**
 * Convite do diário da paciente (docs/DIARIO.md). Guarda o segredo da caixa e a chave privada que
 * decifra o que a paciente envia; por estar no cofre, todos os aparelhos pareados conseguem receber.
 */
export interface Convite {
  tipo: 'convite'
  pacienteId: string
  /** Segredo do link (16 bytes, base64url): gera o id da caixa e o token de escrita. */
  segredo: string
  /** Token de leitura da caixa, que só a psicóloga tem. */
  leitura: string
  chavePrivada: JsonWebKey
  chavePublica: string
  /**
   * Chave dos ids opacos no cofre (32 bytes, base64url), uma por paciente: o convite novo herda a do
   * anterior. Falta só nos convites de teste anteriores a ela; aí vale o segredo (chaveIdsDoPaciente).
   */
  chaveIds?: string
  relay: string
  /** Endereço do app da paciente usado no link. */
  enderecoDiario: string
  modulos: Modulo[]
  nomeProfissional?: string
  /** Confirmação da psicóloga: paciente maior de idade, ou responsável autorizou (LGPD art. 14). */
  autorizacao: 'maior' | 'responsavel'
  criadoEm: string
  status: 'ativo' | 'encerrado'
  encerradoEm?: string
  /** Aceite do termo no aparelho da paciente. */
  consentimento?: { versao: number; aceitoEm: string }
  /** A paciente saiu do diário pelo próprio app. */
  saidaEm?: string
  /** Ids aleatórios dos celulares que já enviaram por este convite. Mais de um pode ser link vazado. */
  aparelhos?: string[]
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
  | Convite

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
