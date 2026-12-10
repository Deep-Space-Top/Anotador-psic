import { useState, type FormEvent } from 'react'
import type { Armazenamento } from '../cofre/armazenamento'
import { Cofre } from '../cofre/cofre'
import { SenhaIncorreta } from '../cofre/cripto'
import { configurarRelay, sincronizar } from '../sync/sincronizar'
import { lerLinkPareamento } from '../sync/pareamento'
import { Campo } from './comum'
import { ir, useRota } from './rotas'

interface Props {
  arm: Armazenamento
  existe: boolean
  aoAbrir: (c: Cofre) => void
  aoApagar: () => void
}

const SENHA_MINIMA = 6

function mensagemDeErro(e: unknown): string {
  if (e instanceof SenhaIncorreta) return 'Senha incorreta.'
  return e instanceof Error ? e.message : String(e)
}

export function Entrada({ arm, existe, aoAbrir, aoApagar }: Props) {
  const rota = useRota()
  const pareamento = rota.partes[0] === 'parear' ? lerLinkPareamento(window.location.hash) : null
  const [modo, setModo] = useState<'inicio' | 'criar' | 'parear' | 'restaurar'>(pareamento ? 'parear' : 'inicio')

  if (existe) return <Desbloqueio arm={arm} aoAbrir={aoAbrir} aoApagar={aoApagar} />

  return (
    <div className="entrada">
      <h1>Anotador</h1>
      <p className="entrada-sub">Prontuário de psicologia com acompanhamento de ciclo menstrual, humor e sono. Tudo fica cifrado neste aparelho.</p>
      {modo === 'inicio' && (
        <div className="opcoes-entrada">
          <button type="button" className="botao" onClick={() => setModo('criar')}>
            Criar cofre novo
          </button>
          <button type="button" className="botao-secundario" onClick={() => setModo('parear')}>
            Parear com outro aparelho
          </button>
          <button type="button" className="botao-secundario" onClick={() => setModo('restaurar')}>
            Restaurar backup
          </button>
        </div>
      )}
      {modo === 'criar' && <CriarCofre arm={arm} aoAbrir={aoAbrir} voltar={() => setModo('inicio')} />}
      {modo === 'parear' && <ParearAparelho arm={arm} aoAbrir={aoAbrir} linkInicial={pareamento ? window.location.href : ''} voltar={() => setModo('inicio')} />}
      {modo === 'restaurar' && <RestaurarBackup arm={arm} aoAbrir={aoAbrir} voltar={() => setModo('inicio')} />}
    </div>
  )
}

function SenhaNova({ rotulo = 'Senha deste aparelho' }: { rotulo?: string }) {
  return (
    <>
      <Campo rotulo={rotulo} dica={`Mínimo de ${SENHA_MINIMA} caracteres. Não há como recuperar uma senha esquecida: mantenha um backup ou outro aparelho pareado.`}>
        <input name="senha" type="password" autoComplete="new-password" minLength={SENHA_MINIMA} required />
      </Campo>
      <Campo rotulo="Repita a senha">
        <input name="confirmacao" type="password" autoComplete="new-password" minLength={SENHA_MINIMA} required />
      </Campo>
    </>
  )
}

function lerSenhaNova(form: HTMLFormElement): string {
  const dados = new FormData(form)
  const senha = String(dados.get('senha') ?? '')
  if (senha.length < SENHA_MINIMA) throw new Error(`A senha precisa de pelo menos ${SENHA_MINIMA} caracteres.`)
  if (senha !== dados.get('confirmacao')) throw new Error('As senhas não conferem.')
  return senha
}

function useEnvio() {
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const enviar = (acao: (form: HTMLFormElement) => Promise<void>) => async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setErro(null)
    setOcupado(true)
    try {
      await acao(e.currentTarget)
    } catch (err) {
      setErro(mensagemDeErro(err))
    } finally {
      setOcupado(false)
    }
  }
  return { erro, ocupado, enviar }
}

function CriarCofre({ arm, aoAbrir, voltar }: { arm: Armazenamento; aoAbrir: (c: Cofre) => void; voltar: () => void }) {
  const { erro, ocupado, enviar } = useEnvio()
  return (
    <form
      className="cartao"
      onSubmit={enviar(async (form) => {
        aoAbrir(await Cofre.criar(arm, lerSenhaNova(form)))
        ir('/')
      })}
    >
      <h2>Criar cofre</h2>
      <p>Crie o cofre no aparelho que você mais usa (normalmente o computador). Os outros aparelhos entram depois, pelo QR code.</p>
      <SenhaNova />
      {erro && <p className="erro">{erro}</p>}
      <div className="acoes">
        <button type="button" className="botao-secundario" onClick={voltar}>
          Voltar
        </button>
        <button className="botao" disabled={ocupado}>
          {ocupado ? 'Criando…' : 'Criar'}
        </button>
      </div>
    </form>
  )
}

function ParearAparelho({ arm, aoAbrir, linkInicial, voltar }: { arm: Armazenamento; aoAbrir: (c: Cofre) => void; linkInicial: string; voltar: () => void }) {
  const { erro, ocupado, enviar } = useEnvio()
  return (
    <form
      className="cartao"
      onSubmit={enviar(async (form) => {
        const link = String(new FormData(form).get('link') ?? '')
        const dados = lerLinkPareamento(link)
        if (!dados) throw new Error('Link de pareamento inválido. Gere outro QR code no aparelho de origem.')
        const cofre = await Cofre.instalarChave(arm, dados.chave, lerSenhaNova(form))
        if (dados.relay) {
          await configurarRelay(cofre, dados.relay)
          try {
            await sincronizar(cofre)
          } catch {
            /* a sincronização automática tenta de novo depois */
          }
        }
        aoAbrir(cofre)
        ir('/')
      })}
    >
      <h2>Parear com outro aparelho</h2>
      <p>No aparelho que já tem o cofre, abra Sincronização e toque em "Mostrar QR code". Leia o QR com a câmera deste aparelho, ou cole aqui o link que aparece embaixo dele.</p>
      <Campo rotulo="Link de pareamento">
        <textarea name="link" rows={3} defaultValue={linkInicial} required />
      </Campo>
      <SenhaNova />
      {erro && <p className="erro">{erro}</p>}
      <div className="acoes">
        <button type="button" className="botao-secundario" onClick={voltar}>
          Voltar
        </button>
        <button className="botao" disabled={ocupado}>
          {ocupado ? 'Pareando…' : 'Parear'}
        </button>
      </div>
    </form>
  )
}

function RestaurarBackup({ arm, aoAbrir, voltar }: { arm: Armazenamento; aoAbrir: (c: Cofre) => void; voltar: () => void }) {
  const { erro, ocupado, enviar } = useEnvio()
  return (
    <form
      className="cartao"
      onSubmit={enviar(async (form) => {
        const dados = new FormData(form)
        const arquivo = dados.get('arquivo')
        if (!(arquivo instanceof File) || arquivo.size === 0) throw new Error('Escolha o arquivo de backup.')
        const cofre = await Cofre.restaurarBackup(arm, await arquivo.text(), String(dados.get('senhaBackup') ?? ''), lerSenhaNova(form))
        aoAbrir(cofre)
        ir('/')
      })}
    >
      <h2>Restaurar backup</h2>
      <Campo rotulo="Arquivo de backup (.json)">
        <input name="arquivo" type="file" accept=".json,application/json" required />
      </Campo>
      <Campo rotulo="Senha do aparelho que gerou o backup">
        <input name="senhaBackup" type="password" required />
      </Campo>
      <SenhaNova rotulo="Nova senha para este aparelho" />
      {erro && <p className="erro">{erro}</p>}
      <div className="acoes">
        <button type="button" className="botao-secundario" onClick={voltar}>
          Voltar
        </button>
        <button className="botao" disabled={ocupado}>
          {ocupado ? 'Restaurando…' : 'Restaurar'}
        </button>
      </div>
    </form>
  )
}

function Desbloqueio({ arm, aoAbrir, aoApagar }: { arm: Armazenamento; aoAbrir: (c: Cofre) => void; aoApagar: () => void }) {
  const { erro, ocupado, enviar } = useEnvio()
  const [apagando, setApagando] = useState(false)
  return (
    <div className="entrada">
      <h1>Anotador</h1>
      <form
        className="cartao"
        onSubmit={enviar(async (form) => {
          aoAbrir(await Cofre.abrir(arm, String(new FormData(form).get('senha') ?? '')))
        })}
      >
        <Campo rotulo="Senha">
          <input name="senha" type="password" autoComplete="current-password" autoFocus required />
        </Campo>
        {erro && <p className="erro">{erro}</p>}
        <button className="botao" disabled={ocupado}>
          {ocupado ? 'Abrindo…' : 'Desbloquear'}
        </button>
      </form>
      {!apagando ? (
        <button type="button" className="botao-link" onClick={() => setApagando(true)}>
          Esqueci a senha
        </button>
      ) : (
        <form
          className="cartao perigo"
          onSubmit={async (e) => {
            e.preventDefault()
            if (new FormData(e.currentTarget).get('confirma') !== 'APAGAR') return
            await arm.apagarTudo()
            aoApagar()
          }}
        >
          <p>
            Sem a senha, os dados deste aparelho não podem ser abertos. Você pode apagar o cofre daqui e depois parear de novo com outro aparelho ou restaurar um
            backup. <strong>O que não estiver em outro aparelho ou em backup será perdido.</strong>
          </p>
          <Campo rotulo='Digite APAGAR para confirmar'>
            <input name="confirma" required pattern="APAGAR" />
          </Campo>
          <div className="acoes">
            <button type="button" className="botao-secundario" onClick={() => setApagando(false)}>
              Cancelar
            </button>
            <button className="botao-perigo">Apagar cofre deste aparelho</button>
          </div>
        </form>
      )}
    </div>
  )
}
