export const TAP_MOVE_PX = 10

type TapBinding = {
  dispose: () => void
}

export function bindTapOrDrag(
  canvas: HTMLCanvasElement,
  onTap: (ev: PointerEvent) => void,
  onHover?: (ev: PointerEvent) => void,
): TapBinding {
  let activeId: number | null = null
  let startX = 0
  let startY = 0
  let dragged = false
  let pointers = 0

  const onDown = (ev: PointerEvent) => {
    pointers += 1
    if (ev.pointerType === 'mouse' && ev.button !== 0) return
    if (pointers > 1) {
      dragged = true
      return
    }
    activeId = ev.pointerId
    startX = ev.clientX
    startY = ev.clientY
    dragged = false
  }

  const onMove = (ev: PointerEvent) => {
    onHover?.(ev)
    if (activeId === null || ev.pointerId !== activeId) return
    const dx = ev.clientX - startX
    const dy = ev.clientY - startY
    if (dx * dx + dy * dy > TAP_MOVE_PX * TAP_MOVE_PX) dragged = true
  }

  const onUp = (ev: PointerEvent) => {
    pointers = Math.max(0, pointers - 1)
    if (activeId === null || ev.pointerId !== activeId) return
    const wasDrag = dragged || pointers > 0
    activeId = null
    if (!wasDrag) onTap(ev)
  }

  const onCancel = (ev: PointerEvent) => {
    pointers = Math.max(0, pointers - 1)
    if (activeId !== null && ev.pointerId === activeId) {
      activeId = null
      dragged = true
    }
  }

  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onCancel)

  return {
    dispose() {
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onCancel)
    },
  }
}
