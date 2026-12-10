// SPDX-FileCopyrightText: 2026 Deep-Space-Top e colaboradores
// SPDX-License-Identifier: AGPL-3.0-or-later

// Revisão de usabilidade: captura todas as telas em vários tamanhos e mede problemas.
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')

const BASE = 'http://127.0.0.1:4173/'
const SAIDA = process.argv[2] || '/tmp/revisao/caps'
const DSF = Number(process.argv[3] || 1)
const SO = process.argv[4] ? process.argv[4].split(',') : null
fs.mkdirSync(SAIDA, { recursive: true })

const TELAS = [
  ['320x568-pequeno', 320, 568, true],
  ['375x667-iphone-se', 375, 667, true],
  ['390x844-iphone', 390, 844, true],
  ['430x932-iphone-max', 430, 932, true],
  ['360x800-android', 360, 800, true],
  ['412x915-android-g', 412, 915, true],
  ['344x882-fold-fechado', 344, 882, true],
  ['690x829-fold-aberto', 690, 829, true],
  ['768x1024-tablet', 768, 1024, true],
  ['568x320-pequeno-paisagem', 568, 320, true],
  ['844x390-iphone-paisagem', 844, 390, true],
  ['932x430-iphone-max-paisagem', 932, 430, true],
  ['882x344-fold-fechado-paisagem', 882, 344, true],
  ['829x690-fold-aberto-paisagem', 829, 690, true],
  ['1024x768-tablet-paisagem', 1024, 768, true],
  ['820x1180-tablet-retrato', 820, 1180, true],
  ['1180x820-tablet-paisagem', 1180, 820, true],
  ['1366x768-notebook', 1366, 768, false],
  ['1440x900-desktop', 1440, 900, false],
  ['1920x1080-desktop', 1920, 1080, false],
  ['2560x1080-ultrawide', 2560, 1080, false],
  ['3440x1440-ultrawide', 3440, 1440, false],
]

async function medir(page) {
  return page.evaluate(() => {
    const doc = document.documentElement
    const vw = doc.clientWidth
    const estouros = []
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect()
      if (r.width === 0) continue
      // ignora o que está dentro de um contêiner com rolagem lateral própria
      let p = el.parentElement, dentroDeRolagem = false
      while (p && p !== document.body) {
        const s = getComputedStyle(p)
        if ((s.overflowX === 'auto' || s.overflowX === 'scroll' || s.overflowX === 'hidden') && p.scrollWidth > p.clientWidth) { dentroDeRolagem = true; break }
        p = p.parentElement
      }
      if (!dentroDeRolagem && r.right > vw + 1) estouros.push(`${el.tagName.toLowerCase()}.${(el.className && el.className.baseVal === undefined ? el.className : '').toString().split(' ')[0]} → ${Math.round(r.right)}px`)
    }
    const pequenos = []
    for (const el of document.querySelectorAll('button, a, input, select, summary, [role=tab]')) {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) continue
      const t = el.type
      if (t === 'hidden') continue
      if (r.height < 44 || r.width < 24) pequenos.push(`${el.tagName.toLowerCase()}${t ? '[' + t + ']' : ''} "${(el.innerText || el.getAttribute('aria-label') || el.name || '').trim().slice(0, 28)}" ${Math.round(r.width)}×${Math.round(r.height)}`)
    }
    const rolagemLateral = doc.scrollWidth > doc.clientWidth
    return { vw, scrollWidth: doc.scrollWidth, altura: doc.scrollHeight, rolagemLateral, estouros: [...new Set(estouros)].slice(0, 12), pequenos: [...new Set(pequenos)] }
  })
}

;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: DSF, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' })
  const page = await ctx.newPage()
  const erros = []
  page.on('pageerror', (e) => erros.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()))

  const relatorio = {}
  const capturar = async (nome, prep) => {
    for (const [tela, w, h, movel] of TELAS) {
      if (SO && !SO.some((s) => tela.includes(s))) continue
      await page.setViewportSize({ width: w, height: h })
      if (prep) await prep()
      await page.waitForTimeout(350)
      const m = await medir(page)
      relatorio[`${nome}@${tela}`] = m
      await page.screenshot({ path: path.join(SAIDA, `${nome}__${tela}.png`), fullPage: true })
    }
  }

  await page.goto(BASE)
  await page.waitForSelector('.entrada')
  await capturar('01-entrada')
  await page.getByRole('button', { name: 'Parear com outro aparelho' }).click()
  await capturar('02-parear')
  await page.getByRole('button', { name: 'Voltar' }).click()
  await page.getByRole('button', { name: 'Criar cofre novo' }).click()
  await capturar('03-criar-cofre')
  await page.locator('input[name=senha]').fill('senha-teste-123')
  await page.locator('input[name=confirmacao]').fill('senha-teste-123')
  await page.getByRole('button', { name: 'Criar', exact: true }).click()
  await page.waitForSelector('.barra-titulo')
  await capturar('04-lista-vazia')
  await page.getByRole('button', { name: 'Criar paciente de exemplo' }).click()
  await page.waitForURL(/paciente\//)
  const id = page.url().split('/paciente/')[1].split('/')[0]
  // Segunda paciente, sem dados, para ver estados vazios e a lista com mais de uma.
  await page.evaluate(() => (location.hash = '/'))
  await page.getByRole('button', { name: 'Nova paciente' }).click()
  await page.locator('input[name=nome]').fill('Maria Aparecida dos Santos Albuquerque')
  await page.locator('input[name=nomeSocial]').fill('Cida')
  await page.getByRole('button', { name: 'Criar e abrir ficha' }).click()
  await page.waitForURL(/ficha/)
  const id2 = page.url().split('/paciente/')[1].split('/')[0]
  await capturar('20-vazia-ficha')
  await page.evaluate((i) => (location.hash = `/paciente/${i}/resumo`), id2)
  await capturar('21-vazia-resumo')
  await page.evaluate((i) => (location.hash = `/paciente/${i}/ciclo`), id2)
  await capturar('22-vazia-ciclo')

  const ir = (h) => async () => {
    await page.evaluate((x) => (location.hash = x), h)
  }
  await capturar('05-lista', ir('/'))
  await capturar('06-resumo', ir(`/paciente/${id}/resumo`))
  await capturar('07-sessoes', ir(`/paciente/${id}/sessoes`))
  await page.evaluate((x) => (location.hash = x), `/paciente/${id}/sessoes`)
  await page.getByRole('button', { name: 'Nova sessão' }).click()
  await capturar('08-nova-sessao')
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await page.evaluate((x) => (location.hash = x), `/paciente/${id}/ciclo`)
  await capturar('09-ciclo-linha')
  for (const [n, rot] of [['10-ciclo-calendario', 'Calendário'], ['11-ciclo-sono', 'Sono × humor'], ['12-ciclo-fases', 'Média por fase'], ['13-ciclo-duracao', 'Duração dos ciclos']]) {
    await page.getByRole('button', { name: rot, exact: true }).click()
    await capturar(n)
  }
  await capturar('14-ficha', ir(`/paciente/${id}/ficha`))
  await capturar('15-sincronizacao', ir('/sincronizacao'))

  // Acessibilidade (axe) em algumas telas, no celular
  const axe = fs.readFileSync('/tmp/tools/node_modules/axe-core/axe.min.js', 'utf8')
  const a11y = {}
  await page.setViewportSize({ width: 390, height: 844 })
  for (const [n, h] of [['lista', '/'], ['resumo', `/paciente/${id}/resumo`], ['sessoes', `/paciente/${id}/sessoes`], ['ciclo', `/paciente/${id}/ciclo`], ['ficha', `/paciente/${id}/ficha`], ['sync', '/sincronizacao']]) {
    await page.evaluate((x) => (location.hash = x), h)
    await page.waitForTimeout(300)
    await page.addScriptTag({ content: axe })
    const r = await page.evaluate(async () => {
      const res = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] })
      return res.violations.map((v) => ({ id: v.id, impacto: v.impact, ajuda: v.help, n: v.nodes.length, ex: v.nodes.slice(0, 4).map((x) => x.target.join(' ') + ' :: ' + (x.failureSummary || '').split('\n').slice(1, 2).join('')) }))
    })
    a11y[n] = r
  }

  // Modo escuro em telas-chave
  await page.emulateMedia({ colorScheme: 'dark' })
  const SO0 = SO
  for (const [n, h, vis] of [['30-escuro-resumo', `/paciente/${id}/resumo`], ['31-escuro-linha', `/paciente/${id}/ciclo`], ['32-escuro-calendario', `/paciente/${id}/ciclo`, 'Calendário'], ['33-escuro-fases', `/paciente/${id}/ciclo`, 'Média por fase']]) {
    await page.evaluate((x) => (location.hash = x), h)
    await page.waitForTimeout(300)
    if (vis) await page.getByRole('button', { name: vis, exact: true }).click()
    for (const [tela, w, hh] of TELAS) {
      if (!['390x844-iphone', '1440x900-desktop', '844x390-iphone-paisagem'].includes(tela)) continue
      await page.setViewportSize({ width: w, height: hh })
      await page.waitForTimeout(250)
      await page.screenshot({ path: path.join(SAIDA, `${n}__${tela}.png`), fullPage: true })
    }
  }
  await page.emulateMedia({ colorScheme: 'light' })

  // Bloquear e voltar: tela de desbloqueio
  await page.evaluate(() => (location.hash = '/'))
  await page.getByRole('button', { name: 'Bloquear' }).click()
  await capturar('16-desbloqueio')

  fs.writeFileSync(path.join(SAIDA, 'relatorio.json'), JSON.stringify({ relatorio, a11y, erros, id, id2 }, null, 1))
  await browser.close()
  console.log('ok', Object.keys(relatorio).length, 'capturas; erros de console:', erros.length)
})()
