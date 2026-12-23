import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'

const BASE = 'http://127.0.0.1:4173/'
const OUT = '/opt/cursor/artifacts'
mkdirSync(OUT, { recursive: true })

const consoleErrors = []
const failed = []
const portrait404 = []

function attach(page) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  page.on('pageerror', (err) => consoleErrors.push(String(err)))
  page.on('requestfailed', (req) => {
    failed.push(`${req.failure()?.errorText ?? 'failed'} ${req.url()}`)
  })
  page.on('response', (res) => {
    const url = res.url()
    if (url.includes('.webp') && res.status() >= 400) portrait404.push(`${res.status()} ${url}`)
  })
}

async function overflowReport(page) {
  return page.evaluate(() => {
    const doc = document.documentElement
    const body = document.body
    const vw = window.innerWidth
    const vh = window.innerHeight
    const clipped = []
    for (const el of document.querySelectorAll('button, img, .race-card, .portrait-frame, .diplo-hero, .leader-card, .setup, .modal')) {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) continue
      if (r.right > vw + 1 || r.bottom > vh + 1 || r.left < -1 || r.top < -1) {
        const label = el.getAttribute('aria-label') || el.textContent?.trim().slice(0, 40) || el.className
        clipped.push({ label, left: r.left, top: r.top, right: r.right, bottom: r.bottom })
      }
    }
    return {
      vw,
      vh,
      scrollWidth: Math.max(doc.scrollWidth, body.scrollWidth),
      scrollHeight: Math.max(doc.scrollHeight, body.scrollHeight),
      overflowX: Math.max(doc.scrollWidth, body.scrollWidth) > vw + 1,
      overflowY: Math.max(doc.scrollHeight, body.scrollHeight) > vh + 1,
      clipped: clipped.slice(0, 20),
    }
  })
}

async function waitImages(page) {
  await page.evaluate(async () => {
    const imgs = [...document.images]
    await Promise.all(imgs.map((img) => img.complete ? Promise.resolve() : new Promise((res) => {
      img.onload = img.onerror = () => res()
    })))
  })
}

async function clickText(page, text) {
  const clicked = await page.evaluate((needle) => {
    const nodes = [...document.querySelectorAll('button')]
    const btn = nodes.find((b) => (b.textContent || '').trim() === needle || (b.textContent || '').includes(needle))
    if (!btn) return false
    btn.click()
    return true
  }, text)
  if (!clicked) throw new Error(`Button not found: ${text}`)
}

async function dismissInstall(page) {
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === 'Dismiss')
    btn?.click()
  })
}

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1280,800'],
})

const reports = {}

try {
  const desktop = await browser.newPage()
  attach(desktop)
  await desktop.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 })
  await desktop.goto(BASE, { waitUntil: 'domcontentloaded' })
  await desktop.waitForSelector('button')
  await dismissInstall(desktop)
  await clickText(desktop, 'Custom Race')
  await desktop.waitForSelector('.race-card')
  await desktop.waitForSelector('.portrait-picker')
  await waitImages(desktop)
  const raceImgs = await desktop.$$eval('.race-setup img', (imgs) => imgs.map((img) => ({ src: img.getAttribute('src'), w: img.naturalWidth, h: img.naturalHeight })))
  reports.desktopRace = { overflow: await overflowReport(desktop), images: raceImgs }
  await desktop.screenshot({ path: `${OUT}/desktop-1280-race-cards.png` })

  await desktop.select('select', 'small')
  await desktop.evaluate(() => {
    const selects = [...document.querySelectorAll('select')]
    const opponents = selects.find((s) => [...s.options].some((o) => o.textContent === '3'))
    if (opponents) {
      opponents.value = '3'
      opponents.dispatchEvent(new Event('change', { bubbles: true }))
    }
  })
  await clickText(desktop, 'Start Campaign')
  await desktop.waitForSelector('.cmd-bar')
  await clickText(desktop, 'Races')
  await desktop.waitForSelector('.diplo-hero')
  await waitImages(desktop)
  const diploImgs = await desktop.$$eval('.diplo-modal img', (imgs) => imgs.map((img) => ({ src: img.getAttribute('src'), w: img.naturalWidth })))
  reports.desktopDiplo = { overflow: await overflowReport(desktop), images: diploImgs }
  await desktop.screenshot({ path: `${OUT}/desktop-1280-diplomacy-portraits.png` })

  await clickText(desktop, 'Close')
  await clickText(desktop, 'Leaders')
  await desktop.waitForSelector('.leaders-modal')
  await waitImages(desktop)
  const leaderImgs = await desktop.$$eval('.leaders-modal img', (imgs) => imgs.map((img) => ({ src: img.getAttribute('src'), w: img.naturalWidth })))
  reports.desktopLeaders = { overflow: await overflowReport(desktop), images: leaderImgs }
  await desktop.screenshot({ path: `${OUT}/desktop-1280-leaders-portraits.png` })
  await desktop.evaluate(() => {
    const scroller = document.querySelector('.leaders-scroll')
    if (scroller) scroller.scrollTop = scroller.scrollHeight
  })
  await waitImages(desktop)
  await desktop.screenshot({ path: `${OUT}/desktop-1280-leaders-portraits-scrolled.png` })
  await desktop.close()

  const phone = await browser.newPage()
  attach(phone)
  await phone.setViewport({ width: 844, height: 390, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
  await phone.goto(BASE, { waitUntil: 'domcontentloaded' })
  await phone.waitForSelector('button')
  await dismissInstall(phone)
  await clickText(phone, 'Custom Race')
  await phone.waitForSelector('.race-card')
  await phone.waitForSelector('.portrait-picker')
  await waitImages(phone)
  reports.phoneRace = { overflow: await overflowReport(phone) }
  await phone.screenshot({ path: `${OUT}/phone-844-race-cards.png` })
  await clickText(phone, 'Start Campaign')
  await phone.waitForSelector('.cmd-bar')
  await clickText(phone, 'Races')
  await phone.waitForSelector('.diplo-hero')
  await waitImages(phone)
  reports.phoneDiplo = { overflow: await overflowReport(phone) }
  await phone.screenshot({ path: `${OUT}/phone-844-diplomacy-portraits.png` })
  await clickText(phone, 'Close')
  await clickText(phone, 'Leaders')
  await phone.waitForSelector('.leaders-modal')
  await waitImages(phone)
  reports.phoneLeaders = { overflow: await overflowReport(phone) }
  await phone.screenshot({ path: `${OUT}/phone-844-leaders-portraits.png` })
  await phone.close()
} finally {
  await browser.close()
}

const summary = {
  consoleErrors,
  failed,
  portrait404,
  reports,
}
console.log(JSON.stringify(summary, null, 2))
if (consoleErrors.length || portrait404.length) process.exit(1)
