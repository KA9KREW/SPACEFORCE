import puppeteer from 'puppeteer-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createGame, getLink, serializeGame } from '../src/sim/index.ts'

const BASE = process.env.PREVIEW_URL ?? 'http://127.0.0.1:4173/'
const OUT = resolve('/opt/cursor/artifacts')
mkdirSync(OUT, { recursive: true })
const chrome = process.env.CHROME_PATH ?? '/usr/bin/google-chrome'

function assert(cond, message) {
  if (!cond) throw new Error(message)
}

function craftedSave() {
  const state = createGame({
    seed: 77,
    galaxySize: 'small',
    difficulty: 'average',
    opponents: 2,
    raceId: 'terran',
    color: '#3aa0ff',
    leaderName: 'Chancellor',
    homeworldName: 'Terra',
  })
  const rival = state.empires[1]
  getLink(state, state.playerId, rival.id).contacted = true
  getLink(state, rival.id, state.playerId).contacted = true
  getLink(state, rival.id, state.playerId).relations = 22
  getLink(state, state.playerId, rival.id).spies = 2
  state.pendingAudience = {
    fromId: rival.id,
    toId: state.playerId,
    kind: 'greeting',
    text: `${rival.leaderName} of the ${rival.name} opens an audience.`,
  }
  return state
}

async function overflow(page) {
  return page.evaluate(() => ({
    x: document.documentElement.scrollWidth - window.innerWidth,
    y: document.documentElement.scrollHeight - window.innerHeight,
  }))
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
  await page.evaluate((raw) => localStorage.setItem('spaceforce-moo1-save-v3', raw), serializeGame(craftedSave()))
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('button', { timeout: 15000 })
  const buttons = await page.$$('button')
  let continued = false
  for (const button of buttons) {
    const text = await page.evaluate((el) => el.textContent, button)
    if (text?.includes('Continue')) {
      await button.click()
      continued = true
      break
    }
  }
  assert(continued, `${tag}: Continue missing`)
  await page.waitForSelector('[data-testid="audience-modal"]', { timeout: 8000 })
  await page.waitForSelector('[data-testid="leader-portrait"]')
  await page.screenshot({ path: resolve(OUT, `m3-audience-${tag}.png`) })
  let flow = await overflow(page)
  assert(flow.x <= 1 && flow.y <= 1, `${tag}: audience overflow ${JSON.stringify(flow)}`)
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-testid="audience-modal"]', { hidden: true, timeout: 4000 })

  const raceBtn = await page.$$('button')
  for (const button of raceBtn) {
    const text = await page.evaluate((el) => el.textContent, button)
    if (text === 'Races') {
      await button.click()
      break
    }
  }
  await page.waitForSelector('[data-testid="races-screen"]')
  await page.screenshot({ path: resolve(OUT, `m3-races-${tag}.png`) })
  flow = await overflow(page)
  assert(flow.x <= 1 && flow.y <= 1, `${tag}: races overflow ${JSON.stringify(flow)}`)
  const security = await page.$('[data-testid="security-slider"]')
  assert(security, `${tag}: security slider missing`)
  await security.evaluate((el) => {
    el.value = '8'
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  })
  const spyTab = await page.$$('button')
  for (const button of spyTab) {
    const text = await page.evaluate((el) => el.textContent, button)
    if (text === 'Spies') {
      await button.click()
      break
    }
  }
  const spy = await page.$('[data-testid="spy-slider"]')
  assert(spy, `${tag}: spy slider missing`)
  await spy.evaluate((el) => {
    el.value = '4'
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await page.screenshot({ path: resolve(OUT, `m3-spies-${tag}.png`) })

  const audienceBtn = await page.$$('button')
  for (const button of audienceBtn) {
    const text = await page.evaluate((el) => el.textContent, button)
    if (text === 'Audience') {
      await button.click()
      break
    }
  }
  await page.waitForSelector('[data-testid="audience-modal"]')
  const propose = await page.$$('button')
  for (const button of propose) {
    const text = await page.evaluate((el) => el.textContent, button)
    if (text === 'Propose Treaty') {
      await button.click()
      break
    }
  }
  const nap = await page.$$('button')
  for (const button of nap) {
    const text = await page.evaluate((el) => el.textContent, button)
    if (text === 'Non-Aggression Pact') {
      await button.click()
      break
    }
  }
  await page.screenshot({ path: resolve(OUT, `m3-treaty-${tag}.png`) })
  await page.keyboard.press('Escape')

  await page.evaluate(() => {
    const raw = localStorage.getItem('spaceforce-moo1-save-v3')
    const state = JSON.parse(raw)
    state.pendingAudience = null
    state.pendingCouncil = {
      candidateIds: [state.empires[0].id, state.empires[1].id],
      votes: { [state.empires[1].id]: state.empires[1].id, [state.empires[2].id]: null },
      totals: { [state.empires[0].id]: 1, [state.empires[1].id]: 1 },
      needed: 2,
      playerVoted: false,
      winnerId: null,
    }
    localStorage.setItem('spaceforce-moo1-save-v3', JSON.stringify(state))
  })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('button', { timeout: 15000 })
  const cont2 = await page.$$('button')
  for (const button of cont2) {
    const text = await page.evaluate((el) => el.textContent, button)
    if (text?.includes('Continue')) {
      await button.click()
      break
    }
  }
  await page.waitForSelector('[data-testid="council-modal"]', { timeout: 8000 })
  await page.screenshot({ path: resolve(OUT, `m3-council-${tag}.png`) })
  flow = await overflow(page)
  assert(flow.x <= 1 && flow.y <= 1, `${tag}: council overflow ${JSON.stringify(flow)}`)
  const abstain = await page.$$('button')
  for (const button of abstain) {
    const text = await page.evaluate((el) => el.textContent, button)
    if (text === 'Abstain') {
      await button.click()
      break
    }
  }

  await page.evaluate(() => {
    const raw = localStorage.getItem('spaceforce-moo1-save-v3')
    const state = JSON.parse(raw)
    state.pendingCouncil = null
    state.pendingGnn = { kind: 'plague', title: 'Plague Outbreak', text: 'A plague has struck a colony world.' }
    localStorage.setItem('spaceforce-moo1-save-v3', JSON.stringify(state))
  })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('button', { timeout: 15000 })
  const cont3 = await page.$$('button')
  for (const button of cont3) {
    const text = await page.evaluate((el) => el.textContent, button)
    if (text?.includes('Continue')) {
      await button.click()
      break
    }
  }
  await page.waitForSelector('[data-testid="gnn-modal"]', { timeout: 8000 })
  await page.waitForSelector('[data-testid="gnn-anchor"]')
  await page.screenshot({ path: resolve(OUT, `m3-gnn-${tag}.png`) })
  flow = await overflow(page)
  assert(flow.x <= 1 && flow.y <= 1, `${tag}: gnn overflow ${JSON.stringify(flow)}`)
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-testid="gnn-modal"]', { hidden: true, timeout: 4000 })

  assert(errors.length === 0, `${tag}: console errors: ${errors.join(' | ')}`)
  await page.close()
}

const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu'],
})
try {
  await runViewport(browser, { width: 1280, height: 800 }, '1280')
  await runViewport(browser, { width: 844, height: 390 }, '844')
  writeFileSync(resolve(OUT, 'm3-verify.txt'), 'Milestone 3 browser verification passed at 1280x800 and 844x390\n')
  console.log('Milestone 3 browser verification passed')
} finally {
  await browser.close()
}
