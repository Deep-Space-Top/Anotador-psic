import type { Server } from 'node:http'
import type { ArmazemRelay } from './nucleo.mjs'

export function criarArmazemArquivos(dir: string): ArmazemRelay
export function criarRelay(opcoes?: { dir?: string; origem?: string }): Server
export function criarArmazemCaixas(dir: string): import('./caixas.mjs').ArmazemCaixas
