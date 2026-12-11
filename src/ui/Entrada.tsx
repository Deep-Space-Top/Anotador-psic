// SPDX-FileCopyrightText: 2026 Space-Red-06 e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useCallback, useState, type FormEvent } from 'react'
import type { Armazenamento } from '../cofre/armazenamento'
import { Cofre } from '../cofre/cofre'
import { SenhaIncorreta } from '../cofre/cripto'
import { DICA_SENHA_NOVA, problemaSenhaNova, SENHA_MINIMA } from '../cofre/senha'
import { configurarRelayAutomatico } from '../sync/descoberta'
import { configurarRelay, sincronizar } from '../sync/sincronizar'
import { lerLinkPareamento } from '../sync/pareamento'
import { Campo } from './comum'
import { LeitorQR } from './LeitorQR'
import { useLinkDePareamento } from './linkPareamento'
import { ir } from './rotas'

interface Props {
  arm: Armazenamento
  existe: boolean
  aoAbrir: (c: Cofre) => void
  aoApagar: () => void
}

function mensagemDeErro(e: unknown): string {
  if (e instanceof SenhaIncorreta) return 'Senha incorreta.'
  return e instanceof Error ? e.message : String(e)
}

export function Entrada({ arm, existe, aoAbrir, aoApagar }: Props) {
  const recebido = useLinkDePareamento()
  const [modo, setModo] = useState<'inicio' | 'criar' | 'parear' | 'restaurar'>(recebido ? 'parear' : 'inicio')
  // Um link de pareamento que chega com o app aberto leva direto para a tela de pareamento.
  const [vezVista, setVezVista] = useState(recebido?.vez ?? -1)
  if (recebido && recebido.vez !== vezVista) {
    setVezVista(recebido.vez)
    setModo('parear')
  }

  if (existe) return <Desbloqueio arm={arm} aoAbrir={aoAbrir} aoApagar={aoApagar} />

  return (
    <div className="entrada">
      <h1>Prontuário Livre</h1>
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
      {modo === 'parear' && (
        <ParearAparelho key={recebido?.vez ?? 'manual'} arm={arm} aoAbrir={aoAbrir} linkInicial={recebido?.link ?? ''} voltar={() => setModo('inicio')} />
      )}
      {modo === 'restaurar' && <RestaurarBackup arm={arm} aoAbrir={aoAbrir} voltar={() => setModo('inicio')} />}
    </div>
  )
}

function SenhaNova({ rotulo = 'Senha deste aparelho' }: { rotulo?: string }) {
  return (
    <>
      <Campo
        rotulo={rotulo}
        dica={`${DICA_SENHA_NOVA} Anote a senha num lugar seguro (papel guardado ou gerenciador de senhas). Ninguém consegue recuperar uma senha esquecida, nem quem fez o app: sem ela, só um backup ou outro aparelho pareado.`}
      >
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
  const problema = problemaSenhaNova(senha, String(dados.get('confirmacao') ?? ''))
  if (problema) throw new Error(problema)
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

/** iPhone ou iPad no Safari, fora do app instalado na Tela de Início. */
function iosNoNavegador(): boolean {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const instalado = (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches
  return ios && !instalado
}

function ParearAparelho({ arm, aoAbrir, linkInicial, voltar }: { arm: Armazenamento; aoAbrir: (c: Cofre) => void; linkInicial: string; voltar: () => void }) {
  const { erro, ocupado, enviar } = useEnvio()
  const [link, setLink] = useState(linkInicial)
  const [lendo, setLendo] = useState(false)
  const [colando, setColando] = useState(() => linkInicial !== '' && lerLinkPareamento(linkInicial) === null)
  const linkValido = lerLinkPareamento(link) !== null
  const noSafari = iosNoNavegador()

  const aoLer = useCallback((texto: string) => {
    if (!lerLinkPareamento(texto)) return false
    setLink(texto)
    setLendo(false)
    return true
  }, [])

  const camposSenha = (
    <>
      <SenhaNova />
      {erro && <p className="erro">{erro}</p>}
    </>
  )
  const botaoParear = (
    <button className="botao" disabled={ocupado || !linkValido}>
      {ocupado ? 'Pareando…' : 'Parear'}
    </button>
  )

  return (
    <form
      className="cartao"
      onSubmit={enviar(async (form) => {
        const dados = lerLinkPareamento(link)
        if (!dados) throw new Error('Link de pareamento inválido. Gere outro QR code no aparelho de origem.')
        const cofre = await Cofre.instalarChave(arm, dados.chave, lerSenhaNova(form))
        try {
          // O link traz o servidor de sincronização; se não trouxer, procura no próprio site.
          if (dados.relay) await configurarRelay(cofre, dados.relay)
          else await configurarRelayAutomatico(cofre)
          await sincronizar(cofre)
        } catch {
          /* a sincronização automática tenta de novo depois */
        }
        aoAbrir(cofre)
        ir('/')
      })}
    >
      <h2>Parear com outro aparelho</h2>
      <p>No aparelho que já tem o cofre, abra Sincronização e toque em "Mostrar QR code". Depois leia o QR por aqui.</p>
      {noSafari && (
        <div className="aviso-pareamento">
          <p>
            <strong>No iPhone, faça o pareamento dentro do app instalado.</strong> O Safari e o app da Tela de Início guardam os dados separados.
          </p>
          <p>
            Se ainda não instalou: toque em Compartilhar (no iOS 26 ele fica no menu •••), depois em "Adicionar à Tela de Início", deixe ligado "Abrir como app
            web" e abra o app pela Tela de Início. Lá dentro, gere um QR novo no outro aparelho e leia por ali.
          </p>
        </div>
      )}
      {lendo ? (
        <LeitorQR aoLer={aoLer} aoFechar={() => setLendo(false)} />
      ) : linkValido ? (
        <p className="ok-texto">
          {noSafari ? 'QR code lido aqui no Safari. Para usar o app instalado, leia um QR novo por lá.' : 'QR code lido. Agora crie a senha deste aparelho.'}
        </p>
      ) : (
        <button type="button" className="botao" onClick={() => setLendo(true)}>
          Ler QR code com a câmera
        </button>
      )}
      <details open={colando} onToggle={(e) => setColando(e.currentTarget.open)}>
        <summary>Colar o link em vez de usar a câmera</summary>
        <Campo rotulo="Link de pareamento">
          <textarea name="link" rows={3} value={link} onChange={(e) => setLink(e.target.value)} />
        </Campo>
      </details>
      {noSafari ? (
        <details>
          <summary>Parear aqui no Safari mesmo assim</summary>
          {camposSenha}
          <div className="acoes">{botaoParear}</div>
        </details>
      ) : (
        camposSenha
      )}
      <div className="acoes">
        <button type="button" className="botao-secundario" onClick={voltar}>
          Voltar
        </button>
        {!noSafari && botaoParear}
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
      <h1>Prontuário Livre</h1>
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
