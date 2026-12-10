import { useRef, useState } from 'react'
import type { Documento } from '../../domain/relatorio'
import { useProfissional } from '../financeiro/dados'
import { SeusDados } from '../financeiro/SeusDados'
import { criarTransferencia } from '../../cofre/transferencia'
import { formatarDia, hojeLocal, type DiaISO } from '../../domain/datas'
import { TIPOS_DA_PACIENTE, type Paciente, type DocumentoEmitido, type Registro } from '../../domain/tipos'
import {
  DESCRICAO_FINALIDADE,
  PARTES_POR_FINALIDADE,
  ROTULO_FINALIDADE,
  ROTULO_PARTE,
  montarRelatorio,
  type Finalidade,
  type Parte,
} from '../../domain/relatorio'
import { Campo, Secao, Vazio, baixarArquivo } from '../comum'
import { useCofre, useRegistros } from '../contexto'
import { nomeExibido } from '../Pacientes'
import { DocumentoVisual, Impressao } from './Impressao'
import { imprimir, paginaHtml } from './imprimir'
import './exportar.css'

const FINALIDADES = Object.keys(ROTULO_FINALIDADE) as Finalidade[]
const PARTES = Object.keys(ROTULO_PARTE) as Parte[]

const PLACEHOLDER_DESTINATARIO: Record<Finalidade, string> = {
  psiquiatra: 'Dra. Ana Souza, psiquiatra',
  profissional: 'Nome e especialidade',
  psicologo: 'Nome e CRP do novo psicólogo',
  paciente: 'Nome de quem pediu (a paciente ou responsável)',
  outro: 'Para quem vai',
}

const slugDe = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

const ORDEM_DATA_DESC = (a: { data: DiaISO }, b: { data: DiaISO }) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0)

export function Encaminhar({ pacienteId, paciente }: { pacienteId: string; paciente: Paciente }) {
  const cofre = useCofre()
  const profissional = useProfissional()
  const medicacoes = useRegistros('medicacao', pacienteId)
  const alergias = useRegistros('alergia', pacienteId)
  const alertas = useRegistros('alerta', pacienteId)
  const sessoes = useRegistros('sessao', pacienteId)
  const menstruacoes = useRegistros('menstruacao', pacienteId)
  const diario = useRegistros('diario', pacienteId)
  const documentos = useRegistros('documento', pacienteId)

  const [finalidade, setFinalidade] = useState<Finalidade>('psiquiatra')
  const [partes, setPartes] = useState<Parte[]>(PARTES_POR_FINALIDADE.psiquiatra)
  const [destinatario, setDestinatario] = useState('')
  const [motivo, setMotivo] = useState('')
  const [analise, setAnalise] = useState('')
  const [desde, setDesde] = useState('')
  const [ate, setAte] = useState('')
  const [sigilo, setSigilo] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  // Depois da primeira correção na prévia, o documento fica congelado e as opções travam: refazer a prévia
  // (ou um render novo, como a sincronização chegando) apagaria o que foi escrito nela.
  const [congelado, setCongelado] = useState<Documento | null>(null)
  const [versaoPrevia, setVersaoPrevia] = useState(0)
  const [htmlImpressao, setHtmlImpressao] = useState('')
  const previaRef = useRef<HTMLDivElement>(null)
  // Imprimir, baixar e copiar o mesmo documento atualizam uma só cópia; mudar o conteúdo cria outra.
  const copiaRef = useRef<{ id: string; chave: string } | null>(null)

  const [senha, setSenha] = useState('')
  const [repetirSenha, setRepetirSenha] = useState('')
  const [erroSenha, setErroSenha] = useState<string | null>(null)

  const hoje = hojeLocal()
  const nome = nomeExibido(paciente)
  const slug = slugDe(nome)
  const liberado = finalidade === 'paciente' || sigilo

  const trocarFinalidade = (f: Finalidade) => {
    setFinalidade(f)
    setPartes(PARTES_POR_FINALIDADE[f])
  }

  const alternarParte = (p: Parte) => setPartes((atual) => (atual.includes(p) ? atual.filter((x) => x !== p) : [...atual, p]))

  const opcoes = {
    finalidade,
    partes,
    destinatario: destinatario.trim(),
    motivo: motivo.trim(),
    analise,
    desde: desde || undefined,
    ate: ate || undefined,
  }
  const doc = montarRelatorio(
    {
      paciente,
      profissional,
      medicacoes: medicacoes.map((i) => i.dados),
      alergias: alergias.map((i) => i.dados),
      alertas: alertas.map((i) => i.dados),
      sessoes: sessoes.map((i) => i.dados),
      menstruacoes: menstruacoes.map((i) => i.dados),
      diario: diario.map((i) => i.dados),
    },
    opcoes,
    hoje,
  )
  const chavePrevia = JSON.stringify([finalidade, partes, destinatario, motivo, analise, desde, ate])

  function recomecar() {
    if (!confirm('Recomeçar o texto? As correções feitas na prévia serão perdidas.')) return
    setCongelado(null)
    setVersaoPrevia((v) => v + 1)
  }

  async function registrarCopia(texto: string) {
    const registro: DocumentoEmitido = {
      tipo: 'documento',
      pacienteId,
      data: hojeLocal(),
      titulo: (congelado ?? doc).titulo,
      finalidade: ROTULO_FINALIDADE[finalidade] + (motivo.trim() ? ': ' + motivo.trim() : ''),
      destinatario: destinatario.trim(),
      texto,
      modelo: finalidade === 'paciente' ? 'relatorio' : 'encaminhamento',
    }
    const anterior = copiaRef.current?.chave === chavePrevia ? copiaRef.current.id : undefined
    copiaRef.current = { id: await cofre.salvar(registro, anterior), chave: chavePrevia }
    setAviso('Cópia guardada em Documentos emitidos.')
  }

  function imprimirPrevia() {
    const html = previaRef.current?.innerHTML ?? ''
    const texto = previaRef.current?.innerText ?? ''
    setHtmlImpressao(html)
    setTimeout(() => imprimir(`${doc.titulo} - ${nome}`), 0)
    void registrarCopia(texto)
  }

  async function baixarHtml() {
    const html = previaRef.current?.innerHTML ?? ''
    baixarArquivo(`${slug}-${hoje}.html`, paginaHtml(doc.titulo, html), 'text/html;charset=utf-8')
    await registrarCopia(previaRef.current?.innerText ?? '')
  }

  async function copiarTexto() {
    const texto = previaRef.current?.innerText ?? ''
    try {
      await navigator.clipboard.writeText(texto)
    } catch {
      setAviso('Não foi possível copiar. Selecione o texto da prévia e copie.')
      return
    }
    await registrarCopia(texto)
    setAviso('Copiado')
  }

  async function baixarTransferencia() {
    if (senha.length < 8) {
      setErroSenha('A senha precisa ter pelo menos 8 caracteres.')
      return
    }
    if (senha !== repetirSenha) {
      setErroSenha('As senhas são diferentes. Digite a mesma senha nos dois campos.')
      return
    }
    setErroSenha(null)
    // criarTransferencia deixa só os tipos que podem sair (VAI_NA_TRANSFERENCIA).
    const registros = TIPOS_DA_PACIENTE.flatMap((t) =>
      cofre
        .listar(t)
        .filter((i) => 'pacienteId' in i.dados && i.dados.pacienteId === pacienteId)
        .map((i) => i.dados as Registro),
    )
    const json = await criarTransferencia({ paciente, registros }, senha)
    baixarArquivo(`transferencia-${slug}.anotador`, json, 'application/json')
    const registro: DocumentoEmitido = {
      tipo: 'documento',
      pacienteId,
      data: hojeLocal(),
      titulo: 'Transferência do prontuário (arquivo cifrado)',
      finalidade: ROTULO_FINALIDADE.psicologo,
      destinatario: destinatario.trim(),
      texto: `Arquivo cifrado com ${registros.length} registros.`,
      modelo: 'outro',
    }
    await cofre.salvar(registro)
    setSenha('')
    setRepetirSenha('')
    setAviso('Arquivo gerado.')
  }

  const documentosOrdenados = [...documentos].sort((a, b) => ORDEM_DATA_DESC(a.dados, b.dados))

  return (
    <section className="encaminhar">
      <header className="encaminhar-topo">
        <h2>Encaminhar ou exportar</h2>
      </header>

      {congelado && (
        <div className="encaminhar-aviso encaminhar-travado" role="status">
          <p>Você corrigiu o texto da prévia, então as opções ficam travadas para não apagar as correções.</p>
          <button type="button" className="botao-secundario" onClick={recomecar}>
            Recomeçar o texto
          </button>
        </div>
      )}
      <fieldset className="campos-encaminhar" disabled={congelado !== null}>
        <Secao titulo="Para quem">
          <div className="opcoes-finalidade" role="radiogroup" aria-label="Para quem">
            {FINALIDADES.map((f) => (
              <label key={f} className={finalidade === f ? 'opcao-finalidade selecionada' : 'opcao-finalidade'}>
                <input type="radio" name="finalidade" value={f} checked={finalidade === f} onChange={() => trocarFinalidade(f)} />
                <span className="opcao-finalidade-titulo">{ROTULO_FINALIDADE[f]}</span>
                <span className="txt-fraco">{DESCRICAO_FINALIDADE[f]}</span>
              </label>
            ))}
          </div>
        </Secao>

        <Secao titulo="Dados do documento">
          <div className="form-documento">
            <Campo rotulo="Destinatário">
              <input value={destinatario} placeholder={PLACEHOLDER_DESTINATARIO[finalidade]} onChange={(e) => setDestinatario(e.target.value)} />
            </Campo>
            <Campo rotulo={finalidade === 'paciente' ? 'Finalidade (opcional)' : 'Motivo do encaminhamento'}>
              <textarea rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
            </Campo>
            <Campo
              rotulo="Análise e síntese do caso"
              dica="Escreva com suas palavras o que o destinatário precisa saber, só o necessário para a finalidade (Código de Ética, arts. 6º e 12)."
            >
              <textarea rows={6} value={analise} onChange={(e) => setAnalise(e.target.value)} />
            </Campo>
            <div className="linha">
              <Campo rotulo="Sessões de" dica="Em branco: todo o acompanhamento">
                <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
              </Campo>
              <Campo rotulo="até">
                <input type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
              </Campo>
            </div>
          </div>
        </Secao>

        <Secao titulo="O que incluir">
          {PARTES.map((p) => (
            <label key={p} className="opcao">
              <input type="checkbox" checked={partes.includes(p)} onChange={() => alternarParte(p)} />
              {ROTULO_PARTE[p]}
            </label>
          ))}
          <p className="nota txt-fraco">Registro restrito e pagamentos nunca entram.</p>
          {partes.includes('evolucao') && finalidade !== 'psicologo' && finalidade !== 'paciente' && (
            <p className="encaminhar-aviso">A evolução completa raramente é necessária fora da troca de psicólogo. Prefira a síntese.</p>
          )}
        </Secao>
      </fieldset>

      {(!profissional?.nome || !profissional?.crp) && (
        <Secao titulo="Seus dados">
          <p className="encaminhar-aviso">Nome e CRP vão na identificação e na assinatura.</p>
          <SeusDados />
        </Secao>
      )}

      {finalidade !== 'paciente' && (
        <Secao titulo="Sigilo">
          <label className="opcao">
            <input type="checkbox" checked={sigilo} onChange={(e) => setSigilo(e.target.checked)} required />
            A paciente autorizou este compartilhamento, e o documento traz só o necessário para a finalidade.
          </label>
          <p className="nota txt-fraco">LGPD, art. 11, e Código de Ética, arts. 6º, 9º e 12. Sem autorização, compartilhar só cabe nas exceções do art. 10.</p>
        </Secao>
      )}

      <Secao titulo="Prévia">
        <p className="nota txt-fraco">Você pode corrigir o texto direto na prévia. Depois da primeira correção, as opções acima ficam travadas.</p>
        <div ref={previaRef} key={`${chavePrevia}:${versaoPrevia}`} onInput={() => setCongelado((c) => c ?? doc)}>
          <DocumentoVisual doc={congelado ?? doc} editavel nivel={3} />
        </div>
        <div className="acoes encaminhar-acoes">
          <button type="button" className="botao" disabled={!liberado} onClick={imprimirPrevia}>
            Imprimir ou salvar PDF
          </button>
          <button type="button" className="botao-secundario" disabled={!liberado} onClick={() => void baixarHtml()}>
            Baixar arquivo (.html)
          </button>
          <button type="button" className="botao-secundario" disabled={!liberado} onClick={() => void copiarTexto()}>
            Copiar texto
          </button>
        </div>
        {aviso && (
          <p className="ok-texto" role="status">
            {aviso}
          </p>
        )}
        {htmlImpressao && (
          <Impressao>
            <div dangerouslySetInnerHTML={{ __html: htmlImpressao }} />
          </Impressao>
        )}
      </Secao>

      {finalidade === 'psicologo' && (
        <Secao titulo="Arquivo para outro psicólogo que usa o Anotador">
          <p>
            O arquivo leva ficha, medicações, alergias, observações, sessões, ciclo, registros diários e documentos, cifrado com uma senha. Não leva registro restrito
            nem pagamentos. Mande a senha por outro canal (por exemplo, por telefone).
          </p>
          <div className="linha">
            <Campo rotulo="Senha" dica="Pelo menos 8 caracteres">
              <input type="password" value={senha} autoComplete="new-password" minLength={8} onChange={(e) => setSenha(e.target.value)} />
            </Campo>
            <Campo rotulo="Repita a senha">
              <input type="password" value={repetirSenha} autoComplete="new-password" onChange={(e) => setRepetirSenha(e.target.value)} />
            </Campo>
          </div>
          {erroSenha && <p className="erro">{erroSenha}</p>}
          <div className="acoes encaminhar-acoes">
            <button type="button" className="botao" disabled={!sigilo} onClick={() => void baixarTransferencia()}>
              Baixar arquivo de transferência
            </button>
          </div>
          <p className="nota txt-fraco">Depois da transferência, o seu prontuário continua guardado por 5 anos (Res. CFP 01/2009).</p>
        </Secao>
      )}

      <Secao titulo="Documentos emitidos">
        {documentosOrdenados.length === 0 && <Vazio>Nenhum documento emitido ainda.</Vazio>}
        {documentosOrdenados.map((i) => {
          const d = i.dados
          return (
            <details key={i.id} className="cartao">
              <summary>{[formatarDia(d.data), d.titulo, d.destinatario].filter(Boolean).join(' · ')}</summary>
              <p className="texto-livre">{d.texto}</p>
              <div className="acoes">
                <button
                  type="button"
                  className="botao-link"
                  onClick={async () => {
                    if (!confirm('A Res. CFP 01/2009 pede guardar cópia dos documentos emitidos. Excluir mesmo assim?')) return
                    await cofre.excluir(i.id)
                  }}
                >
                  Excluir
                </button>
              </div>
            </details>
          )
        })}
      </Secao>
    </section>
  )
}
