import { useEffect, useRef, useState, type PointerEvent } from 'react'

const media = window.matchMedia('(prefers-reduced-motion: reduce)')
export const reducedMotion = () => media.matches

/** Rolls a number up or down to its new value. */
export function useCountUp(target: number): number {
  const [value, setValue] = useState(target)
  const shown = useRef(0)
  useEffect(() => {
    if (reducedMotion()) { shown.current = target; setValue(target); return }
    const from = shown.current, start = performance.now()
    let frame = 0
    const step = (now: number) => {
      const t = Math.min((now - start) / 700, 1)
      shown.current = t === 1 ? target : from + (target - from) * (1 - (1 - t) ** 3)
      setValue(t === 1 ? target : Math.round(shown.current))
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    // Background tabs pause animation frames, so make sure the true figure always lands.
    const settle = setTimeout(() => { shown.current = target; setValue(target) }, 900)
    return () => { cancelAnimationFrame(frame); clearTimeout(settle) }
  }, [target])
  return value
}

/** Tilts a card in 3D towards the mouse. Spread onto any element with the `tilt` class. */
export const tilt = {
  onPointerMove(e: PointerEvent<HTMLElement>) {
    if (e.pointerType !== 'mouse' || reducedMotion()) return
    const el = e.currentTarget, box = el.getBoundingClientRect()
    el.style.setProperty('--ry', `${((e.clientX - box.left) / box.width - 0.5) * 9}deg`)
    el.style.setProperty('--rx', `${(0.5 - (e.clientY - box.top) / box.height) * 9}deg`)
  },
  onPointerLeave(e: PointerEvent<HTMLElement>) {
    e.currentTarget.style.setProperty('--ry', '0deg')
    e.currentTarget.style.setProperty('--rx', '0deg')
  },
}
