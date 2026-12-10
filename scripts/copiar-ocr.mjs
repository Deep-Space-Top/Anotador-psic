// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

// Copia para public/ocr/ os arquivos que o OCR usa no aparelho (Tesseract compilado para WebAssembly e o
// modelo de português). Assim nada é baixado de CDN e nenhuma imagem sai do aparelho. Roda antes do
// `npm run dev` e do `npm run build`; a pasta public/ocr/ não vai para o git.
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(raiz, 'package.json'))
const destino = join(raiz, 'public', 'ocr')
mkdirSync(destino, { recursive: true })

const pasta = (pacote) => dirname(require.resolve(`${pacote}/package.json`))
const arquivos = [
  [join(pasta('tesseract.js'), 'dist', 'worker.min.js'), 'worker.min.js'],
  // Duas variantes do núcleo: com SIMD (navegadores atuais) e sem (aparelhos antigos). O app escolhe.
  [join(pasta('tesseract.js-core'), 'tesseract-core-simd-lstm.js'), 'tesseract-core-simd-lstm.js'],
  [join(pasta('tesseract.js-core'), 'tesseract-core-simd-lstm.wasm'), 'tesseract-core-simd-lstm.wasm'],
  [join(pasta('tesseract.js-core'), 'tesseract-core-lstm.js'), 'tesseract-core-lstm.js'],
  [join(pasta('tesseract.js-core'), 'tesseract-core-lstm.wasm'), 'tesseract-core-lstm.wasm'],
  [join(pasta('@tesseract.js-data/por'), '4.0.0_best_int', 'por.traineddata.gz'), 'por.traineddata.gz'],
]

for (const [de, nome] of arquivos) {
  const para = join(destino, nome)
  if (existsSync(para) && statSync(para).size === statSync(de).size) continue
  copyFileSync(de, para)
}
