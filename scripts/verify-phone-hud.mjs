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
  for (let i = 0; i < 3; i += 1) {
    try {
      await page.screenshot({ path, type: 'png' })
      return
    } catch (err) {
      if (i === 2) throw err
      await new Promise((r) => setTimeout(r, 250))
    }
  }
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

function notCoveredByHud(rect, topHud, bottomHud, label) {
  if (topHud) {
    assert(rect.y + 0.5 >= topHud.y + topHud.height - 1, `${label} overlaps top HUD`)
  }
  if (bottomHud) {
    assert(rect.y + rect.height <= bottomHud.y + 1, `${label} overlaps bottom HUD: ${rect.y + rect.height} > ${bottomHud.y}`)
  }
}

async function startCampaign(page) {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('button')
  await page.evaluate(() => {
    ;[...document.querySelectorAll('button')].find((b) => b.textContent === 'Dismiss')?.click()
  })
  await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('button')]
    buttons.find((b) => b.textContent?.includes('New Game'))?.click()
  })
  await page.waitForSelector('.setup')
  await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('button')]
    buttons.find((b) => b.textContent?.includes('Start Campaign'))?.click()
  })
  await page.waitForSelector('.cmd-bar')
}

async function openHomeworld(page) {
  const starId = await page.evaluate(() => {
    const game = window.__sf
    const colony = game?.colonies?.find((c) => c.empireId === game.playerEmpireId)
    return colony?.starId ?? game?.selectedStarId ?? game?.stars?.[0]?.id
  })
  await page.evaluate((id) => {
    window.__sfDispatch?.({ type: 'selectStar', starId: id })
    window.__sfOpenSystem?.()
  }, starId)
  await page.waitForSelector('.system-drawer', { timeout: 5000 })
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
  await page.evaluate(() => {
    ;[...document.querySelectorAll('button')].find((b) => b.textContent === 'Dismiss' || b.textContent === 'Continue' || b.getAttribute('aria-label') === 'Close')?.click()
    window.__sfDispatch?.({ type: 'dismissNews' })
  })
  await new Promise((r) => setTimeout(r, 200))
  await openHomeworld(page)

  const topHud = await box(page, '.status-strip')
  const bottomHud = await box(page, '.cmd-bar')
  const drawer = await box(page, '.system-drawer')
  fullyVisible(drawer, viewport, `${tag} drawer`)
  notCoveredByHud(drawer, topHud, bottomHud, `${tag} drawer`)

  const sliders = await page.$$('.system-drawer .slider')
  assert(sliders.length === 5, `${tag} expected 5 sliders, got ${sliders.length}`)
  for (const [i, slider] of sliders.entries()) {
    const rect = await slider.boundingBox()
    fullyVisible(rect, viewport, `${tag} slider ${i}`)
    notCoveredByHud(rect, topHud, bottomHud, `${tag} slider ${i}`)
  }
  const ship = await box(page, '.system-drawer .ship-build select')
  fullyVisible(ship, viewport, `${tag} ship selector`)
  notCoveredByHud(ship, topHud, bottomHud, `${tag} ship selector`)
  await shot(page, `${OUT}/${tag}-colony-sliders.png`)

  await page.evaluate(() => {
    [...document.querySelectorAll('.system-drawer .tabs .btn')].find((b) => b.textContent === 'Fleets')?.click()
  })
  await page.waitForSelector('.fleet-row, .fleet-list')
  const fleetRow = await page.$('.fleet-row')
  if (fleetRow) {
    const rect = await fleetRow.boundingBox()
    fullyVisible(rect, viewport, `${tag} fleet row`)
    notCoveredByHud(rect, topHud, bottomHud, `${tag} fleet row`)
    await fleetRow.click()
  }
  const shipRow = await page.$('.ship-row')
  if (shipRow) {
    const rect = await shipRow.boundingBox()
    fullyVisible(rect, viewport, `${tag} ship row`)
    notCoveredByHud(rect, topHud, bottomHud, `${tag} ship row`)
  }
  await shot(page, `${OUT}/${tag}-fleets.png`)

  await page.evaluate(() => {
    [...document.querySelectorAll('.cmd-bar .btn')].find((b) => b.textContent === 'Design')?.click()
  })
  await page.waitForSelector('.design-modal')
  const design = await box(page, '.design-modal')
  fullyVisible(design, viewport, `${tag} design modal`)
  const save = await page.evaluateHandle(() => [...document.querySelectorAll('.design-modal .btn')].find((b) => b.textContent?.includes('Save Design')))
  const saveRect = await save.asElement()?.boundingBox()
  assert(saveRect, `${tag} Save Design missing`)
  fullyVisible(saveRect, viewport, `${tag} Save Design`)
  await shot(page, `${OUT}/${tag}-design.png`)
  await page.evaluate(() => document.querySelector('.design-modal .icon-btn')?.click())

  await page.evaluate(() => {
    [...document.querySelectorAll('.cmd-bar .btn')].find((b) => b.textContent === 'Tech')?.click()
  })
  await page.waitForSelector('.tech-modal')
  const tech = await box(page, '.tech-modal')
  fullyVisible(tech, viewport, `${tag} tech modal`)
  await shot(page, `${OUT}/${tag}-tech.png`)
  await page.evaluate(() => document.querySelector('.tech-modal .icon-btn')?.click())

  await page.goto(BASE, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('button')
  await page.evaluate(() => {
    ;[...document.querySelectorAll('button')].find((b) => b.textContent === 'Dismiss')?.click()
  })
  await page.evaluate(() => {
    [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('PvP'))?.click()
  })
  await page.waitForSelector('.pvp-hub')
  const hub = await box(page, '.pvp-hub')
  fullyVisible(hub, viewport, `${tag} pvp hub`)
  await shot(page, `${OUT}/${tag}-pvp-hub.png`)

  await page.evaluate(() => {
    [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('YouTube Caster Demo'))?.click()
  })
  await page.waitForSelector('.caster-bar')
  const caster = await box(page, '.caster-bar')
  fullyVisible(caster, viewport, `${tag} caster bar`)
  await page.evaluate(() => {
    [...document.querySelectorAll('.caster-bar .btn')].find((b) => b.textContent === 'Player 1')?.click()
  })
  await page.evaluate(() => {
    [...document.querySelectorAll('.caster-bar .btn')].find((b) => b.textContent === 'Omniscient Caster')?.click()
  })
  await shot(page, `${OUT}/${tag}-caster.png`)

  assert(errors.length === 0, `${tag} console errors: ${errors.join(' | ')}`)
  console.log(`${tag} HUD verification passed`)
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

await runViewport({ width: 667, height: 375 }, 'phone-667')
await runViewport({ width: 844, height: 390 }, 'phone-844')
await runViewport({ width: 1280, height: 800 }, 'desktop-1280')
console.log('Phone HUD verification passed')
