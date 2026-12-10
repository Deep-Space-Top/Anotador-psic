import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { SenhaIncorreta } from '../cofre/cripto'
import { hojeLocal } from '../domain/datas'
import { configurarRelay } from '../sync/sincronizar'
import { criarLinkPareamento } from '../sync/pareamento'
import { baixarArquivo, Campo, Secao } from './comum'
import { useCofre } from './contexto'
import { useSync } from './sincronizacaoAuto'

const META_ENDERECO_APP = 'endereco-app'
const SEGUNDOS_QR = 120

/** Endereço que o outro aparelho deve abrir: o próprio site, ou o configurado quando estamos no programa de desktop. */
function enderecoAtualPublico(): string | null {
  const { protocol, hostname, origin, pathname } = window.location
  if (protocol !== 'https:' && protocol !== 'http:') return null
  if (hostname === 'tauri.localhost') return null
  return origin + pathname
}

export function Sincronizacao() {
  const cofre = useCofre()
  const sync = useSync()
  const [relay, setRelay] = useState('')
  const [enderecoApp, setEnderecoApp] = useState('')
  const [pendentes, setPendentes] = useState(0)
  const [persistente, setPersistente] = useState<boolean | null>(null)
  const [qr, setQr] = useState<{ imagem: string; link: string } | null>(null)
  const [restante, setRestante] = useState(0)
  const [mensagem, setMensagem] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    setRelay(sync.relay ?? '')
  }, [sync.relay])

  useEffect(() => {
    void cofre.arm.lerMeta<string>(META_ENDERECO_APP).then((v) => setEnderecoApp(v ?? enderecoAtualPublico() ?? ''))
    void cofre.pendentes().then((p) => setPendentes(p.length))
    void navigator.storage?.persisted?.().then(setPersistente)
  }, [cofre, sync.ultima])

  useEffect(() => {
    if (!qr) return
    setRestante(SEGUNDOS_QR)
    const t = setInterval(() => {
      setRestante((r) => {
        if (r <= 1) {
          setQr(null)
          return 0
        }
        return r - 1
      })
    }, 1000)
    return () => clearInterval(t)
  }, [qr])

  const avisar = (texto: string) => {
    setErro(null)
    setMensagem(texto)
  }
  const falhar = (e: unknown) => {
    setMensagem(null)
    setErro(e instanceof SenhaIncorreta ? 'Senha incorreta.' : e instanceof Error ? e.message : String(e))
  }

  return (
    <div>
      <h2>Sincronização e backup</h2>
      {mensagem && <p className="ok-texto">{mensagem}</p>}
      {erro && <p className="erro">{erro}</p>}

      <Secao titulo="Relay">
        <p className="txt-fraco nota">O relay é o servidor que passa os dados cifrados de um aparelho para o outro. Ele não tem a chave e não consegue ler nada.</p>
        <form
          className="linha-form"
          onSubmit={async (e) => {
            e.preventDefault()
            try {
              if (relay && !/^https?:\/\//.test(relay)) throw new Error('O endereço precisa começar com https://')
              await configurarRelay(cofre, relay || null)
              await sync.recarregar()
              await sync.sincronizarAgora()
              avisar(relay ? 'Relay salvo.' : 'Sincronização desligada.')
            } catch (err) {
              falhar(err)
            }
          }}
        >
          <Campo rotulo="Endereço do relay">
            <input type="url" value={relay} onChange={(e) => setRelay(e.target.value)} placeholder="https://relay.seudominio.com.br" />
          </Campo>
          <button className="botao-secundario">Salvar</button>
          <button type="button" className="botao" disabled={!sync.relay || sync.rodando} onClick={() => void sync.sincronizarAgora()}>
            {sync.rodando ? 'Sincronizando…' : 'Sincronizar agora'}
          </button>
        </form>
        <p className="txt-fraco">
          {sync.ultima ? `Última sincronização: ${new Date(sync.ultima).toLocaleString('pt-BR')}` : 'Ainda não sincronizou.'} · {pendentes} alteração(ões) aguardando envio
          {sync.erro && <span className="alerta-texto"> · Erro: {sync.erro}</span>}
        </p>
      </Secao>

      <Secao titulo="Parear outro aparelho">
        <p className="txt-fraco nota">
          O QR code leva a chave do cofre. Quem fotografar o QR consegue abrir os dados, por isso ele só aparece depois da senha e some em 2 minutos.
        </p>
        {!qr ? (
          <form
            className="linha-form"
            onSubmit={async (e) => {
              e.preventDefault()
              const d = new FormData(e.currentTarget)
              try {
                const base = String(d.get('endereco') ?? '').trim()
                if (!/^https?:\/\//.test(base)) throw new Error('Informe o endereço público do app (o site onde o app está publicado).')
                await cofre.arm.gravarMeta(META_ENDERECO_APP, base)
                const chave = await cofre.chaveParaPareamento(String(d.get('senha') ?? ''))
                const link = criarLinkPareamento(base, chave, sync.relay ?? null)
                const imagem = await QRCode.toDataURL(link, { errorCorrectionLevel: 'M', margin: 2, width: 320 })
                setQr({ imagem, link })
                setErro(null)
              } catch (err) {
                falhar(err)
              }
            }}
          >
            <Campo rotulo="Endereço público do app" dica="O endereço https onde o app está publicado, que o celular vai abrir.">
              <input name="endereco" type="url" value={enderecoApp} onChange={(e) => setEnderecoApp(e.target.value)} required />
            </Campo>
            <Campo rotulo="Sua senha">
              <input name="senha" type="password" autoComplete="current-password" required />
            </Campo>
            <button className="botao">Mostrar QR code</button>
          </form>
        ) : (
          <div className="qr">
            <img src={qr.imagem} alt="QR code de pareamento" width={320} height={320} />
            <p>Leia com a câmera do outro aparelho. Some em {restante} s.</p>
            {!sync.relay && <p className="alerta-texto">Sem relay configurado, o outro aparelho recebe a chave mas não os dados. Configure o relay ou use o backup.</p>}
            <details>
              <summary>Copiar link em vez de usar a câmera</summary>
              <textarea readOnly rows={3} value={qr.link} onFocus={(e) => e.currentTarget.select()} />
            </details>
            <button type="button" className="botao-secundario" onClick={() => setQr(null)}>
              Esconder agora
            </button>
          </div>
        )}
      </Secao>

      <Secao titulo="Backup em arquivo">
        <p className="txt-fraco nota">
          O arquivo sai cifrado. Para restaurar num aparelho novo, use a senha deste aparelho. Também serve para levar os dados a outro aparelho pareado sem relay.
        </p>
        <div className="linha-form">
          <button
            type="button"
            className="botao"
            onClick={async () => {
              try {
                baixarArquivo(`anotador-backup-${hojeLocal()}.json`, await cofre.exportarBackup())
                avisar('Backup gerado.')
              } catch (err) {
                falhar(err)
              }
            }}
          >
            Baixar backup
          </button>
          <label className="botao-secundario rotulo-arquivo">
            Importar backup deste cofre
            <input
              type="file"
              accept=".json,application/json"
              hidden
              onChange={async (e) => {
                const arquivo = e.target.files?.[0]
                e.target.value = ''
                if (!arquivo) return
                try {
                  const n = await cofre.importarBackup(await arquivo.text())
                  avisar(`${n} registro(s) atualizados a partir do backup.`)
                } catch (err) {
                  falhar(err)
                }
              }}
            />
          </label>
        </div>
        {persistente === false && (
          <p className="alerta-texto">O navegador ainda não garantiu armazenamento persistente para este app. Instale o app na tela inicial e mantenha backups.</p>
        )}
      </Secao>

      <Secao titulo="Trocar senha deste aparelho">
        <form
          className="linha-form"
          onSubmit={async (e) => {
            e.preventDefault()
            const form = e.currentTarget
            const d = new FormData(form)
            try {
              const nova = String(d.get('nova') ?? '')
              if (nova.length < 6) throw new Error('A nova senha precisa de pelo menos 6 caracteres.')
              if (nova !== d.get('confirmacao')) throw new Error('As senhas novas não conferem.')
              await cofre.trocarSenha(String(d.get('atual') ?? ''), nova)
              form.reset()
              avisar('Senha trocada.')
            } catch (err) {
              falhar(err)
            }
          }}
        >
          <Campo rotulo="Senha atual">
            <input name="atual" type="password" autoComplete="current-password" required />
          </Campo>
          <Campo rotulo="Nova senha">
            <input name="nova" type="password" autoComplete="new-password" required />
          </Campo>
          <Campo rotulo="Repita a nova">
            <input name="confirmacao" type="password" autoComplete="new-password" required />
          </Campo>
          <button className="botao-secundario">Trocar</button>
        </form>
      </Secao>
    </div>
  )
}
