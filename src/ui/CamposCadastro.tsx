// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useState } from 'react'
import { SITUACOES_COM_MENSTRUACAO, MOTIVOS_SEM_MENSTRUACAO } from '../domain/cadastro'
import type { Menstrua } from '../domain/tipos'
import { Campo } from './comum'

const OPCOES_MENSTRUA: { valor: Menstrua; rotulo: string }[] = [
  { valor: 'sim', rotulo: 'Sim' },
  { valor: 'nao', rotulo: 'Não' },
  { valor: 'nao-informado', rotulo: 'Não informado' },
]

const OPCOES_SIM: { valor: string; rotulo: string }[] = [
  { valor: 'ciclando', rotulo: 'Ciclando naturalmente' },
  { valor: 'contracepcao-hormonal', rotulo: 'Contracepção hormonal' },
  { valor: 'perimenopausa', rotulo: 'Perimenopausa' },
]

const ROTULO_NAO: Record<string, string> = {
  gestante: 'Gestação',
  'pos-parto': 'Pós-parto',
  menopausa: 'Menopausa',
  'contracepcao-hormonal': 'Contracepção que suspende a menstruação',
  outro: 'Outro',
  'nao-se-aplica': 'Não se aplica',
}

const GENEROS_SUGERIDOS = ['mulher cis', 'mulher trans', 'homem cis', 'homem trans', 'pessoa não binária', 'prefere não informar']
const PRONOMES_PREDEFINIDOS = ['ela/dela', 'ele/dele', 'elu/delu']

/**
 * "Menstrua atualmente?" com Sim, Não ou Não informado. Sim pede a situação; Não pede o motivo.
 * O gênero não responde a isso e não é usado para preencher nada.
 */
export function CamposCiclo({ inicial, desdeInicial }: { inicial?: { menstrua: Menstrua; escolha: string }; desdeInicial?: string }) {
  const [menstrua, setMenstrua] = useState<Menstrua | ''>(inicial?.menstrua ?? '')
  const [escolha, setEscolha] = useState(inicial?.escolha ?? '')

  const trocar = (v: Menstrua) => {
    setMenstrua(v)
    if (v === 'sim') setEscolha((SITUACOES_COM_MENSTRUACAO as readonly string[]).includes(escolha) ? escolha : 'ciclando')
    if (v === 'nao') setEscolha(MOTIVOS_SEM_MENSTRUACAO.includes(escolha) ? escolha : '')
  }

  return (
    <>
      <fieldset className="grupo-campos">
        <legend>Menstrua atualmente?</legend>
        {OPCOES_MENSTRUA.map((o) => (
          <label key={o.valor} className="opcao">
            <input type="radio" name="menstrua" value={o.valor} checked={menstrua === o.valor} onChange={() => trocar(o.valor)} /> {o.rotulo}
          </label>
        ))}
      </fieldset>

      {menstrua === 'sim' && (
        <Campo rotulo="Situação">
          <select name="escolha" value={escolha} onChange={(e) => setEscolha(e.target.value)}>
            {OPCOES_SIM.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.rotulo}
              </option>
            ))}
          </select>
        </Campo>
      )}

      {menstrua === 'nao' && (
        <Campo rotulo="Motivo">
          <select name="escolha" value={escolha} onChange={(e) => setEscolha(e.target.value)}>
            {escolha === '' && <option value="">Escolha o motivo</option>}
            {Object.entries(ROTULO_NAO).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </Campo>
      )}

      {(menstrua === 'nao' || (menstrua === 'sim' && escolha !== 'ciclando')) && (
        <Campo rotulo="Desde">
          <input type="date" name="situacaoDesde" defaultValue={desdeInicial} />
        </Campo>
      )}
    </>
  )
}

/** Gênero: campo opcional, de texto livre, com sugestões. */
export function CampoGenero({ valor }: { valor?: string }) {
  return (
    <Campo rotulo="Gênero (opcional)">
      <input name="genero" list="generos-sugeridos" defaultValue={valor} />
      <datalist id="generos-sugeridos">
        {GENEROS_SUGERIDOS.map((g) => (
          <option key={g} value={g} />
        ))}
      </datalist>
    </Campo>
  )
}

/** Pronomes: três opções prontas e "outro" com texto livre. */
export function CampoPronomes({ valor }: { valor?: string }) {
  const predefinido = !valor ? '' : PRONOMES_PREDEFINIDOS.includes(valor) ? valor : 'outro'
  const [escolha, setEscolha] = useState(predefinido)
  return (
    <>
      <Campo rotulo="Pronomes">
        <select name="pronomesEscolha" value={escolha} onChange={(e) => setEscolha(e.target.value)}>
          <option value="">Não informado</option>
          {PRONOMES_PREDEFINIDOS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
          <option value="outro">Outro</option>
        </select>
      </Campo>
      {escolha === 'outro' && (
        <Campo rotulo="Quais pronomes?">
          <input name="pronomesOutro" defaultValue={valor && !PRONOMES_PREDEFINIDOS.includes(valor) ? valor : ''} />
        </Campo>
      )}
    </>
  )
}
