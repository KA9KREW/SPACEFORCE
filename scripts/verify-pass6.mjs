import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const BASE = process.env.PREVIEW_URL ?? 'http://127.0.0.1:4173/'
const OUT = resolve('/opt/cursor/artifacts')
mkdirSync(OUT, { recursive: true })
const chrome = process.env.CHROME_PATH ?? '/usr/bin/google-chrome'

function assert(cond, message) {
  if (!cond) throw new Error(message)
}

async function shot(page, path) {
  await page.screenshot({ path, type: 'png' })
}

async function box(page, selector) {
  const handle = await page.$(selector)
  assert(handle, `missing ${selector}`)
  const rect = await handle.boundingBox()
  assert(rect, `no box for ${selector}`)
  return rect
}

function fullyVisible(rect, viewport, label) {
  assert(rect.width > 0 && rect.height > 0, `${label} has empty box`)
  assert(rect.x >= -1, `${label} clipped left: ${rect.x}`)
  assert(rect.y >= -1, `${label} clipped top: ${rect.y}`)
  assert(rect.x + rect.width <= viewport.width + 1, `${label} clipped right`)
  assert(rect.y + rect.height <= viewport.height + 1, `${label} clipped bottom: ${rect.y + rect.height} > ${viewport.height}`)
}

async function startCampaign(page) {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('button')
  await page.evaluate(() => {
    ;[...document.querySelectorAll('button')].find((b) => b.textContent === 'Dismiss')?.click()
  })
  await page.evaluate(() => {
    ;[...document.querySelectorAll('button')].find((b) => b.textContent?.includes('New Game'))?.click()
  })
  await page.waitForSelector('.setup')
  await page.evaluate(() => {
    ;[...document.querySelectorAll('button')].find((b) => b.textContent?.includes('Start Campaign'))?.click()
  })
  await page.waitForSelector('.cmd-bar')
}

async function dismissNews(page) {
  await page.evaluate(() => {
    const pending = window.__sf?.pendingNews
    if (pending?.choices?.length && !pending.resolved) {
      window.__sfDispatch?.({ type: 'newsChoice', choiceId: pending.choices[0].id })
    }
    window.__sfDispatch?.({ type: 'dismissNews' })
    ;[...document.querySelectorAll('button')].find((b) => b.textContent === 'Acknowledge' || b.textContent === 'Dismiss')?.click()
  })
}

async function verifyViewport(page, viewport, tag) {
  await page.setViewport({ ...viewport, deviceScaleFactor: 1 })
  const errors = []
  page.removeAllListeners('console')
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('pageerror', (err) => errors.push(String(err)))

  await startCampaign(page)
  await dismissNews(page)

  for (let i = 0; i < 15; i += 1) {
    const pending = await page.evaluate(() => window.__sf?.pendingNews ?? null)
    if (pending) {
      assert(pending.kind !== 'event' || pending.turn > 10, `${tag} random event spam on turn ${pending.turn}: ${pending.title}`)
      await dismissNews(page)
    }
    await page.evaluate(() => window.__sfDispatch?.({ type: 'endTurn' }))
    await new Promise((r) => setTimeout(r, 40))
  }
  const after = await page.evaluate(() => ({
    turn: window.__sf?.turn,
    pending: window.__sf?.pendingNews,
    events: window.__sf?.firedEvents ?? [],
    summary: window.__sf?.turnSummary ?? [],
  }))
  assert(after.turn >= 15, `${tag} expected 15+ turns, got ${after.turn}`)
  assert(after.events.length === 0 || after.turn > 11, `${tag} events fired too early: ${after.events}`)

  await page.evaluate(() => {
    const game = window.__sf
    const colony = game.colonies.find((c) => c.empireId === game.playerEmpireId)
    window.__sfDispatch?.({ type: 'queueBuilding', colonyId: colony.id, buildingId: 'factory' })
    window.__sfDispatch?.({ type: 'rushBuild', colonyId: colony.id })
  })
  await dismissNews(page)
  await new Promise((r) => setTimeout(r, 120))
  const summaryCount = await page.evaluate(() => window.__sf?.turnSummary?.length ?? 0)
  if (summaryCount > 0) {
    await dismissNews(page)
    const item = await page.$('.turn-summary-item')
    if (item) await item.click()
  }

  await page.evaluate(() => {
    const game = window.__sf
    const colony = game.colonies.find((c) => c.empireId === game.playerEmpireId)
    window.__sfDispatch?.({ type: 'selectStar', starId: colony.starId })
    window.__sfDispatch?.({ type: 'selectPlanet', planetId: colony.planetId })
    window.__sfOpenSystem?.()
  })
  await page.waitForSelector('.system-drawer')
  await page.click('.surface-open')
  await page.waitForSelector('.colony-surface')
  const surface = await box(page, '.colony-surface')
  fullyVisible(surface, viewport, `${tag} surface`)
  const sky = await box(page, '.surface-skyline')
  fullyVisible(sky, viewport, `${tag} skyline`)
  const sliders = await page.$$('.colony-surface .slider')
  assert(sliders.length === 5, `${tag} surface expected 5 sliders`)
  const rush = await page.evaluateHandle(() => [...document.querySelectorAll('.colony-surface .btn')].find((b) => b.textContent?.includes('Buy / Rush')))
  assert(await rush.asElement(), `${tag} rush button missing`)
  await shot(page, `${OUT}/${tag}-surface.png`)
  await page.evaluate(() => document.querySelector('.colony-surface .icon-btn[aria-label="Close surface"]')?.click())

  await page.evaluate(() => {
    ;[...document.querySelectorAll('.cmd-bar .btn')].find((b) => b.textContent === 'Planets')?.click()
  })
  await page.waitForSelector('.planets-table')
  const planets = await box(page, '.planets-modal')
  fullyVisible(planets, viewport, `${tag} planets table`)
  await shot(page, `${OUT}/${tag}-planets.png`)
  await page.click('.planet-table-row')
  await page.waitForSelector('.colony-surface')
  await page.evaluate(() => document.querySelector('.colony-surface .icon-btn[aria-label="Close surface"]')?.click())

  await page.evaluate(() => {
    ;[...document.querySelectorAll('.cmd-bar .btn')].find((b) => b.textContent === 'Fleets')?.click()
  })
  await page.waitForSelector('.fleets-modal')
  const fleets = await box(page, '.fleets-modal')
  fullyVisible(fleets, viewport, `${tag} fleets`)
  await page.evaluate(() => document.querySelector('.fleets-modal .icon-btn')?.click())

  await page.evaluate(() => {
    const game = window.__sf
    const fleet = game.fleets.find((f) => f.empireId === game.playerEmpireId && f.ships.some((s) => s.hullId === 'destroyer'))
    const from = game.stars.find((s) => s.id === fleet.starId)
    const foes = game.fleets.filter((f) => f.empireId !== game.playerEmpireId && f.starId && f.starId !== fleet.starId)
    foes.sort((a, b) => {
      const sa = game.stars.find((s) => s.id === a.starId)
      const sb = game.stars.find((s) => s.id === b.starId)
      const da = Math.hypot(sa.x - from.x, sa.y - from.y)
      const db = Math.hypot(sb.x - from.x, sb.y - from.y)
      return da - db
    })
    window.__sfDispatch?.({ type: 'moveFleet', fleetId: fleet.id, starId: foes[0].starId })
  })
  for (let i = 0; i < 10; i += 1) {
    const phase = await page.evaluate(() => window.__sf?.phase)
    if (phase === 'combat') break
    await dismissNews(page)
    await page.evaluate(() => window.__sfDispatch?.({ type: 'endTurn' }))
    await new Promise((r) => setTimeout(r, 50))
  }
  await page.waitForSelector('.moo-combat', { timeout: 8000 })
  const combatHud = await box(page, '.moo-combat')
  fullyVisible(combatHud, viewport, `${tag} combat hud`)
  await page.waitForSelector('.initiative-strip')
  await page.waitForSelector('.weapon-bar')
  const fireAll = await page.evaluateHandle(() => [...document.querySelectorAll('.weapon-bar .btn')].find((b) => b.textContent === 'FIRE ALL'))
  assert(await fireAll.asElement(), `${tag} FIRE ALL missing`)
  await page.evaluate(() => {
    const combat = window.__sf.combat
    const foe = combat.ships.find((s) => s.empireId !== window.__sf.playerEmpireId && s.hp > 0)
    if (foe) window.__sfDispatch?.({ type: 'combatTarget', shipId: foe.id })
  })
  await page.waitForSelector('.target-card')
  const hitText = await page.$eval('.target-card', (el) => el.textContent ?? '')
  assert(hitText.includes('HIT'), `${tag} telemetry missing Hit %`)
  await shot(page, `${OUT}/${tag}-combat.png`)

  assert(errors.length === 0, `${tag} console errors: ${errors.join(' | ')}`)
  console.log(`${tag} Pass 6 verification passed`, { turn: after.turn, events: after.events })
}

async function runViewport(viewport, tag) {
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  })
  const page = await browser.newPage()
  try {
    await verifyViewport(page, viewport, tag)
  } finally {
    await browser.close()
  }
}

await runViewport({ width: 1280, height: 800 }, 'desktop-1280')
await runViewport({ width: 667, height: 375 }, 'phone-667')
await runViewport({ width: 844, height: 390 }, 'phone-844')
console.log('Pass 6 verification passed')
