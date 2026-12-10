import { describe, expect, it } from 'vitest'
import {
  conflitos,
  datasDaSerie,
  descreverSerie,
  diaDaSemana,
  dividirSerie,
  horasDeAviso,
  inicioDaSemana,
  mudancasDuplicadas,
  ocorrencias,
  quandoFalado,
  registroDaOcorrencia,
  remarcar,
  resumoPresenca,
  rotuloSemana,
  sugerirCobranca,
  CONFIG_PADRAO,
  type Agendamento,
  type DadosAgenda,
  type ItemComId,
  type SerieAgenda,
} from './agenda'

const serie = (extra: Partial<SerieAgenda> = {}): SerieAgenda => ({
  tipo: 'serie-agenda',
  pacienteId: 'p1',
  inicio: '2026-12-03', // quinta
  hora: '14:00',
  duracaoMin: 50,
  intervaloSemanas: 1,
  modalidade: 'presencial',
  ...extra,
})

const ag = (extra: Partial<Agendamento>): Agendamento => ({
  tipo: 'agendamento',
  pacienteId: 'p1',
  data: '2026-12-10',
  hora: '14:00',
  duracaoMin: 50,
  modalidade: 'presencial',
  ...extra,
})

const item = <T,>(id: string, dados: T, hlc = '0000000001-00000-a'): ItemComId<T> => ({ id, hlc, dados })

const base = (extra: Partial<DadosAgenda> = {}): DadosAgenda => ({
  series: [],
  agendamentos: [],
  sessoes: [],
  pacientes: new Map([['p1', { status: 'ativa' as const }]]),
  ...extra,
})

const AGORA = new Date(2026, 11, 10, 9, 0) // quinta 10/12/2026, 9h

describe('datas', () => {
  it('dia da semana e início da semana (segunda)', () => {
    expect(diaDaSemana('2026-12-10')).toBe(4)
    expect(diaDaSemana('2026-12-13')).toBe(0)
    expect(inicioDaSemana('2026-12-10')).toBe('2026-12-07')
    expect(inicioDaSemana('2026-12-13')).toBe('2026-12-07')
    expect(inicioDaSemana('2026-12-07')).toBe('2026-12-07')
  })

  it('rótulo da semana', () => {
    expect(rotuloSemana('2026-12-07')).toBe('7 a 13 de dezembro')
    expect(rotuloSemana('2026-11-30')).toBe('30 de novembro a 6 de dezembro')
    expect(rotuloSemana('2026-12-28')).toBe('28 de dezembro de 2026 a 3 de janeiro de 2027')
  })

  it('quando falado', () => {
    expect(quandoFalado('2026-12-10', '14:00', '2026-12-10')).toBe('hoje às 14h')
    expect(quandoFalado('2026-12-11', '14:30', '2026-12-10')).toBe('amanhã, sexta (11/12), às 14h30')
    expect(quandoFalado('2026-12-12', '09:00', '2026-12-10')).toBe('no sábado (12/12) às 9h')
    expect(quandoFalado('2026-12-15', '09:00', '2026-12-10')).toBe('na terça (15/12) às 9h')
  })
})

describe('séries', () => {
  it('gera datas semanais e quinzenais dentro do intervalo', () => {
    expect(datasDaSerie(serie(), '2026-12-01', '2026-12-31')).toEqual(['2026-12-03', '2026-12-10', '2026-12-17', '2026-12-24', '2026-12-31'])
    expect(datasDaSerie(serie({ intervaloSemanas: 2 }), '2026-12-08', '2026-12-31')).toEqual(['2026-12-17', '2026-12-31'])
    expect(datasDaSerie(serie({ fim: '2026-12-17' }), '2026-12-01', '2026-12-31')).toEqual(['2026-12-03', '2026-12-10', '2026-12-17'])
    expect(datasDaSerie(serie(), '2026-11-01', '2026-11-30')).toEqual([])
  })

  it('descreve a série', () => {
    expect(descreverSerie(serie())).toBe('Toda quinta às 14:00')
    expect(descreverSerie(serie({ inicio: '2026-12-05' }))).toBe('Todo sábado às 14:00')
    expect(descreverSerie(serie({ intervaloSemanas: 2 }))).toBe('A cada 2 semanas, quinta, às 14:00')
  })

  it('dividir a série guarda o passado e começa outra', () => {
    const { antiga, nova } = dividirSerie(serie(), '2026-12-17', { inicio: '2026-12-18', hora: '10:00' })
    expect(antiga?.fim).toBe('2026-12-16')
    expect(nova).toMatchObject({ inicio: '2026-12-18', hora: '10:00', intervaloSemanas: 1 })
    expect(nova.fim).toBeUndefined()
    expect(dividirSerie(serie(), '2026-12-03', { inicio: '2026-12-03' }).antiga).toBeNull()
  })
})

describe('ocorrências', () => {
  it('situação deduzida: realizada com sessão no dia, sem registro no passado, marcada no futuro', () => {
    const dados = base({ series: [item('s1', serie())], sessoes: [{ pacienteId: 'p1', data: '2026-12-03' }] })
    const lista = ocorrencias(dados, '2026-11-26', '2026-12-24', AGORA)
    expect(lista.map((o) => [o.data, o.situacao])).toEqual([
      ['2026-12-03', 'realizada'],
      ['2026-12-10', 'marcada'],
      ['2026-12-17', 'marcada'],
      ['2026-12-24', 'marcada'],
    ])
    const depois = ocorrencias(dados, '2026-12-10', '2026-12-10', new Date(2026, 11, 10, 15, 0))
    expect(depois[0].situacao).toBe('pendente')
  })

  it('mudança de uma semana substitui a ocorrência virtual, mesmo remarcada para outra semana', () => {
    const mudanca = ag({ serieId: 's1', ocorrencia: '2026-12-17', data: '2026-12-22', hora: '16:00', remarcadaDe: { data: '2026-12-17', hora: '14:00' } })
    const dados = base({ series: [item('s1', serie())], agendamentos: [item('a1', mudanca)] })
    const dez = ocorrencias(dados, '2026-12-14', '2026-12-20', AGORA)
    expect(dez).toEqual([])
    const outra = ocorrencias(dados, '2026-12-21', '2026-12-27', AGORA)
    expect(outra.map((o) => [o.data, o.hora, o.agendamentoId])).toEqual([
      ['2026-12-22', '16:00', 'a1'],
      ['2026-12-24', '14:00', undefined],
    ])
  })

  it('falta e cancelamento vencem a sessão registrada no dia', () => {
    const dados = base({
      series: [item('s1', serie())],
      agendamentos: [item('a1', ag({ serieId: 's1', ocorrencia: '2026-12-03', data: '2026-12-03', situacao: 'falta' }))],
      sessoes: [{ pacienteId: 'p1', data: '2026-12-03' }],
    })
    expect(ocorrencias(dados, '2026-12-03', '2026-12-03', AGORA)[0].situacao).toBe('falta')
  })

  it('duas mudanças da mesma semana: vale a de HLC maior', () => {
    const a1 = item('a1', ag({ serieId: 's1', ocorrencia: '2026-12-10', situacao: 'falta' }), '0000000001-00000-a')
    const a2 = item('a2', ag({ serieId: 's1', ocorrencia: '2026-12-10', situacao: 'cancelada' }), '0000000002-00000-b')
    const dados = base({ series: [item('s1', serie())], agendamentos: [a1, a2] })
    const lista = ocorrencias(dados, '2026-12-10', '2026-12-10', AGORA)
    expect(lista).toHaveLength(1)
    expect(lista[0].situacao).toBe('cancelada')
    expect(mudancasDuplicadas([a1, a2])).toEqual(['a1'])
  })

  it('paciente encerrada: série para na data do encerramento; sem data, some', () => {
    const series = [item('s1', serie())]
    const comData = base({ series, pacientes: new Map([['p1', { status: 'encerrada' as const, encerramento: { data: '2026-12-10', motivo: 'alta' } }]]) })
    expect(ocorrencias(comData, '2026-12-01', '2026-12-31', AGORA).map((o) => o.data)).toEqual(['2026-12-03', '2026-12-10'])
    const semData = base({ series, pacientes: new Map([['p1', { status: 'encerrada' as const }]]) })
    expect(ocorrencias(semData, '2026-12-01', '2026-12-31', AGORA)).toEqual([])
  })

  it('agendamento de paciente excluída não aparece', () => {
    const dados = base({ agendamentos: [item('a1', ag({ pacienteId: 'outra' }))] })
    expect(ocorrencias(dados, '2026-12-10', '2026-12-10', AGORA)).toEqual([])
  })

  it('ordena por data e hora', () => {
    const dados = base({ agendamentos: [item('a', ag({ hora: '16:00' })), item('b', ag({ hora: '09:30' })), item('c', ag({ data: '2026-12-09', hora: '18:00' }))] })
    expect(ocorrencias(dados, '2026-12-01', '2026-12-31', AGORA).map((o) => o.agendamentoId)).toEqual(['c', 'b', 'a'])
  })
})

describe('mudanças', () => {
  const dados = base({ series: [item('s1', serie())] })
  const [o] = ocorrencias(dados, '2026-12-17', '2026-12-17', AGORA)

  it('registro de uma ocorrência virtual leva série e ocorrência', () => {
    const r = registroDaOcorrencia(o, { situacao: 'falta' })
    expect(r.id).toBeUndefined()
    expect(r.dados).toMatchObject({ serieId: 's1', ocorrencia: '2026-12-17', data: '2026-12-17', situacao: 'falta' })
  })

  it('limpar um campo tira a chave do registro', () => {
    const r = registroDaOcorrencia({ ...o, agendamentoId: 'a1', registro: ag({ serieId: 's1', ocorrencia: '2026-12-17', situacao: 'falta', motivo: 'x' }) }, { situacao: undefined, motivo: undefined })
    expect(r.id).toBe('a1')
    expect('situacao' in r.dados).toBe(false)
    expect('motivo' in r.dados).toBe(false)
  })

  it('remarcar guarda o horário original e esquece se voltar a ele', () => {
    const r = remarcar(o, '2026-12-18', '10:00')
    expect(r.dados.remarcadaDe).toEqual({ data: '2026-12-17', hora: '14:00' })
    const remarcada = { ...o, data: '2026-12-18', hora: '10:00', agendamentoId: 'a1', registro: r.dados }
    expect(remarcar(remarcada, '2026-12-19', '10:00').dados.remarcadaDe).toEqual({ data: '2026-12-17', hora: '14:00' })
    expect(remarcar(remarcada, '2026-12-17', '14:00').dados.remarcadaDe).toBeUndefined()
  })

  it('horas de aviso e sugestão de cobrança', () => {
    expect(horasDeAviso({ data: '2026-12-17', hora: '14:00' }, '2026-12-16T20:00')).toBe(18)
    expect(sugerirCobranca('falta', CONFIG_PADRAO)).toBe(true)
    expect(sugerirCobranca('falta', { ...CONFIG_PADRAO, cobrarFaltas: false })).toBe(false)
    expect(sugerirCobranca('cancelada', CONFIG_PADRAO, { canceladaPor: 'paciente', horasAviso: 18 })).toBe(true)
    expect(sugerirCobranca('cancelada', CONFIG_PADRAO, { canceladaPor: 'paciente', horasAviso: 30 })).toBe(false)
    expect(sugerirCobranca('cancelada', CONFIG_PADRAO, { canceladaPor: 'profissional', horasAviso: 1 })).toBe(false)
  })
})

describe('resumo e conflitos', () => {
  it('conta presenças, faltas e cancelamentos', () => {
    const dados = base({
      series: [item('s1', serie({ inicio: '2026-11-05' }))],
      agendamentos: [
        item('a1', ag({ serieId: 's1', ocorrencia: '2026-11-12', data: '2026-11-12', situacao: 'falta', pagamento: { modo: 'avulso' } })),
        item('a2', ag({ serieId: 's1', ocorrencia: '2026-11-19', data: '2026-11-19', situacao: 'cancelada', canceladaPor: 'paciente' })),
        item('a3', ag({ serieId: 's1', ocorrencia: '2026-11-26', data: '2026-11-26', situacao: 'cancelada', canceladaPor: 'profissional' })),
      ],
      sessoes: [{ pacienteId: 'p1', data: '2026-11-05' }],
    })
    const r = resumoPresenca(ocorrencias(dados, '2026-11-01', '2026-12-09', AGORA))
    expect(r).toEqual({ realizadas: 1, faltas: 1, faltasCobradas: 1, canceladasPaciente: 1, canceladasProfissional: 1, semRegistro: 1, taxaFaltas: 0.5 })
  })

  it('acha sobreposição de horário, sem contar canceladas', () => {
    const dados = base({ agendamentos: [item('a', ag({ hora: '14:00' })), item('b', ag({ hora: '16:00', situacao: 'cancelada' }))] })
    const lista = ocorrencias(dados, '2026-12-10', '2026-12-10', AGORA)
    expect(conflitos(lista, '2026-12-10', '14:30', 50).map((o) => o.chave)).toEqual(['a'])
    expect(conflitos(lista, '2026-12-10', '14:50', 50)).toEqual([])
    expect(conflitos(lista, '2026-12-10', '16:00', 50)).toEqual([])
    expect(conflitos(lista, '2026-12-10', '13:30', 50, 'a')).toEqual([])
  })
})
