import { describe, expect, it } from 'vitest'
import { shouldReloadForServiceWorker } from '../pwaUpdate'

describe('service worker reload guard', () => {
  it('allows the first activation reload and blocks a loop', () => {
    expect(shouldReloadForServiceWorker(1_000, 0)).toBe(true)
    expect(shouldReloadForServiceWorker(5_000, 1_000)).toBe(false)
    expect(shouldReloadForServiceWorker(30_000, 1_000)).toBe(true)
  })
})
