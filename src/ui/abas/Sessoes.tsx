import { useState } from 'react'
import { faseNaData, ROTULO_FASE } from '../../domain/ciclo'
import { formatarDia, hojeLocal } from '../../domain/datas'
import type { NivelRisco, Paciente, Sessao } from '../../domain/tipos'
import { Campo, Dia, Secao, Vazio } from '../comum'
import { useCofre, useRegistros } from '../contexto'
import { ir } from '../rotas'

const ROTULO_RISCO: Record<NivelRisco, string> = {
  'nao-avaliado': 'Não avaliado',
  ausente: 'Ausente',
  baixo: 'Baixo',
  moderado: 'Moderado',
  alto: 'Alto',
}

/** Evolução primeiro. Data, modalidade, duração e risco ficam numa linha que abre os campos. */
function FormularioSessao({
  pacienteId,
  id,
  sessao,
  ultimoPlano,
  aoConcluir,
  aoCancelar,
}: {
  pacienteId: string
  id?: string
  sessao?: Sessao
  ultimoPlano?: Sessao
  aoConcluir: (salva: Sessao) => void
  aoCancelar: () => void
}) {
  const cofre = useCofre()
  const [data, setData] = useState(sessao?.data ?? hojeLocal())
  const [modalidade, setModalidade] = useState<'presencial' | 'online'>(sessao?.modalidade ?? 'presencial')
  const [duracao, setDuracao] = useState(String(sessao?.duracaoMin ?? 50))
  const [risco, setRisco] = useState<NivelRisco>(sessao?.risco ?? 'nao-avaliado')
  const resumoMetadados = `${data === hojeLocal() ? 'Hoje' : formatarDia(data)} · ${modalidade === 'online' ? 'Online' : 'Presencial'} · ${
    duracao ? `${duracao} min` : 'sem duração'
  } · Risco ${ROTULO_RISCO[risco].toLowerCase()}`

  return (
    <form
      className="cartao"
      onSubmit={async (e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        const registro: Sessao = {
          tipo: 'sessao',
          pacienteId,
          data,
          duracaoMin: duracao ? Number(duracao) : undefined,
          modalidade,
          resumo: String(f.get('resumo') ?? '').trim(),
          intervencoes: String(f.get('intervencoes') ?? '').trim() || undefined,
          plano: String(f.get('plano') ?? '').trim() || undefined,
          risco,
        }
        await cofre.salvar(registro, id)
        aoConcluir(registro)
      }}
    >
      {!sessao && ultimoPlano?.plano && (
        <p className="plano-anterior">
          <strong>Plano combinado em {formatarDia(ultimoPlano.data)}:</strong> {ultimoPlano.plano}
        </p>
      )}
      <Campo rotulo="Evolução">
        <textarea name="resumo" rows={6} defaultValue={sessao?.resumo} required autoFocus={!sessao} />
      </Campo>
      <details className="metadados-sessao" open={!!sessao}>
        <summary>{resumoMetadados}</summary>
        <div className="linha">
          <Campo rotulo="Data">
            <input type="date" value={data} onChange={(e) => e.target.value && setData(e.target.value)} required />
          </Campo>
          <Campo rotulo="Modalidade">
            <select value={modalidade} onChange={(e) => setModalidade(e.target.value === 'online' ? 'online' : 'presencial')}>
              <option value="presencial">Presencial</option>
              <option value="online">Online</option>
            </select>
          </Campo>
          <Campo rotulo="Duração (min)">
            <input type="number" min={0} step={5} value={duracao} onChange={(e) => setDuracao(e.target.value)} />
          </Campo>
          <Campo rotulo="Risco avaliado">
            <select value={risco} onChange={(e) => setRisco(e.target.value as NivelRisco)}>
              {Object.entries(ROTULO_RISCO).map(([v, r]) => (
                <option key={v} value={v}>
                  {r}
                </option>
              ))}
            </select>
          </Campo>
        </div>
      </details>
      <Campo rotulo="Procedimentos e intervenções">
        <textarea name="intervencoes" rows={2} defaultValue={sessao?.intervencoes} />
      </Campo>
      <Campo rotulo="Plano para a próxima sessão">
        <textarea name="plano" rows={2} defaultValue={sessao?.plano} />
      </Campo>
      <div className="acoes">
        <button type="button" className="botao-secundario" onClick={aoCancelar}>
          Cancelar
        </button>
        <button className="botao">Salvar sessão</button>
      </div>
    </form>
  )
}

export function Sessoes({ pacienteId, paciente, abrirNova = false }: { pacienteId: string; paciente: Paciente; abrirNova?: boolean }) {
  const cofre = useCofre()
  const sessoes = useRegistros('sessao', pacienteId)
  const restritos = useRegistros('restrito', pacienteId)
  const menstruacoes = useRegistros('menstruacao', pacienteId).map((m) => m.dados)
  const [editando, setEditando] = useState<string | null>(null)
  const [novaAberta, setNovaAberta] = useState(sessoes.length === 0 || abrirNova)
  const [salva, setSalva] = useState<Sessao | null>(null)
  const ordenadas = [...sessoes].sort((a, b) => (a.dados.data < b.dados.data ? 1 : -1))
  const sessaoEditada = editando ? cofre.obter(editando, 'sessao')?.dados : undefined
  const ultimoPlano = ordenadas.map((s) => s.dados).find((s) => s.plano)

  return (
    <div>
      <Secao
        titulo="Evolução das sessões"
        acao={
          !novaAberta && (
            <button
              className="botao"
              onClick={() => {
                setNovaAberta(true)
                setSalva(null)
              }}
            >
              Nova sessão
            </button>
          )
        }
      >
        {salva && (
          <div className="aviso-pos-sessao" role="status">
            <span>Sessão de {formatarDia(salva.data)} salva.</span>
            <button className="botao-secundario" onClick={() => ir(`/paciente/${pacienteId}/ciclo?registrar=dia&dia=${salva.data}&t=${Date.now()}`)}>
              Registrar humor desde {formatarDia(salva.data)}
            </button>
            {paciente.acompanharCiclo && (
              <button className="botao-secundario" onClick={() => ir(`/paciente/${pacienteId}/ciclo?t=${Date.now()}`)}>
                Registrar menstruação
              </button>
            )}
          </div>
        )}
        {novaAberta && (
          <FormularioSessao
            pacienteId={pacienteId}
            ultimoPlano={ultimoPlano}
            aoConcluir={(s) => {
              setNovaAberta(false)
              setSalva(s)
            }}
            aoCancelar={() => setNovaAberta(false)}
          />
        )}
        {ordenadas.length === 0 && !novaAberta && <Vazio>Nenhuma sessão registrada. Toque em Nova sessão para registrar a primeira.</Vazio>}
        <ol className="lista-sessoes">
          {ordenadas.map(({ id, dados: s }) => {
            if (editando === id && sessaoEditada)
              return (
                <li key={id}>
                  <FormularioSessao
                    pacienteId={pacienteId}
                    id={id}
                    sessao={sessaoEditada}
                    aoConcluir={() => setEditando(null)}
                    aoCancelar={() => setEditando(null)}
                  />
                </li>
              )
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
