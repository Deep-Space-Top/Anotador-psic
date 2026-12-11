// SPDX-FileCopyrightText: 2026 Space-Red-06 e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

import { useEffect, useRef, useState } from 'react'
import './LeitorQR.css'

interface Props {
  /** Recebe o texto do QR. Devolve false para recusar e continuar lendo. */
  aoLer: (texto: string) => boolean
  aoFechar: () => void
  /** Aviso quando o QR lido não serve (padrão: o do pareamento). */
  avisoInvalido?: string
}

function mensagemDaCamera(e: unknown): string {
  const nome = e instanceof DOMException ? e.name : ''
  if (nome === 'NotAllowedError') return 'Sem permissão para usar a câmera. Libere a câmera para este app nas configurações do aparelho, ou cole o link abaixo.'
  if (nome === 'NotFoundError' || nome === 'OverconstrainedError') return 'Nenhuma câmera encontrada neste aparelho. Cole o link abaixo.'
  if (nome === 'NotReadableError') return 'A câmera está ocupada por outro app. Feche-o e tente de novo.'
  return 'Não consegui abrir a câmera. Cole o link abaixo.'
}

/**
 * Lê QR code pela câmera, dentro do próprio app.
 * Importa: no iPhone, o app instalado na Tela de Início guarda dados separados do Safari. Um QR lido pela
 * câmera do sistema abre o Safari, e o pareamento iria para o lugar errado. Lendo aqui, fica no app.
 */
export function LeitorQR({ aoLer, aoFechar, avisoInvalido = 'Esse QR code não é de pareamento do Prontuário Livre.' }: Props) {
  const video = useRef<HTMLVideoElement>(null)
  const aoLerRef = useRef(aoLer)
  const avisoRef = useRef(avisoInvalido)
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [pronto, setPronto] = useState(false)

  useEffect(() => {
    aoLerRef.current = aoLer
  }, [aoLer])

  useEffect(() => {
    let encerrado = false
    let stream: MediaStream | undefined
    let quadro = 0
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })

    async function iniciar() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setErro('Este navegador não dá acesso à câmera (ela só funciona em endereço https). Cole o link abaixo.')
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      } catch (e) {
        if (!encerrado) setErro(mensagemDaCamera(e))
        return
      }
      const v = video.current
      if (encerrado || !v) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      v.srcObject = stream
      await v.play().catch(() => undefined)
      const { default: jsQR } = await import('jsqr')
      if (encerrado) return
      setPronto(true)
      let ultimo = 0
      const ler = (agora: number) => {
        if (encerrado) return
        quadro = requestAnimationFrame(ler)
        // Cerca de 5 leituras por segundo, numa imagem reduzida: suficiente e leve para celular.
        if (agora - ultimo < 200 || v.readyState < 2 || !ctx || !v.videoWidth) return
        ultimo = agora
        const escala = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight))
        const w = Math.round(v.videoWidth * escala)
        const h = Math.round(v.videoHeight * escala)
        canvas.width = w
        canvas.height = h
        ctx.drawImage(v, 0, 0, w, h)
        const codigo = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'attemptBoth' })
        if (!codigo?.data) return
        if (aoLerRef.current(codigo.data)) {
          encerrado = true
          cancelAnimationFrame(quadro)
          stream?.getTracks().forEach((t) => t.stop())
        } else {
          setAviso(avisoRef.current)
        }
      }
      quadro = requestAnimationFrame(ler)
    }

    void iniciar()
    return () => {
      encerrado = true
      cancelAnimationFrame(quadro)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  return (
    <div className="leitor-qr">
      {erro ? (
        <p className="erro">{erro}</p>
      ) : (
        <div className="leitor-qr-visor">
          <video ref={video} muted playsInline aria-label="Imagem da câmera" />
          <div className="leitor-qr-mira" aria-hidden="true" />
          {!pronto && <span className="leitor-qr-estado">Abrindo a câmera…</span>}
        </div>
      )}
      {aviso && <p className="alerta-texto">{aviso}</p>}
      <button type="button" className="botao-secundario" onClick={aoFechar}>
        Fechar câmera
      </button>
    </div>
  )
}
