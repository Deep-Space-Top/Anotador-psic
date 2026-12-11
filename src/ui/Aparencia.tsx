// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useState, type ReactNode } from 'react'
import { ROTULO_FASE } from '../domain/ciclo'
import { APARENCIA_PADRAO, lerAparencia, salvarAparencia, TAMANHOS, type Aparencia as Preferencias } from './preferenciasAparencia'
import { Secao } from './comum'
import { ir } from './rotas'

const FASES = ['menstrual', 'folicular', 'ovulatoria', 'lutea', 'premenstrual'] as const

/** Grupo de escolha única, com o mesmo visual dos chips de visão (alvos de 44 px, estado em aria-pressed). */
function Opcoes<T extends string | number>({ rotulo, valor, opcoes, aoEscolher }: { rotulo: string; valor: T; opcoes: { id: T; rotulo: ReactNode }[]; aoEscolher: (v: T) => void }) {
  return (
    <fieldset className="aparencia-grupo">
      <legend>{rotulo}</legend>
      <div className="seletor-visoes aparencia-opcoes">
        {opcoes.map((o) => (
          <button key={String(o.id)} type="button" className="visao-botao" aria-pressed={valor === o.id} onClick={() => aoEscolher(o.id)}>
            {o.rotulo}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

/**
 * Aparência deste aparelho: tema, texto, cores e paletas para daltonismo. Vale na hora e fica salva só
 * neste aparelho (não sincroniza: cada pessoa ou aparelho pode precisar de um ajuste diferente).
 */
export function Aparencia() {
  const [a, setA] = useState<Preferencias>(lerAparencia)
  const mudar = (parte: Partial<Preferencias>) => {
    const nova = { ...a, ...parte }
    setA(nova)
    salvarAparencia(nova)
  }

  return (
    <div className="pagina-aparencia">
      <p className="linha-voltar">
        <button type="button" className="botao-link" onClick={() => ir('/')}>
          ← Pacientes
        </button>
      </p>
      <h1>Aparência e acessibilidade</h1>
      <p className="txt-fraco">As mudanças valem na hora e ficam salvas só neste aparelho.</p>

      <Secao titulo="Texto">
        <Opcoes
          rotulo="Tamanho do texto"
          valor={a.tamanho}
          opcoes={TAMANHOS.map((t) => ({ id: t, rotulo: `${String(t).replace('.', ',')}%` }))}
          aoEscolher={(tamanho) => mudar({ tamanho })}
        />
        <Opcoes
          rotulo="Fonte"
          valor={a.fonte}
          opcoes={[
            { id: 'sistema', rotulo: 'Padrão' },
            { id: 'legivel', rotulo: <span className="amostra-fonte-legivel">Mais legível</span> },
            { id: 'serifada', rotulo: <span className="amostra-fonte-serifada">Serifada</span> },
          ]}
          aoEscolher={(fonte) => mudar({ fonte })}
        />
        <label className="aparencia-caixa">
          <input type="checkbox" checked={a.espacoAmplo} onChange={(e) => mudar({ espacoAmplo: e.target.checked })} />
          Mais espaço entre linhas e letras
        </label>
      </Secao>

      <Secao titulo="Cores">
        <Opcoes
          rotulo="Tema"
          valor={a.tema}
          opcoes={[
            { id: 'auto', rotulo: 'Igual ao aparelho' },
            { id: 'claro', rotulo: 'Claro' },
            { id: 'escuro', rotulo: 'Escuro' },
          ]}
          aoEscolher={(tema) => mudar({ tema })}
        />
        <Opcoes
          rotulo="Cor principal"
          valor={a.cor}
          opcoes={(
            [
              ['azul', 'Azul', '#2c5f8a'],
              ['verde', 'Verde', '#2f6b3a'],
              ['roxo', 'Roxo', '#5b3f8f'],
              ['grafite', 'Grafite', '#3f4a55'],
            ] as const
          ).map(([id, nome, cor]) => ({
            id,
            rotulo: (
              <>
                <span className="amostra-cor" style={{ background: cor }} aria-hidden="true" />
                {nome}
              </>
            ),
          }))}
          aoEscolher={(cor) => mudar({ cor })}
        />
        <label className="aparencia-caixa">
          <input type="checkbox" checked={a.contrasteAlto} onChange={(e) => mudar({ contrasteAlto: e.target.checked })} />
          Contraste alto (textos secundários e bordas mais nítidos)
        </label>
        <Opcoes
          rotulo="Cores das fases e dos gráficos"
          valor={a.paleta}
          opcoes={[
            { id: 'padrao', rotulo: 'Padrão' },
            { id: 'vermelho-verde', rotulo: 'Daltonismo vermelho e verde' },
            { id: 'azul-amarelo', rotulo: 'Daltonismo azul e amarelo' },
          ]}
          aoEscolher={(paleta) => mudar({ paleta })}
        />
        <p className="txt-fraco nota">
          Vermelho e verde: protanopia e deuteranopia, os tipos mais comuns. Azul e amarelo: tritanopia. Os nomes das fases continuam escritos nos gráficos e nas legendas.
        </p>
        <ul className="legenda aparencia-amostra" aria-label="Amostra das cores das fases">
          {FASES.map((f) => (
            <li key={f}>
              <span className={`amostra fase-${f}`} aria-hidden="true" /> {ROTULO_FASE[f]}
            </li>
          ))}
        </ul>
      </Secao>

      <div className="acoes acoes-inicio">
        <button type="button" className="botao-secundario" onClick={() => mudar(APARENCIA_PADRAO)}>
          Voltar ao padrão
        </button>
      </div>
    </div>
  )
}
