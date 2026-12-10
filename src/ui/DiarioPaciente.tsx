import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import type { Item } from '../cofre/cofre'
import { enderecoDoDiario } from '../convite/link'
import { MODULOS, ROTULO_SANGRAMENTO, SINTOMAS_CICLO, type Modulo } from '../convite/tipos'
import { diferencaDias, formatarDia, hojeLocal } from '../domain/datas'
import { preenchidoDepois } from '../domain/diarioPaciente'
import type { Convite, Paciente, RegistroDiario } from '../domain/tipos'
import { conviteAtivo, criarConvite, encerrarConvite, linkDoConvite, receberDiarios } from '../sync/caixas'
import { enderecoPublicoPadrao } from '../sync/descoberta'
import { Secao } from './comum'
import { useCofre, useRegistros, useVersaoCofre } from './contexto'
import { ir } from './rotas'
import { useSync } from './sincronizacaoAuto'

const META_ENDERECO_APP = 'endereco-app'
const META_NOME_PROFISSIONAL = 'diario-nome-profissional'

const dataHora = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const NIVEL_CURTO = ['0', '1', '2', '3']

/** Seção "Diário da paciente" na aba Ciclo e humor: convite, estado e os últimos dias registrados por ela. */
export function DiarioPaciente({ pacienteId, paciente }: { pacienteId: string; paciente: Paciente }) {
  const cofre = useCofre()
  useVersaoCofre()
  const sync = useSync()
  const convite = conviteAtivo(cofre, pacienteId)
  const anterior = useRegistros('convite', pacienteId).sort((a, b) => (a.dados.criadoEm < b.dados.criadoEm ? 1 : -1))[0]
  const dias = useRegistros('diario', pacienteId)
    .filter((d) => d.dados.origem)
    .sort((a, b) => (a.dados.data < b.dados.data ? 1 : -1))
  const [formAberto, setFormAberto] = useState(false)

  return (
    <Secao titulo="Diário da paciente">
      {convite ? (
        <ConviteAtivo item={convite} dias={dias.map((d) => d.dados)} />
      ) : formAberto ? (
        <NovoConvite pacienteId={pacienteId} paciente={paciente} relay={sync.relay} aoCancelar={() => setFormAberto(false)} />
      ) : (
        <div className="diario-convidar">
          <p>A paciente registra humor, sono e menstruação no próprio celular, todo dia, e os registros chegam aqui cifrados. Ela não vê nada do prontuário.</p>
          {anterior?.dados.status === 'encerrado' && (
            <p className="txt-fraco nota">Último convite encerrado em {formatarDia((anterior.dados.encerradoEm ?? anterior.dados.criadoEm).slice(0, 10))}. Os dias recebidos continuam abaixo e nos gráficos.</p>
          )}
          <div className="acoes acoes-inicio">
            <button type="button" className="botao" onClick={() => setFormAberto(true)}>
              Convidar para o diário
            </button>
          </div>
        </div>
      )}
      {dias.length > 0 && <UltimosDias dias={dias.map((d) => d.dados)} />}
    </Secao>
  )
}

function NovoConvite({ pacienteId, paciente, relay, aoCancelar }: { pacienteId: string; paciente: Paciente; relay?: string; aoCancelar: () => void }) {
  const cofre = useCofre()
  const medicacoes = useRegistros('medicacao', pacienteId)
  const [modulos, setModulos] = useState<Modulo[]>(() => [
    'sono',
    ...(paciente.acompanharCiclo ? (['menstruacao', 'sintomas'] as const) : []),
    ...(medicacoes.length ? (['medicacao'] as const) : []),
  ])
  const [nome, setNome] = useState('')
  const [autorizacao, setAutorizacao] = useState<Convite['autorizacao'] | null>(null)
  const [explicou, setExplicou] = useState(false)
  const [endereco, setEndereco] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    void cofre.arm.lerMeta<string>(META_NOME_PROFISSIONAL).then((v) => v && setNome(v))
    void cofre.arm.lerMeta<string>(META_ENDERECO_APP).then((v) => setEndereco(v ?? enderecoPublicoPadrao(relay)))
  }, [cofre, relay])

  if (!relay) {
    return (
      <div>
        <p>O diário usa o mesmo servidor da sincronização. Ligue a sincronização para convidar a paciente.</p>
        <div className="acoes acoes-inicio">
          <button type="button" className="botao-secundario" onClick={aoCancelar}>
            Cancelar
          </button>
          <button type="button" className="botao" onClick={() => ir('/sincronizacao')}>
            Abrir sincronização
          </button>
        </div>
      </div>
    )
  }

  return (
    <form
      className="form-convite"
      onSubmit={async (e) => {
        e.preventDefault()
        setErro(null)
        if (!/^https?:\/\//.test(endereco)) return setErro('Não sei o endereço público do app. Abra a Sincronização e confira o endereço do app.')
        setOcupado(true)
        try {
          await cofre.arm.gravarMeta(META_NOME_PROFISSIONAL, nome.trim())
          await criarConvite(cofre, pacienteId, { modulos, nomeProfissional: nome, autorizacao: autorizacao!, relay, enderecoDiario: enderecoDoDiario(endereco) })
        } catch (x) {
          setErro(`Não deu para criar o convite no servidor: ${x instanceof Error ? x.message : String(x)}`)
        } finally {
          setOcupado(false)
        }
      }}
    >
      <fieldset className="grupo-opcoes">
        <legend>O que a paciente vai registrar</legend>
        <label className="opcao">
          <input type="checkbox" checked disabled /> Humor (sempre)
        </label>
        {MODULOS.map((m) => (
          <label key={m.id} className="opcao">
            <input type="checkbox" checked={modulos.includes(m.id)} onChange={(e) => setModulos((x) => (e.target.checked ? [...x, m.id] : x.filter((y) => y !== m.id)))} />{' '}
            {m.rotulo}
          </label>
        ))}
      </fieldset>
      <label className="campo">
        <span className="campo-rotulo">Seu nome, como a paciente vai ver (opcional)</span>
        <input value={nome} maxLength={60} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Ana Souza" />
      </label>
      <fieldset className="grupo-opcoes">
        <legend>Idade</legend>
        <label className="opcao">
          <input type="radio" name="autorizacao" checked={autorizacao === 'maior'} onChange={() => setAutorizacao('maior')} required /> A paciente é maior de idade
        </label>
        <label className="opcao">
          <input type="radio" name="autorizacao" checked={autorizacao === 'responsavel'} onChange={() => setAutorizacao('responsavel')} /> É menor de idade, e o responsável
          autorizou
        </label>
      </fieldset>
      <label className="opcao">
        <input type="checkbox" checked={explicou} onChange={(e) => setExplicou(e.target.checked)} required /> Expliquei para que serve o diário. Ela vai ler e aceitar o termo no
        celular.
      </label>
      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      <div className="acoes acoes-inicio">
        <button type="button" className="botao-secundario" onClick={aoCancelar}>
          Cancelar
        </button>
        <button className="botao" disabled={ocupado || !autorizacao || !explicou}>
          {ocupado ? 'Gerando…' : 'Gerar convite'}
        </button>
      </div>
    </form>
  )
}

function ConviteAtivo({ item, dias }: { item: Item<Convite>; dias: RegistroDiario[] }) {
  const cofre = useCofre()
  const c = item.dados
  const [qr, setQr] = useState<string | null>(null)
  const [mostrar, setMostrar] = useState(!c.consentimento)
  const [copiado, setCopiado] = useState(false)
  const [buscando, setBuscando] = useState(false)
  const [mensagem, setMensagem] = useState<string | null>(null)
  const link = linkDoConvite(c)
  const hoje = hojeLocal()
  const ultimo = dias[0]
  const ultimos30 = dias.filter((d) => diferencaDias(hoje, d.data) < 30).length

  useEffect(() => {
    if (!mostrar) return
    let vivo = true
    void QRCode.toDataURL(link, { errorCorrectionLevel: 'L', margin: 2, width: 280 }).then((img) => vivo && setQr(img))
    return () => {
      vivo = false
    }
  }, [mostrar, link])

  const mensagemWhats = `Seu convite para o diário de humor e ciclo${c.nomeProfissional ? ` (${c.nomeProfissional})` : ''}. Abra no celular: ${link}`

  return (
    <div className="convite-ativo">
      <ul className="lista-simples estado-convite">
        <li>Convite ativo desde {formatarDia(c.criadoEm.slice(0, 10))}.</li>
        <li>{c.consentimento ? `Termo aceito pela paciente em ${dataHora(c.consentimento.aceitoEm)} (versão ${c.consentimento.versao}).` : 'A paciente ainda não abriu o convite.'}</li>
        {c.saidaEm && <li className="alerta-texto">A paciente saiu do diário em {dataHora(c.saidaEm)}. Nada mais chega por este convite.</li>}
        {ultimo ? (
          <li>
            Último dia registrado: {formatarDia(ultimo.data)}, preenchido em {dataHora(ultimo.origem!.preenchidoEm)}. {ultimos30} {ultimos30 === 1 ? 'dia' : 'dias'} nos
            últimos 30.
          </li>
        ) : (
          c.consentimento && <li>Nenhum dia registrado ainda.</li>
        )}
      </ul>

      {mostrar && (
        <div className="convite-link">
          <p className="nota">Mostre o QR para a paciente ler com a câmera do celular, ou mande o link. O link deixa escrever no diário dela: mande só para ela.</p>
          {qr && <img src={qr} width={280} height={280} alt="QR code do convite para o diário" className="qr-convite" />}
          <div className="acoes acoes-inicio">
            <button
              type="button"
              className="botao-secundario"
              onClick={async () => {
                await navigator.clipboard?.writeText(link).catch(() => undefined)
                setCopiado(true)
                setTimeout(() => setCopiado(false), 2500)
              }}
            >
              {copiado ? 'Link copiado' : 'Copiar link'}
            </button>
            <a className="botao-secundario" href={`https://wa.me/?text=${encodeURIComponent(mensagemWhats)}`} target="_blank" rel="noopener noreferrer">
              Enviar pelo WhatsApp
            </a>
          </div>
        </div>
      )}

      <div className="acoes acoes-inicio">
        <button type="button" className="botao-secundario" onClick={() => setMostrar((m) => !m)}>
          {mostrar ? 'Esconder QR e link' : 'Mostrar QR e link'}
        </button>
        <button
          type="button"
          className="botao-secundario"
          disabled={buscando}
          onClick={async () => {
            setBuscando(true)
            setMensagem(null)
            try {
              const r = await receberDiarios(cofre)
              setMensagem(r.recebidos ? `${r.recebidos} ${r.recebidos === 1 ? 'dia novo ou alterado' : 'dias novos ou alterados'}.` : 'Nada novo.')
            } catch (x) {
              setMensagem(`Não deu para buscar agora: ${x instanceof Error ? x.message : String(x)}`)
            } finally {
              setBuscando(false)
            }
          }}
        >
          {buscando ? 'Buscando…' : 'Buscar registros agora'}
        </button>
        <button
          type="button"
          className="botao-link texto-perigo espaco-perigo"
          onClick={async () => {
            if (!confirm('Encerrar o convite? O app da paciente para de enviar. Os dias já recebidos continuam no prontuário.')) return
            try {
              await encerrarConvite(cofre, item)
            } catch (x) {
              setMensagem(`Não deu para encerrar no servidor: ${x instanceof Error ? x.message : String(x)}`)
            }
          }}
        >
          Encerrar convite
        </button>
      </div>
      {mensagem && (
        <p className="nota" role="status">
          {mensagem}
        </p>
      )}
    </div>
  )
}

function UltimosDias({ dias }: { dias: RegistroDiario[] }) {
  const hoje = hojeLocal()
  const recentes = dias.filter((d) => diferencaDias(hoje, d.data) < 14)
  const lista = recentes.length ? recentes : dias.slice(0, 7)
  const nv = (v?: number) => (v === undefined ? '—' : NIVEL_CURTO[v])
  return (
    <details className="historico" open>
      <summary>{recentes.length ? `Últimos 14 dias (${recentes.length} registrados)` : 'Últimos dias registrados'}</summary>
      <p className="txt-fraco nota">Humor de 0 (nada) a 3 (forte). Os dias também entram nos gráficos e nos sinais acima, como registro da própria paciente.</p>
      <div className="tabela-rolagem" tabIndex={0} role="region" aria-label="Últimos dias do diário da paciente">
        <table className="tabela">
          <thead>
            <tr>
              <th>Dia</th>
              <th>Trist.</th>
              <th>Euforia</th>
              <th>Irrit.</th>
              <th>Ansied.</th>
              <th>Sono</th>
              <th>Sangram.</th>
              <th>Sintomas</th>
              <th>Nota</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((d) => {
              const sintomas = SINTOMAS_CICLO.filter((s) => (d.sintomas?.[s.id] ?? 0) >= 2).map((s) => s.curto)
              return (
                <tr key={d.data}>
                  <td>
                    {formatarDia(d.data).slice(0, 5)}
                    {preenchidoDepois(d) && (
                      <span className="txt-fraco" title={`Preenchido em ${dataHora(d.origem!.preenchidoEm)}`}>
                        {' '}
                        (depois)
                      </span>
                    )}
                  </td>
                  <td>{nv(d.deprimido)}</td>
                  <td>{nv(d.elevado)}</td>
                  <td>{nv(d.irritavel)}</td>
                  <td>{nv(d.ansioso)}</td>
                  <td>{d.horasSono === undefined ? '—' : `${String(d.horasSono).replace('.', ',')} h`}</td>
                  <td>{d.sangramento && d.sangramento !== 'nenhum' ? ROTULO_SANGRAMENTO[d.sangramento] : '—'}</td>
                  <td className="celula-texto">{sintomas.length ? sintomas.join(', ') : '—'}</td>
                  <td className="celula-texto">{d.nota ?? '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="txt-fraco nota">Sintomas: só os marcados como moderado ou forte. "(depois)": preenchido mais de um dia depois.</p>
    </details>
  )
}
