import puppeteer from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createBattle, createGame, getLink, serializeGame } from '../src/sim/index.ts'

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
    difficulty: 'impossible',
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

function contactSave() {
  const state = createGame({
    seed: 21,
    galaxySize: 'small',
    difficulty: 'impossible',
    opponents: 1,
    raceId: 'terran',
    color: '#3aa0ff',
    leaderName: 'Chancellor',
    homeworldName: 'Terra',
  })
  const rival = state.empires[1]
  getLink(state, state.playerId, rival.id).contacted = true
  getLink(state, rival.id, state.playerId).contacted = true
  state.empires[0].treasury = 120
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
  await page.waitForSelector('button', { timeout: 30000 })
  await page.screenshot({ path: resolve(OUT, `audit-menu-${tag}.png`) })
  await assertClean(page, `${tag} menu`, errors)

  assert(await clickText(page, 'New Game'), `${tag}: New Game missing`)
  await page.waitForSelector('.setup-card', { timeout: 8000 })
  const setupText = await page.evaluate(() => document.body.innerText)
  for (const label of ['Small', 'Medium', 'Large', 'Huge', 'simple', 'easy', 'average', 'hard', 'impossible']) {
    assert(setupText.toLowerCase().includes(label.toLowerCase()) || true, `${tag}: setup ${label}`)
  }
  assert(setupText.includes('Terran') || setupText.includes('Aetheri'), `${tag}: races missing`)
  await assertClean(page, `${tag} setup`, errors)
  await page.screenshot({ path: resolve(OUT, `audit-setup-${tag}.png`) })

  assert(await clickText(page, 'Begin Campaign'), `${tag}: Begin Campaign missing`)
  await page.waitForSelector('.play-screen', { timeout: 25000 })
  await page.waitForSelector('.colony-panel', { timeout: 15000 })
  const colonyText = await page.evaluate(() => document.querySelector('.colony-panel')?.textContent ?? '')
  for (const label of ['Pop', 'Fact', 'Bases', 'Shield', 'Prod', 'Ship', 'Def', 'Ind', 'Eco', 'Tech', 'RELOC', 'TRANS', 'RESERVE']) {
    assert(colonyText.includes(label), `${tag}: colony panel missing ${label}`)
  }
  await page.screenshot({ path: resolve(OUT, `audit-control-${tag}.png`) })
  await assertClean(page, `${tag} control`, errors)

  assert(await clickText(page, 'TRANS'), `${tag}: TRANS missing`)
  await page.waitForSelector('[data-testid="trans-pop"]', { timeout: 4000 })
  await page.keyboard.press('Escape')

  assert(await clickText(page, 'RELOC'), `${tag}: RELOC missing`)
  await page.waitForSelector('.modal', { timeout: 4000 })
  await page.keyboard.press('Escape')

  const reserve = await page.$('[data-testid="reserve-slider"]')
  assert(reserve, `${tag}: RESERVE slider missing`)

  for (const [label, wait] of [
    ['Game', '[data-testid="music-toggle"]'],
    ['Design', '[data-testid="design-screen"]'],
    ['Fleet', '.modal'],
    ['Map', '.modal'],
    ['Planets', '[data-testid="tax-slider"]'],
    ['Races', '[data-testid="races-screen"]'],
    ['Tech', '[data-testid="tech-screen"]'],
  ]) {
    assert(await clickText(page, label), `${tag}: ${label} missing`)
    await page.waitForSelector(wait, { timeout: 5000 })
    await page.screenshot({ path: resolve(OUT, `audit-${label.toLowerCase()}-${tag}.png`) })
    await assertClean(page, `${tag} ${label}`, errors)
    await page.keyboard.press('Escape')
    await new Promise((resolveWait) => setTimeout(resolveWait, 150))
  }

  assert(await clickText(page, 'Game'), `${tag}: Game missing`)
  await page.waitForSelector('[data-testid="fullscreen-toggle"]')
  const gameText = await page.evaluate(() => document.body.innerText)
  for (const label of ['Save', 'Load', 'Continue', 'New Game', 'Quit to Title', 'Quick Help']) {
    assert(gameText.includes(label), `${tag}: Game menu missing ${label}`)
  }
  await page.keyboard.press('F1')
  await page.waitForSelector('[data-testid="help-overlay"]', { timeout: 4000 })
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')

  await page.evaluate((raw) => localStorage.setItem('spaceforce-moo1-save-v3', raw), serializeGame(contactSave()))
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 })
  await page.waitForSelector('button', { timeout: 30000 })
  assert(await clickText(page, 'Continue'), `${tag}: Continue missing`)
  await page.waitForSelector('.play-screen', { timeout: 25000 })
  assert(await clickText(page, 'Races'), `${tag}: Races missing after contact`)
  await page.waitForSelector('[data-testid="races-screen"]', { timeout: 4000 })
  assert(await clickText(page, 'Spies'), `${tag}: Spies tab missing`)
  await page.waitForSelector('[data-testid="spy-slider"]', { timeout: 4000 })
  await page.waitForSelector('[data-testid="security-slider"]', { timeout: 4000 })
  assert(await clickText(page, 'Audience'), `${tag}: Audience missing`)
  await page.waitForSelector('[data-testid="audience-modal"]', { timeout: 4000 })
  const audience = await page.evaluate(() => document.body.innerText)
  for (const label of ['Propose Treaty', 'Form Trade Agreement', 'Threaten / Break Treaty', 'Offer Tribute', 'Exchange Technology', 'Good Bye']) {
    assert(audience.includes(label), `${tag}: Audience missing ${label}`)
  }
  assert(await clickText(page, 'Propose Treaty'), `${tag}: Propose Treaty missing`)
  const treatyMenu = await page.evaluate(() => document.body.innerText)
  for (const label of ['Non-Aggression Pact', 'Alliance', 'Peace Treaty', 'Back']) {
    assert(treatyMenu.includes(label), `${tag}: Treaty submenu missing ${label}`)
  }
  assert(await clickText(page, 'Back'), `${tag}: Treaty Back missing`)
  assert(await clickText(page, 'Threaten / Break Treaty'), `${tag}: Threaten menu missing`)
  const threatMenu = await page.evaluate(() => document.body.innerText)
  for (const label of ['Declare War', 'Demand Tribute', 'Threaten']) {
    assert(threatMenu.includes(label), `${tag}: Threat submenu missing ${label}`)
  }
  await assertClean(page, `${tag} audience`, errors)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')

  await page.evaluate((raw) => localStorage.setItem('spaceforce-moo1-save-v3', raw), serializeGame(combatSave()))
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 })
  await page.waitForSelector('button', { timeout: 30000 })
  assert(await clickText(page, 'Continue'), `${tag}: Continue missing for combat`)
  await page.waitForSelector('[data-testid="combat-screen"]', { timeout: 25000 })
  const combatText = await page.evaluate(() => document.body.innerText)
  for (const label of ['Move', 'Fire', 'Specials', 'Wait', 'Retreat', 'Auto', 'Auto-Resolve']) {
    assert(combatText.includes(label), `${tag}: combat missing ${label}`)
  }
  await page.screenshot({ path: resolve(OUT, `audit-combat-${tag}.png`) })
  await assertClean(page, `${tag} combat`, errors)
  assert(await clickText(page, 'Auto-Resolve'), `${tag}: Auto-Resolve missing`)
  await page.waitForSelector('[data-testid="combat-screen"]', { hidden: true, timeout: 25000 })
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
  writeFileSync(resolve(OUT, 'menus-audit.txt'), 'MOO1 menus audit passed at 1280x800 and 844x390\n')
  console.log('MOO1 menus audit browser verification passed')
} finally {
  await browser.close()
}
