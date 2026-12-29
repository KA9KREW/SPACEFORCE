const RELOAD_GUARD_KEY = 'spaceforce-sw-reloaded-at'
const RELOAD_GUARD_MS = 20_000
const UPDATE_INTERVAL_MS = 10 * 60 * 1000

export function shouldReloadForServiceWorker(now: number, lastReloadAt: number, guardMs = RELOAD_GUARD_MS): boolean {
  return !(lastReloadAt > 0 && now - lastReloadAt < guardMs)
}

function reloadOnce() {
  const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0')
  if (!shouldReloadForServiceWorker(Date.now(), last)) return
  sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()))
  window.location.reload()
}

function watchForUpdates(registration: ServiceWorkerRegistration) {
  const check = () => {
    void registration.update()
  }
  const onVisible = () => {
    if (document.visibilityState === 'visible') check()
  }
  document.addEventListener('visibilitychange', onVisible)
  window.addEventListener('focus', check)
  window.setInterval(check, UPDATE_INTERVAL_MS)
  check()
}

export function registerAppServiceWorker() {
  if (!import.meta.env.PROD) return
  if (!('serviceWorker' in navigator)) return

  navigator.serviceWorker.addEventListener('controllerchange', reloadOnce)

  void import('virtual:pwa-register').then(({ registerSW }) => {
    registerSW({
      immediate: true,
      onNeedReload: reloadOnce,
      onRegisteredSW(_swUrl, registration) {
        if (registration) watchForUpdates(registration)
      },
    })
  })
}
