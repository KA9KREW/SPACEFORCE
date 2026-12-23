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

async function clickText(page, selector, text) {
  const clicked = await page.evaluate((sel, label) => {
    const btn = [...document.querySelectorAll(sel)].find((b) => b.textContent?.includes(label))
    if (!btn) return false
    btn.click()
    return true
  }, selector, text)
  assert(clicked, `missing ${selector} ${text}`)
}

async function verifyViewport(page, viewport, tag, shots) {
  await page.setViewport({ ...viewport, deviceScaleFactor: 1 })
  const errors = []
  page.removeAllListeners('console')
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('pageerror', (err) => errors.push(String(err)))

  await startCampaign(page)
  await page.evaluate(() => {
    window.__sfDispatch?.({ type: 'dismissNews' })
    ;[...document.querySelectorAll('button')].find((b) => b.textContent === 'Dismiss' || b.textContent === 'Acknowledge')?.click()
  })
  await clickText(page, '.cmd-bar .btn', 'Design')
  await page.waitForSelector('.design-modal')
  await page.waitForSelector('.ship-preview')
  await new Promise((r) => setTimeout(r, 400))

  const modal = await box(page, '.design-modal')
  fullyVisible(modal, viewport, `${tag} design modal`)
  const preview = await box(page, '.ship-preview')
  fullyVisible(preview, viewport, `${tag} ship preview`)
  const save = await box(page, '.design-actions .btn.primary')
  fullyVisible(save, viewport, `${tag} Save Design`)

  await clickText(page, '.look-pips .btn', '1/4')
  await new Promise((r) => setTimeout(r, 450))
  if (shots.look1) await page.screenshot({ path: `${OUT}/${shots.look1}`, type: 'png' })

  await clickText(page, '.look-pips .btn', '3/4')
  await new Promise((r) => setTimeout(r, 450))
  const look = await page.$eval('.look-label', (el) => el.textContent ?? '')
  assert(look.includes('3/4'), `${tag} look selector did not reach 3/4: ${look}`)
  if (shots.look3) await page.screenshot({ path: `${OUT}/${shots.look3}`, type: 'png' })

  await page.evaluate(() => {
    const plus = [...document.querySelectorAll('.weapon-bank .count-row .btn')].find((b) => b.textContent === '+')
    plus?.click()
  })
  await clickText(page, '.mod-row .btn', 'Heavy Mount')
  await clickText(page, '.mod-row .btn', 'Armor Piercing')
  await clickText(page, '.bank-head .btn', 'Add Bank')
  await page.evaluate(() => {
    const banks = [...document.querySelectorAll('.weapon-bank select')]
    const second = banks[1]
    if (second) {
      second.value = 'missileRack'
      second.dispatchEvent(new Event('change', { bubbles: true }))
    }
  })
  await page.evaluate(() => {
    if (![...document.querySelectorAll('.design-modal .muted')].some((el) => el.textContent?.includes('Not enough hull space'))) return
    const assault = [...document.querySelectorAll('.special-grid .btn')].find((b) => b.textContent?.includes('Assault Bay'))
    assault?.click()
  })
  await page.evaluate(() => {
    if (![...document.querySelectorAll('.design-modal .muted')].some((el) => el.textContent?.includes('Not enough hull space'))) return
    const minus = [...document.querySelectorAll('.weapon-bank .count-row .btn')].find((b) => b.textContent === '-')
    minus?.click()
  })

  await page.evaluate(() => {
    const armor = [...document.querySelectorAll('.design-grid select')][1]
    if (armor) {
      armor.value = 'titanium'
      armor.dispatchEvent(new Event('change', { bubbles: true }))
    }
    const computer = [...document.querySelectorAll('.design-grid select')][2]
    if (computer) {
      computer.value = 'electronic'
      computer.dispatchEvent(new Event('change', { bubbles: true }))
    }
  })

  const nameInput = await page.$('.design-form input')
  assert(nameInput, `${tag} name input missing`)
  const setName = async (value) => {
    await page.$eval('.design-form input', (el, next) => {
      const input = el
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
      setter?.call(input, next)
      input.dispatchEvent(new Event('input', { bubbles: true }))
      input.dispatchEvent(new Event('change', { bubbles: true }))
    }, value)
  }
  await setName('Nova Missile Destroyer')
  await clickText(page, '.design-actions .btn', 'Save as New Design')
  await new Promise((r) => setTimeout(r, 120))

  await setName('Laser Escort Destroyer')
  await clickText(page, '.look-pips .btn', '2/4')
  await clickText(page, '.design-actions .btn', 'Save as New Design')
  await new Promise((r) => setTimeout(r, 150))

  const saved = await page.evaluate(() => {
    const game = window.__sf
    const empire = game.empires.find((e) => e.id === game.playerEmpireId)
    return empire.designs.filter((d) => d.hullId === 'destroyer').map((d) => d.name)
  })
  assert(saved.includes('Nova Missile Destroyer'), `${tag} missing Nova Missile Destroyer: ${saved}`)
  assert(saved.includes('Laser Escort Destroyer'), `${tag} missing Laser Escort Destroyer: ${saved}`)

  const chips = await page.$$('.design-chip')
  assert(chips.length >= 2, `${tag} expected clickable saved designs`)
  await chips[chips.length - 1].click()

  await page.evaluate(() => {
    document.querySelector('.design-form')?.scrollTo(0, 80)
    document.querySelector('.design-fleet-list')?.scrollTo(0, 0)
  })
  if (shots.phone) await page.screenshot({ path: `${OUT}/${shots.phone}`, type: 'png' })
  const after = await box(page, '.design-modal')
  fullyVisible(after, viewport, `${tag} design modal after edits`)
  assert(errors.length === 0, `${tag} console errors: ${errors.join(' | ')}`)
  console.log(`${tag} ship designer verification passed`, { saved })
}

async function runViewport(viewport, tag, shots) {
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  })
  const page = await browser.newPage()
  try {
    await verifyViewport(page, viewport, tag, shots)
  } finally {
    await browser.close()
  }
}

await runViewport({ width: 1280, height: 800 }, 'desktop-1280', {
  look1: 'desktop-1280-ship-designer-look1.png',
  look3: 'desktop-1280-ship-designer-look3.png',
})
await runViewport({ width: 844, height: 390 }, 'phone-844', { phone: 'phone-844-ship-designer.png' })
await runViewport({ width: 667, height: 375 }, 'phone-667', { phone: 'phone-667-ship-designer.png' })
console.log('Ship designer verification passed')
