import { useState } from 'react'
import { faseNaData, ROTULO_FASE } from '../../domain/ciclo'
import { hojeLocal } from '../../domain/datas'
import type { NivelRisco, Paciente, Sessao } from '../../domain/tipos'
import { AgendaPaciente } from '../agenda/AgendaPaciente'
import { Campo, Dia, Secao, Vazio } from '../comum'
import { useCofre, useRegistros } from '../contexto'

const ROTULO_RISCO: Record<NivelRisco, string> = {
  'nao-avaliado': 'Não avaliado',
  ausente: 'Ausente',
  baixo: 'Baixo',
  moderado: 'Moderado',
  alto: 'Alto',
}

export function Sessoes({ pacienteId, paciente }: { pacienteId: string; paciente: Paciente }) {
  const cofre = useCofre()
  const sessoes = useRegistros('sessao', pacienteId)
  const restritos = useRegistros('restrito', pacienteId)
  const menstruacoes = useRegistros('menstruacao', pacienteId).map((m) => m.dados)
  const [editando, setEditando] = useState<string | null>(null)
  const [novaAberta, setNovaAberta] = useState(sessoes.length === 0)
  const ordenadas = [...sessoes].sort((a, b) => (a.dados.data < b.dados.data ? 1 : -1))
  const sessaoEditada = editando ? cofre.obter(editando, 'sessao')?.dados : undefined

  const salvar = async (form: HTMLFormElement, id?: string) => {
    const d = new FormData(form)
    const sessao: Sessao = {
      tipo: 'sessao',
      pacienteId,
      data: String(d.get('data')),
      duracaoMin: d.get('duracao') ? Number(d.get('duracao')) : undefined,
      modalidade: d.get('modalidade') === 'online' ? 'online' : 'presencial',
      resumo: String(d.get('resumo') ?? '').trim(),
      intervencoes: String(d.get('intervencoes') ?? '').trim() || undefined,
      plano: String(d.get('plano') ?? '').trim() || undefined,
      risco: (d.get('risco') as NivelRisco) ?? 'nao-avaliado',
    }
    await cofre.salvar(sessao, id)
    setEditando(null)
    setNovaAberta(false)
  }

  const formulario = (s?: Sessao, id?: string) => (
    <form
      className="cartao"
      onSubmit={(e) => {
        e.preventDefault()
        void salvar(e.currentTarget, id)
      }}
    >
      <div className="linha">
        <Campo rotulo="Data">
          <input type="date" name="data" defaultValue={s?.data ?? hojeLocal()} required />
        </Campo>
        <Campo rotulo="Modalidade">
          <select name="modalidade" defaultValue={s?.modalidade ?? 'presencial'}>
            <option value="presencial">Presencial</option>
            <option value="online">Online</option>
          </select>
        </Campo>
        <Campo rotulo="Duração (min)">
          <input type="number" name="duracao" min={0} step={5} defaultValue={s?.duracaoMin ?? 50} />
        </Campo>
        <Campo rotulo="Risco avaliado">
          <select name="risco" defaultValue={s?.risco ?? 'nao-avaliado'}>
            {Object.entries(ROTULO_RISCO).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </Campo>
      </div>
      <Campo rotulo="Evolução">
        <textarea name="resumo" rows={5} defaultValue={s?.resumo} required />
      </Campo>
      <Campo rotulo="Procedimentos e intervenções">
        <textarea name="intervencoes" rows={2} defaultValue={s?.intervencoes} />
      </Campo>
      <Campo rotulo="Plano para a próxima sessão">
        <textarea name="plano" rows={2} defaultValue={s?.plano} />
      </Campo>
      <div className="acoes">
        <button type="button" className="botao-secundario" onClick={() => (id ? setEditando(null) : setNovaAberta(false))}>
          Cancelar
        </button>
        <button className="botao">Salvar sessão</button>
      </div>
    </form>
  )

  return (
    <div>
      <AgendaPaciente pacienteId={pacienteId} paciente={paciente} />
      <Secao titulo="Evolução das sessões" acao={!novaAberta && <button className="botao" onClick={() => setNovaAberta(true)}>Nova sessão</button>}>
        {novaAberta && formulario()}
        {ordenadas.length === 0 && !novaAberta && <Vazio>Nenhuma sessão registrada.</Vazio>}
        <ol className="lista-sessoes">
          {ordenadas.map(({ id, dados: s }) => {
            if (editando === id && sessaoEditada) return <li key={id}>{formulario(sessaoEditada, id)}</li>
            const fase = paciente.acompanharCiclo ? faseNaData(menstruacoes, s.data) : null
            return (
              <li key={id} className="sessao">
                <div className="sessao-topo">
                  <strong>
                    <Dia dia={s.data} />
                  </strong>
                  <span className="txt-fraco">
                    {s.modalidade === 'online' ? 'Online' : 'Presencial'}
                    {s.duracaoMin ? ` · ${s.duracaoMin} min` : ''}
                  </span>
                  {fase && fase !== 'indeterminada' && <span className={`selo selo-fase fase-borda-${fase}`}>{ROTULO_FASE[fase]}</span>}
                  {(s.risco === 'moderado' || s.risco === 'alto') && <span className="selo selo-risco">Risco {ROTULO_RISCO[s.risco].toLowerCase()}</span>}
                  <span className="espaco" />
                  <button className="botao-link" onClick={() => setEditando(id)}>
                    Editar
                  </button>
                </div>
                <p className="texto-livre">{s.resumo}</p>
                {s.intervencoes && <p className="texto-livre txt-fraco">Intervenções: {s.intervencoes}</p>}
                {s.plano && <p className="texto-livre txt-fraco">Plano: {s.plano}</p>}
              </li>
            )
          })}
        </ol>
      </Secao>

      <Secao titulo="Registro restrito">
        <p className="txt-fraco nota">Anotações de uso exclusivo do profissional. Ficam fora do prontuário entregue à paciente quando ela pedir acesso.</p>
        <form
          className="linha-form"
          onSubmit={async (e) => {
            e.preventDefault()
            const form = e.currentTarget
            const texto = String(new FormData(form).get('texto') ?? '').trim()
            if (!texto) return
            await cofre.salvar({ tipo: 'restrito', pacienteId, data: hojeLocal(), texto })
            form.reset()
          }}
        >
          <textarea name="texto" rows={2} placeholder="Nova anotação restrita" aria-label="Nova anotação restrita" />
          <button className="botao-secundario">Adicionar</button>
        </form>
        <ul className="lista-simples">
          {[...restritos]
            .sort((a, b) => (a.dados.data < b.dados.data ? 1 : -1))
            .map((r) => (
              <li key={r.id}>
                <strong>
                  <Dia dia={r.dados.data} />
                </strong>{' '}
                <span className="texto-livre">{r.dados.texto}</span>{' '}
                <button className="botao-link" onClick={() => confirm('Excluir esta anotação?') && cofre.excluir(r.id)}>
                  Excluir
                </button>
              </li>
            ))}
        </ul>
      </Secao>
    </div>
  )
}
