// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useId, useState } from 'react'
import { lerReais, pagamentoPadrao, reaisParaCampo, ROTULO_FORMA } from '../../domain/financeiro'
import type { DiaISO } from '../../domain/datas'
import type { Cobranca, FormaPagamento, PagamentoSessao } from '../../domain/tipos'
import { ir } from '../rotas'
import { useSituacao } from './dados'
import './financeiro.css'

type Modo = PagamentoSessao['modo'] | 'nao-informado'

/**
 * Bloco de pagamento dentro do formulário de sessão (campos não controlados, lidos por `lerPagamento`).
 * Sessão nova já vem como o combinado com a paciente: paga no fim, pendente, pacote ou sem cobrança.
 */
export function CamposPagamento({ pacienteId, sessaoId, cobranca, atual, dataSessao }: { pacienteId: string; sessaoId?: string; cobranca?: Cobranca; atual?: PagamentoSessao; dataSessao: DiaISO }) {
  const novo = !sessaoId
  const id = useId()
  const inicial: PagamentoSessao | undefined = atual ?? (novo ? pagamentoPadrao(cobranca, dataSessao) : undefined)
  const [modo, setModo] = useState<Modo>(inicial?.modo ?? 'nao-informado')
  const [paga, setPaga] = useState(!!inicial?.pagoEm)
  const situacao = useSituacao(pacienteId)
  const restantes = situacao.pacotes.filter((u) => u.pacote.inicio <= dataSessao).reduce((s, u) => s + u.restantes, 0)
  const estado = sessaoId ? situacao.porSessao.get(sessaoId) : undefined
  const opcoes: [Modo, string][] = [
    ['avulso', 'Por sessão'],
    ['pacote', 'Pacote'],
    ['sem-cobranca', 'Sem cobrança'],
  ]
  if (!novo && !atual) opcoes.push(['nao-informado', 'Não informar'])

  return (
    <fieldset className="pagamento-sessao">
      <legend>Pagamento</legend>
      <div className="segmentado" role="radiogroup" aria-label="Como esta sessão é paga">
        {opcoes.map(([v, r]) => (
          <label key={v}>
            <input type="radio" name="pg_modo" value={v} checked={modo === v} onChange={() => setModo(v)} />
            <span>{r}</span>
          </label>
        ))}
      </div>

      {modo === 'avulso' && (
        <div className="pagamento-linha">
          <label className="campo campo-valor">
            <span className="campo-rotulo">Valor (R$)</span>
            <input name="pg_valor" inputMode="decimal" autoComplete="off" placeholder="0,00" defaultValue={reaisParaCampo(inicial?.valorCentavos ?? cobranca?.valorSessaoCentavos)} />
          </label>
          <label className="opcao opcao-paga">
            <input type="checkbox" name="pg_paga" checked={paga} onChange={(e) => setPaga(e.target.checked)} /> Paga
          </label>
          {paga && (
            <>
              <label className="campo">
                <span className="campo-rotulo">Pago em</span>
                <input type="date" name="pg_pagoEm" defaultValue={inicial?.pagoEm ?? dataSessao} />
              </label>
              <label className="campo">
                <span className="campo-rotulo">Forma</span>
                <select name="pg_forma" defaultValue={inicial?.forma ?? cobranca?.formaPadrao ?? ''}>
                  <option value="">Não informar</option>
                  {Object.entries(ROTULO_FORMA).map(([v, r]) => (
                    <option key={v} value={v}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {inicial?.recibo && <input type="hidden" name="pg_recibo" value="1" />}
        </div>
      )}

      {modo === 'pacote' && (
        <p className="pagamento-info" id={`${id}-pacote`}>
          {estado?.tipo === 'pacote' && atual?.modo === 'pacote' ? (
            <>
              Sessão {estado.numero} de {estado.total} do pacote.
            </>
          ) : restantes > 0 ? (
            <>Usa o pacote: {restantes === 1 ? 'resta 1 sessão' : `restam ${restantes} sessões`}.</>
          ) : (
            <>
              Nenhum pacote com saldo nesta data: a sessão fica como <strong>não paga</strong>.{' '}
              <button type="button" className="botao-link" onClick={() => ir(`/paciente/${pacienteId}/pagamentos`)}>
                Registrar pacote
              </button>
            </>
          )}
          <input type="hidden" name="pg_valor" value={reaisParaCampo(inicial?.valorCentavos ?? cobranca?.valorSessaoCentavos)} />
        </p>
      )}

      {!cobranca && novo && (
        <p className="campo-dica">
          Dica: defina o valor e o jeito de pagar desta paciente em{' '}
          <button type="button" className="botao-link" onClick={() => ir(`/paciente/${pacienteId}/pagamentos`)}>
            Pagamentos
          </button>
          , e as próximas sessões já vêm preenchidas.
        </p>
      )}
    </fieldset>
  )
}

/** Lê o bloco de pagamento do formulário. `undefined` = não informado. */
export function lerPagamento(d: FormData, dataSessao: DiaISO): PagamentoSessao | undefined {
  const modo = String(d.get('pg_modo') ?? 'nao-informado') as Modo
  if (modo === 'nao-informado') return undefined
  if (modo === 'sem-cobranca') return { modo }
  const valorCentavos = lerReais(String(d.get('pg_valor') ?? ''))
  if (modo === 'pacote') return { modo, valorCentavos }
  const paga = d.get('pg_paga') === 'on'
  const forma = (String(d.get('pg_forma') ?? '') || undefined) as FormaPagamento | undefined
  return {
    modo,
    valorCentavos,
    pagoEm: paga ? String(d.get('pg_pagoEm') || dataSessao) : undefined,
    forma: paga ? forma : undefined,
    recibo: paga && d.get('pg_recibo') === '1' ? true : undefined,
  }
}
