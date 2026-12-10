import type { Server } from 'node:http'

export function criarRelay(opcoes?: { dir?: string; origem?: string }): Server
