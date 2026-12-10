// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' })
  const p = await ctx.newPage()
  await p.goto('http://127.0.0.1:4173/'); await p.waitForSelector('.entrada')
  await p.getByRole('button', { name: 'Criar cofre novo' }).click()
  await p.locator('input[name=senha]').fill('senha-teste-123'); await p.locator('input[name=confirmacao]').fill('senha-teste-123')
  await p.getByRole('button', { name: 'Criar', exact: true }).click(); await p.waitForSelector('.barra-titulo')
  await p.getByRole('button', { name: 'Criar paciente de exemplo' }).click(); await p.waitForURL(/ciclo/)
  const id = p.url().split('/paciente/')[1].split('/')[0]
  // 1) teclado: primeiros 12 focos na aba ciclo
  await p.evaluate(() => (location.hash = '/'))
  await p.waitForTimeout(300)
  const focos = []
  for (let i = 0; i < 10; i++) { await p.keyboard.press('Tab'); focos.push(await p.evaluate(() => { const a = document.activeElement; const cs = getComputedStyle(a); return `${a.tagName.toLowerCase()} "${(a.innerText || a.getAttribute('aria-label') || a.name || '').trim().slice(0, 30)}" outline=${cs.outlineStyle}/${cs.outlineWidth}` })) }
  console.log('FOCO NA LISTA:\n ' + focos.join('\n '))
  // 2) texto 200%: muda o padrão do navegador para 32px — o app usa :root{font-size:16px}?
  for (const [nome, h] of [['lista', '/'], ['resumo', `/paciente/${id}/resumo`], ['ciclo', `/paciente/${id}/ciclo`], ['ficha', `/paciente/${id}/ficha`], ['sessoes', `/paciente/${id}/sessoes`]]) {
    await p.evaluate((x) => (location.hash = x), h); await p.waitForTimeout(300)
    const r = await p.evaluate(() => { document.documentElement.style.fontSize = '200%'; const d = document.documentElement; return { sw: d.scrollWidth, cw: d.clientWidth } })
    await p.waitForTimeout(150)
    const r2 = await p.evaluate(() => { const d = document.documentElement; return { sw: d.scrollWidth, cw: d.clientWidth } })
    await p.screenshot({ path: `/tmp/revisao/ver/zoom-${nome}.png` })
    await p.evaluate(() => (document.documentElement.style.fontSize = ''))
    console.log('200%', nome, JSON.stringify(r2))
  }
  await b.close()
})()
