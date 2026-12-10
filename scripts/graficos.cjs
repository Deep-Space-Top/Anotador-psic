// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

const { chromium } = require('playwright')
const fs = require('fs'); const path = require('path')
const SAIDA = '/tmp/revisao/graf'; fs.mkdirSync(SAIDA, { recursive: true })
const TAMS = (process.argv[2] || '390x844,320x568,844x390,1440x900').split(',').map(s => s.split('x').map(Number))
const ESQUEMA = process.argv[3] || 'light'
;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: ESQUEMA })
  const p = await ctx.newPage()
  await p.goto('http://127.0.0.1:4173/'); await p.waitForSelector('.entrada')
  await p.getByRole('button', { name: 'Criar cofre novo' }).click()
  await p.locator('input[name=senha]').fill('senha-teste-123'); await p.locator('input[name=confirmacao]').fill('senha-teste-123')
  await p.getByRole('button', { name: 'Criar', exact: true }).click(); await p.waitForSelector('.barra-titulo')
  await p.getByRole('button', { name: 'Criar paciente de exemplo' }).click(); await p.waitForURL(/ciclo/)
  for (const [w, h] of TAMS) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(300)
    for (const v of ['Linha do tempo', 'Calendário', 'Sono × humor', 'Média por fase', 'Duração dos ciclos']) {
      await p.getByRole('button', { name: v, exact: true }).click(); await p.waitForTimeout(300)
      const sec = p.locator('section.secao', { has: p.getByRole('group', { name: 'Tipo de gráfico' }) })
      await sec.screenshot({ path: path.join(SAIDA, `${ESQUEMA}-${w}x${h}-${v.replace(/[^a-zA-Zçã]/g, '')}.png`) })
      // rolagem interna
      const info = await sec.evaluate(s => [...s.querySelectorAll('*')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible').map(e => `${e.className} ${e.scrollWidth}/${e.clientWidth} scrollLeft=${e.scrollLeft}`))
      if (info.length) console.log(w, v, info.join(' | '))
    }
  }
  await b.close()
})()
