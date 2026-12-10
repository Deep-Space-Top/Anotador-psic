// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import type { Cofre } from '../cofre/cofre'
import { somarDias, type DiaISO } from './datas'
import type { AplicacaoEscala, Nivel, RegistroDiario } from './tipos'

/**
 * Cria uma paciente fictícia com 5 ciclos, 4 meses de registro diário, piora pré-menstrual
 * e um trecho de elevação, para conhecer os gráficos sem digitar dados reais.
 */
export async function criarPacienteExemplo(cofre: Cofre, hoje: DiaISO): Promise<string> {
  let semente = 42
  const aleatorio = () => {
    semente = (semente * 1103515245 + 12345) % 2147483648
    return semente / 2147483648
  }

  const pacienteId = await cofre.salvar({
    tipo: 'paciente',
    nome: 'Paciente Exemplo (fictícia)',
    pronomes: 'ela/dela',
    demanda: 'Oscilações de humor e piora importante na semana antes da menstruação. Dados fictícios para demonstração.',
    objetivos: 'Mapear a relação entre ciclo, sono e humor; estabilizar a rotina.',
    menstrua: 'sim',
    acompanharCiclo: true,
    situacaoReprodutiva: 'ciclando',
    status: 'ativa',
    cobranca: { modo: 'pacote', pagaNaSessao: false, valorSessaoCentavos: 20000, formaPadrao: 'pix' },
  })

  const duracoes = [29, 27, 30, 28]
  const inicios: DiaISO[] = [somarDias(hoje, -21)]
  for (const d of duracoes) inicios.unshift(somarDias(inicios[0], -d))
  for (const inicio of inicios) await cofre.salvar({ tipo: 'menstruacao', pacienteId, inicio, fim: somarDias(inicio, 4), fonte: 'sessao' })

  const inicioLitio = somarDias(hoje, -100)
  const trocaDose = somarDias(hoje, -55)
  await cofre.salvar({ tipo: 'medicacao', pacienteId, nome: 'Carbonato de lítio', dose: '600 mg', frequencia: 'à noite', prescritor: 'Psiquiatra (exemplo)', inicio: inicioLitio, fim: trocaDose })
  await cofre.salvar({ tipo: 'medicacao', pacienteId, nome: 'Carbonato de lítio', dose: '900 mg', frequencia: 'à noite', prescritor: 'Psiquiatra (exemplo)', inicio: trocaDose })
  await cofre.salvar({ tipo: 'alergia', pacienteId, substancia: 'Dipirona', reacao: 'urticária', gravidade: 'moderada' })
  const alertaRisco = await cofre.salvar({ tipo: 'alerta', pacienteId, texto: 'Dado fictício: reavaliar risco na semana pré-menstrual.', categoria: 'risco', fixado: true })

  const elevacaoInicio = somarDias(hoje, -62)
  const nivel = (v: number) => Math.max(0, Math.min(3, Math.round(v))) as Nivel
  for (let i = 119; i >= 0; i--) {
    const data = somarDias(hoje, -i)
    if (aleatorio() < 0.08) continue // alguns dias sem registro
    const proximo = inicios.find((x) => x > data)
    const preMenstrual = proximo !== undefined && somarDias(proximo, -7) <= data
    const emElevacao = data >= elevacaoInicio && data <= somarDias(elevacaoInicio, 4)
    const r: RegistroDiario = {
      tipo: 'diario',
      pacienteId,
      data,
      elevado: emElevacao ? 2 : nivel(aleatorio() * 0.8),
      deprimido: emElevacao ? 0 : nivel((preMenstrual ? 2.3 : 0.3) + aleatorio() * 0.9),
      irritavel: nivel((preMenstrual || emElevacao ? 1.8 : 0.2) + aleatorio() * 0.8),
      ansioso: nivel((preMenstrual ? 1.4 : 0.5) + aleatorio() * 0.8),
      energia: emElevacao ? 3 : nivel(1.5 + aleatorio()),
      horasSono: emElevacao ? 4 + Math.round(aleatorio() * 2) / 2 : 7 + Math.round(aleatorio() * 3) / 2,
      adesao: emElevacao && aleatorio() < 0.6 ? 'nenhuma' : 'total',
      fonte: 'paciente',
    }
    await cofre.salvar(r)
  }

  const sessoes: [number, string][] = [
    [84, 'Primeira sessão (exemplo). Relata oscilações de humor desde a adolescência e piora na semana antes da menstruação.'],
    [56, 'Relata dias com pouca necessidade de sono e aceleração na semana anterior. Combinado registro diário de sono.'],
    [28, 'Semana pré-menstrual difícil, com irritabilidade e choro. Revisamos o plano de segurança.'],
    [7, 'Rotina mais regular. Usando o diário todos os dias.'],
  ]
  // Pacote de 3 sessões pago no início: a 4ª sessão aparece como não paga (o pacote acabou).
  await cofre.salvar({ tipo: 'pacote', pacienteId, sessoes: 3, valorCentavos: 54000, inicio: somarDias(hoje, -84), pagoEm: somarDias(hoje, -84), forma: 'pix' })
  for (const [dias, resumo] of sessoes) {
    await cofre.salvar({
      tipo: 'sessao',
      pacienteId,
      data: somarDias(hoje, -dias),
      modalidade: 'presencial',
      duracaoMin: 50,
      resumo,
      risco: dias === 28 ? 'baixo' : 'ausente',
      pagamento: { modo: 'pacote', valorCentavos: 20000 },
    })
  }
  // PHQ-9 e GAD-7 a cada 2 semanas, mais altos quando a janela de 2 semanas cai antes da menstruação.
  const espalhar = (total: number, itens: number): Nivel[] => Array.from({ length: itens }, (_, k) => Math.min(3, Math.floor((total + k) / itens)) as Nivel)
  for (let dias = 112; dias >= 0; dias -= 14) {
    const data = somarDias(hoje, -dias)
    const proximo = inicios.find((x) => x > data) ?? somarDias(inicios.at(-1)!, 28)
    const diasAntes = Math.round((Date.parse(proximo) - Date.parse(data)) / 86_400_000)
    const lutea = diasAntes <= 9
    const phq = (lutea ? 13 : 5) + Math.round(aleatorio() * 3)
    // O item 9 (risco) só pontua numa aplicação, a da sessão em que o plano de segurança foi revisto.
    const comRisco = dias === 28
    const respostasPhq = [...espalhar(phq, 8), (comRisco ? 1 : 0) as Nivel]
    const aplicacoes: AplicacaoEscala[] = [
      { tipo: 'escala', pacienteId, escala: 'phq9', data, respostas: respostasPhq, modo: 'sessao', alertaId: comRisco ? alertaRisco : undefined },
      { tipo: 'escala', pacienteId, escala: 'gad7', data, respostas: espalhar((lutea ? 10 : 5) + Math.round(aleatorio() * 3), 7), modo: 'sessao' },
    ]
    for (const a of aplicacoes) await cofre.salvar(a)
  }

  // Agenda: horário fixo no dia da semana de amanhã, com uma falta cobrada, uma desmarcação,
  // uma semana sem registro e uma remarcação, para mostrar a agenda e o lembrete.
  const inicioSerie = somarDias(hoje, -20)
  const serieId = await cofre.salvar({ tipo: 'serie-agenda', pacienteId, inicio: inicioSerie, hora: '14:00', duracaoMin: 50, intervaloSemanas: 1, modalidade: 'presencial' })
  const semana = (n: number) => somarDias(inicioSerie, 7 * n)
  const base = { tipo: 'agendamento' as const, pacienteId, hora: '14:00', duracaoMin: 50, modalidade: 'presencial' as const, serieId }
  await cofre.salvar({ ...base, ocorrencia: semana(0), data: semana(0), situacao: 'falta', pagamento: { modo: 'avulso' } })
  await cofre.salvar({ ...base, ocorrencia: semana(1), data: semana(1), situacao: 'cancelada', canceladaPor: 'paciente', avisoEm: `${somarDias(semana(1), -2)}T09:00` })
  await cofre.salvar({ ...base, ocorrencia: semana(4), data: somarDias(semana(4), 1), hora: '10:00', remarcadaDe: { data: semana(4), hora: '14:00' } })
  return pacienteId
}
