import { useState } from 'react'
import { ehDesktop } from './plataforma'

type NavegadorComPwa = Navigator & { standalone?: boolean }

/** O app já está aberto a partir da Tela de Início (ou de uma janela instalada)? */
function jaInstalado(): boolean {
  const modoApp = typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches
  return modoApp || (navigator as NavegadorComPwa).standalone === true
}

/** iPhone e iPad; o iPad com iPadOS 13 ou mais novo se identifica como Mac, então testa também o toque. */
function ehIos(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

/** Passo a passo para instalar o app na tela inicial. Não é tela de entrada: só informa. */
export function Instalacao() {
  const [instalado] = useState(jaInstalado)

  if (ehDesktop()) return null
  if (instalado) {
    return <p className="txt-fraco nota">Você está usando o app instalado na tela inicial.</p>
  }

  if (ehIos()) {
    return (
      <div className="instalacao">
        <p>No iPhone, a instalação é feita pelo Safari.</p>
        <ol>
          <li>Abra este endereço no Safari.</li>
          <li>
            Toque em <strong>Compartilhar</strong> (quadrado com seta para cima). Se ele não aparecer na barra, procure no menu <strong>•••</strong> ao lado do
            endereço.
          </li>
          <li>
            Toque em <strong>Adicionar à Tela de Início</strong>. Se aparecer a opção <strong>Abrir como app web</strong>, deixe-a ligada.
          </li>
          <li>Abra o Anotador pelo ícone novo.</li>
        </ol>
        <p className="txt-fraco nota">
          Use sempre o app pelo ícone instalado. O Safari comum pode apagar os dados de sites pouco usados, e o app na Tela de Início tem regra própria de
          armazenamento. Os registros feitos no Safari não aparecem no app instalado, então escolha um lugar e use sempre ele.
        </p>
      </div>
    )
  }

  return (
    <div className="instalacao">
      <p>No Android, abra o menu do Chrome (⋮) e toque em Instalar app ou Adicionar à tela inicial.</p>
      <p>No computador, use o ícone de instalar na barra de endereço do Chrome ou do Edge.</p>
    </div>
  )
}
