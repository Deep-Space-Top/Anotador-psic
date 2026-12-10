import { estadoAtual, ROTULO_FASE } from '../domain/ciclo'
import { hojeLocal } from '../domain/datas'
import { ROTULO_SITUACAO } from '../domain/tipos'
import { useCofre, useRegistros, useVersaoCofre } from './contexto'
import { nomeExibido } from './Pacientes'
import { ir } from './rotas'
import { Resumo } from './abas/Resumo'
import { Sessoes } from './abas/Sessoes'
import { CicloHumor } from './abas/CicloHumor'
import { Ficha } from './abas/Ficha'
import { Escalas } from './escalas/Escalas'

const ABAS = [
  { id: 'resumo', rotulo: 'Resumo' },
  { id: 'sessoes', rotulo: 'Sessões' },
  { id: 'ciclo', rotulo: 'Ciclo e humor' },
  { id: 'escalas', rotulo: 'Escalas' },
  { id: 'ficha', rotulo: 'Ficha' },
] as const

export function PacienteDetalhe({ id, aba = 'resumo' }: { id: string; aba?: string }) {
  const cofre = useCofre()
  useVersaoCofre()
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

  return (
    <div>
      <button type="button" className="botao-link" onClick={() => ir('/')}>
        ← Pacientes
      </button>
      <header className="cabecalho-paciente">
        <h2>
          {nomeExibido(p)} {p.pronomes && <span className="txt-fraco">({p.pronomes})</span>}
        </h2>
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
              Alergia: {a.dados.substancia}
            </span>
          ))}
        </div>
        {alertas
          .filter((a) => a.dados.fixado)
          .map((a) => (
            <div key={a.id} className={`alerta-fixado alerta-${a.dados.categoria}`}>
              {a.dados.texto}
            </div>
          ))}
      </header>

      <nav className="abas" role="tablist">
        {ABAS.map((a) => (
          <button key={a.id} type="button" role="tab" aria-selected={aba === a.id} className={aba === a.id ? 'aba ativa' : 'aba'} onClick={() => ir(`/paciente/${id}/${a.id}`)}>
            {a.rotulo}
          </button>
        ))}
      </nav>

      {aba === 'resumo' && <Resumo pacienteId={id} paciente={p} />}
      {aba === 'sessoes' && <Sessoes pacienteId={id} paciente={p} />}
      {aba === 'ciclo' && <CicloHumor pacienteId={id} paciente={p} />}
      {aba === 'escalas' && <Escalas pacienteId={id} paciente={p} />}
      {aba === 'ficha' && <Ficha pacienteId={id} paciente={p} />}
    </div>
  )
}
