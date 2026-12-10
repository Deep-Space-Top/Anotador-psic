import { useState } from 'react'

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
            Toque no botão <strong>Compartilhar</strong> (quadrado com seta para cima).
          </li>
          <li>
            Role e toque em <strong>Adicionar à Tela de Início</strong>.
          </li>
          <li>Abra o Anotador pelo ícone novo.</li>
        </ol>
        <p className="txt-fraco nota">
          O app instalado guarda os dados separadamente do Safari. Registros feitos no Safari não aparecem no app instalado, então escolha um lugar e use sempre
          ele.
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
