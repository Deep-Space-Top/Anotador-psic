// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useState } from 'react'
import { adiarLembrete, diasDesde, precisaLembrar, registrarUso } from './lembreteBackup'
import { ir } from './rotas'

/** Aviso discreto na lista de pacientes quando o último backup ficou velho (ui/lembreteBackup.ts). */
export function LembreteBackup() {
  const [datas] = useState(() => registrarUso())
  const [agora] = useState(() => Date.now())
  const [adiado, setAdiado] = useState(false)
  if (adiado || !precisaLembrar(datas, agora)) return null
  const dias = datas.ultimo !== undefined ? diasDesde(datas.ultimo, agora) : null
  return (
    <p className="aviso-discreto" role="status">
      {dias === null ? 'Você ainda não fez backup neste aparelho.' : `Último backup há ${dias} ${dias === 1 ? 'dia' : 'dias'}.`} Os dados só ficam nos seus aparelhos: sem backup ou outro
      aparelho pareado, perder este ou esquecer a senha apaga tudo.{' '}
      <button type="button" className="botao-link" onClick={() => ir('/sincronizacao')}>
        Fazer backup
      </button>
      <span aria-hidden="true"> · </span>
      <button
        type="button"
        className="botao-link"
        onClick={() => {
          adiarLembrete()
          setAdiado(true)
        }}
      >
        Lembrar daqui a 30 dias
      </button>
    </p>
  )
}
