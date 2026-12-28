import puppeteer from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createBattle, createGame, serializeGame } from '../src/sim/index.ts'

const BASE = process.env.PREVIEW_URL ?? 'http://127.0.0.1:4173/'
const OUT = resolve('/opt/cursor/artifacts')
mkdirSync(OUT, { recursive: true })
const chrome = process.env.CHROME_PATH ?? '/usr/bin/google-chrome'

function assert(cond, message) {
  if (!cond) throw new Error(message)
}

async function overflow(page) {
  return page.evaluate(() => ({
    x: document.documentElement.scrollWidth - window.innerWidth,
    y: document.documentElement.scrollHeight - window.innerHeight,
  }))
}

async function clickText(page, label) {
  const buttons = await page.$$('button')
  for (const button of buttons) {
    const text = await page.evaluate((el) => el.textContent, button)
    if (text?.trim() === label || text?.includes(label)) {
      await button.click()
      return true
    }
  }
  return false
}

async function assertClean(page, tag, errors) {
  const flow = await overflow(page)
  assert(flow.x <= 1 && flow.y <= 1, `${tag}: overflow ${JSON.stringify(flow)}`)
  assert(errors.length === 0, `${tag}: console errors: ${errors.join(' | ')}`)
}

function combatSave() {
  const state = createGame({
    seed: 19,
    galaxySize: 'small',
    difficulty: 'average',
    opponents: 1,
    raceId: 'terran',
    color: '#3aa0ff',
    leaderName: 'Chancellor',
    homeworldName: 'Terra',
  })
  const foe = state.empires[1]
  const foeHome = state.colonies.find((colony) => colony.ownerId === foe.id)
  const fleet = state.fleets.find((item) => item.ownerId === state.playerId)
  fleet.starId = foeHome.starId
  fleet.ships = { fighter: 3 }
  state.fleets = state.fleets.filter((item) => item.ownerId === state.playerId || item.starId !== foeHome.starId)
  createBattle(state, foeHome.starId, state.playerId, foe.id)
  return state
}

async function runViewport(browser, viewport, tag) {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (err) => errors.push(String(err)))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  await page.setViewport(viewport)
  await page.goto(BASE, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('button', { timeout: 15000 })
  await page.screenshot({ path: resolve(OUT, `m4-menu-${tag}.png`) })
  await assertClean(page, `${tag} menu`, errors)

  await page.keyboard.press('F1')
  await page.waitForSelector('[data-testid="help-overlay"]', { timeout: 4000 })
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-testid="help-overlay"]', { hidden: true, timeout: 4000 })

  assert(await clickText(page, 'New Game'), `${tag}: New Game missing`)
  await page.waitForSelector('.setup-card', { timeout: 8000 })
  await assertClean(page, `${tag} setup`, errors)
  assert(await clickText(page, 'Begin Campaign'), `${tag}: Begin Campaign missing`)
  await page.waitForSelector('.play-screen', { timeout: 10000 })
  await page.waitForSelector('.colony-panel', { timeout: 8000 })
  await page.screenshot({ path: resolve(OUT, `m4-control-${tag}.png`) })
  await assertClean(page, `${tag} control`, errors)

  const slider = await page.$('.slider-row input')
  assert(slider, `${tag}: colony slider missing`)
  await slider.evaluate((el) => {
    el.value = '40'
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  })

  const canvas = await page.$('.galaxy-canvas')
  assert(canvas, `${tag}: galaxy canvas missing`)
  const box = await canvas.boundingBox()
  await page.mouse.click(box.x + box.width * 0.52, box.y + box.height * 0.48)
  await page.keyboard.press('Equal')
  await page.keyboard.press('Minus')

  assert(await clickText(page, 'Fleet'), `${tag}: Fleet missing`)
  await page.waitForSelector('.modal', { timeout: 4000 })
  await page.keyboard.press('Escape')

  assert(await clickText(page, 'Tech'), `${tag}: Tech missing`)
  await page.waitForSelector('[data-testid="tech-screen"]', { timeout: 4000 })
  await page.screenshot({ path: resolve(OUT, `m4-tech-${tag}.png`) })
  await assertClean(page, `${tag} tech`, errors)
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-testid="tech-screen"]', { hidden: true, timeout: 4000 })

  assert(await clickText(page, 'Design'), `${tag}: Design missing`)
  await page.waitForSelector('[data-testid="design-screen"]', { timeout: 4000 })
  await page.screenshot({ path: resolve(OUT, `m4-design-${tag}.png`) })
  await assertClean(page, `${tag} design`, errors)
  await page.keyboard.press('Escape')

  assert(await clickText(page, 'Races'), `${tag}: Races missing`)
  await page.waitForSelector('[data-testid="races-screen"]', { timeout: 4000 })
  await assertClean(page, `${tag} races`, errors)
  await page.keyboard.press('F1')
  await page.waitForSelector('[data-testid="help-overlay"]')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')

  assert(await clickText(page, 'Game'), `${tag}: Game missing`)
  await page.waitForSelector('[data-testid="music-toggle"]', { timeout: 4000 })
  await page.waitForSelector('[data-testid="sfx-volume"]')
  await page.waitForSelector('[data-testid="fullscreen-toggle"]')
  assert(await clickText(page, 'Save'), `${tag}: Save missing`)

  await page.keyboard.press('Space')
  await page.waitForSelector('.play-screen', { timeout: 8000 })
  await page.screenshot({ path: resolve(OUT, `m4-turn-${tag}.png`) })

  await page.evaluate((raw) => localStorage.setItem('spaceforce-moo1-save-v3', raw), serializeGame(combatSave()))
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('button', { timeout: 15000 })
  assert(await clickText(page, 'Continue'), `${tag}: Continue missing`)
  await page.waitForSelector('[data-testid="combat-screen"]', { timeout: 8000 })
  await page.screenshot({ path: resolve(OUT, `m4-combat-${tag}.png`) })
  await assertClean(page, `${tag} combat`, errors)
  assert(await clickText(page, 'Auto-Resolve'), `${tag}: Auto-Resolve missing`)
  await page.waitForSelector('[data-testid="combat-screen"]', { hidden: true, timeout: 8000 })
  await page.screenshot({ path: resolve(OUT, `m4-after-combat-${tag}.png`) })
  await assertClean(page, `${tag} after combat`, errors)
  await page.close()
}

const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: true,
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
})
try {
  await runViewport(browser, { width: 1280, height: 800 }, '1280')
  await runViewport(browser, { width: 844, height: 390 }, '844')
  writeFileSync(resolve(OUT, 'm4-verify.txt'), 'Milestone 4 browser verification passed at 1280x800 and 844x390\n')
  console.log('Milestone 4 browser verification passed')
} finally {
  await browser.close()
}
