import { estadoAtual, ROTULO_FASE } from '../domain/ciclo'
import { hojeLocal } from '../domain/datas'
import { ROTULO_SITUACAO } from '../domain/tipos'
import { useCofre, useRegistros, useVersaoCofre } from './contexto'
import { nomeExibido } from './Pacientes'
import { ir, useRota } from './rotas'
import { Resumo } from './abas/Resumo'
import { Sessoes } from './abas/Sessoes'
import { CicloHumor } from './abas/CicloHumor'
import { Ficha } from './abas/Ficha'

const ABAS = [
  { id: 'resumo', rotulo: 'Resumo' },
  { id: 'sessoes', rotulo: 'Sessões' },
  { id: 'ciclo', rotulo: 'Ciclo e humor', curto: 'Ciclo' },
  { id: 'ficha', rotulo: 'Ficha' },
] as const

export function PacienteDetalhe({ id, aba = 'resumo' }: { id: string; aba?: string }) {
  const cofre = useCofre()
  useVersaoCofre()
  const { params } = useRota()
  const item = cofre.obter(id, 'paciente')
  const alergias = useRegistros('alergia', id)
  const alertas = useRegistros('alerta', id)
  const menstruacoes = useRegistros('menstruacao', id)

  if (!item) {
    return (
      <p className="aviso">
        Paciente não encontrada. <button className="botao-link" onClick={() => ir('/')}>Voltar à lista</button>
      </p>
    )
  }
  const p = item.dados
  const estado = p.acompanharCiclo ? estadoAtual(menstruacoes.map((m) => m.dados), hojeLocal(), p.situacaoReprodutiva) : null
  // `t` muda a cada pedido de registro: as abas recebem uma chave nova e abrem o formulário certo.
  const pedido = params.get('t') ?? 'inicial'

  return (
    <div>
      <button type="button" className="botao-link" onClick={() => ir('/')}>
        ← Pacientes
      </button>
      <header className="cabecalho-paciente">
        <h1>
          {nomeExibido(p)} {p.pronomes && <span className="txt-fraco">({p.pronomes})</span>}
        </h1>
        {p.nomeSocial && <div className="txt-fraco">Nome civil: {p.nome}</div>}
        <div className="selos">
          {p.status === 'encerrada' && <span className="selo">Encerrada</span>}
          {estado?.tipo === 'ativo' && (
            <span className={`selo selo-fase fase-borda-${estado.fase}`}>
              {ROTULO_FASE[estado.fase]} · dia {estado.dia}
            </span>
          )}
          {p.acompanharCiclo && p.situacaoReprodutiva !== 'ciclando' && <span className="selo">{ROTULO_SITUACAO[p.situacaoReprodutiva]}</span>}
          {alergias.map((a) => (
            <span key={a.id} className="selo selo-alergia">
              {a.dados.gravidade ? `Alergia ${a.dados.gravidade}: ` : 'Alergia: '}
              {a.dados.substancia}
            </span>
          ))}
        </div>
        {alertas
          .filter((a) => a.dados.fixado)
          .map((a) => (
            <div key={a.id} className={`alerta-fixado alerta-${a.dados.categoria}`}>
              {a.dados.categoria === 'risco' && <strong className="alerta-rotulo">Risco: </strong>}
              {a.dados.texto}
            </div>
          ))}
      </header>

      <nav className="acoes-paciente" aria-label="Registrar">
        <button type="button" className="botao" onClick={() => ir(`/paciente/${id}/sessoes?nova=1&t=${Date.now()}`)}>
          Nova sessão
        </button>
        <button type="button" className="botao-secundario" onClick={() => ir(`/paciente/${id}/ciclo?registrar=dia&t=${Date.now()}`)}>
          Registrar humor
        </button>
        {p.acompanharCiclo && (
          <button type="button" className="botao-secundario" onClick={() => ir(`/paciente/${id}/ciclo?t=${Date.now()}`)}>
            Menstruação
          </button>
        )}
      </nav>

      <nav className="abas" aria-label="Seções do prontuário">
        {ABAS.map((a) => (
          <button
            key={a.id}
            type="button"
            aria-current={aba === a.id ? 'page' : undefined}
            className={aba === a.id ? 'aba ativa' : 'aba'}
            onClick={() => ir(`/paciente/${id}/${a.id}`)}
          >
            <span className="rotulo-longo">{a.rotulo}</span>
            <span className="rotulo-curto">{'curto' in a ? a.curto : a.rotulo}</span>
          </button>
        ))}
      </nav>

      {aba === 'resumo' && <Resumo pacienteId={id} paciente={p} />}
      {aba === 'sessoes' && <Sessoes key={pedido} pacienteId={id} paciente={p} abrirNova={params.get('nova') === '1'} />}
      {aba === 'ciclo' && (
        <CicloHumor key={pedido} pacienteId={id} paciente={p} abrirRegistro={params.get('registrar') === 'dia'} diaInicial={params.get('dia')} />
      )}
      {aba === 'ficha' && <Ficha pacienteId={id} paciente={p} />}
    </div>
  )
}
