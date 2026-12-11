// SPDX-FileCopyrightText: 2026 Space-Red-06 e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { Secao } from './comum'
import { ir } from './rotas'

export const URL_CODIGO = 'https://github.com/Space-Red-06/Prontuario-Livre'
export const URL_LICENCA = 'https://www.gnu.org/licenses/agpl-3.0.html'

/**
 * Sobre o app: autoria, licença e onde está o código-fonte. A AGPLv3 (seção 13) pede que quem usa o
 * programa pela rede tenha como obter o código correspondente; o link fica aqui e no rodapé.
 */
export function Sobre() {
  return (
    <div className="pagina-sobre">
      <p className="linha-voltar">
        <button type="button" className="botao-link" onClick={() => ir('/')}>
          ← Pacientes
        </button>
      </p>
      <h1>Sobre o Prontuário Livre</h1>
      <p>Prontuário de psicologia que funciona no próprio aparelho, com os dados cifrados, e que acompanha humor, sono e ciclo menstrual junto das sessões.</p>
      <p>Versão {__VERSAO_APP__}.</p>

      <Secao titulo="Seus dados">
        <ul>
          <li>Os dados ficam cifrados nos seus aparelhos. Não existe cópia na nuvem: o servidor de sincronização, quando usado, só guarda blocos que não consegue ler.</li>
          <li>Não há recuperação de senha. Anote a senha num lugar seguro.</li>
          <li>Se o navegador apagar os dados do site, o aparelho sumir ou a senha for esquecida, só um backup ou outro aparelho pareado traz tudo de volta.</li>
          <li>O QR de pareamento e o link dele dão acesso ao cofre inteiro. O link do diário deixa escrever no diário da paciente até você encerrar o convite.</li>
          <li>PDFs, documentos, recibos e planilhas exportados saem sem cifra.</li>
        </ul>
      </Secao>

      <Secao titulo="Licença">
        <p>Copyright © 2026 Space-Red-06 e colaboradores.</p>
        <p>
          O Prontuário Livre é software livre: você pode usar, estudar, modificar e redistribuir o programa nos termos da{' '}
          <a href={URL_LICENCA} target="_blank" rel="noopener noreferrer">
            GNU Affero General Public License, versão 3
          </a>{' '}
          ou, a seu critério, qualquer versão posterior. Quem oferece uma versão modificada pela internet precisa disponibilizar o código dessa versão a quem a usa.
        </p>
        <p>
          O programa é distribuído na esperança de ser útil, mas <strong>sem nenhuma garantia</strong>, nem mesmo a garantia implícita de comercialização ou de adequação a uma finalidade específica. Veja a licença para os detalhes.
        </p>
      </Secao>

      <Secao titulo="Código-fonte">
        <p>
          O código completo desta versão está em{' '}
          <a href={URL_CODIGO} target="_blank" rel="noopener noreferrer">
            github.com/Space-Red-06/Prontuario-Livre
          </a>
          .
        </p>
      </Secao>

      <Secao titulo="Uso clínico">
        <p>
          Os gráficos, as escalas e os alertas de medicação são apoio para a profissional: não fazem diagnóstico e não indicam dose nem conduta. As decisões clínicas são de quem atende e de quem prescreve.
        </p>
      </Secao>
    </div>
  )
}
