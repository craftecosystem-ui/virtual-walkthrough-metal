export type Keys = (e: KeyboardEvent) => boolean | void
export const PRESS = /^(Enter| |Spacebar)$/
/** What a key does while a game is open. A key that presses a button goes on to that button, or one that has to be held would hear nothing until it is let go; every other key stops here, before the museum hears it. */
export function keyIn(e: KeyboardEvent, keys: Keys | undefined, off: boolean) {
  if (e.key === 'Escape') return
  const t = e.target as Partial<HTMLElement> | null, onButton = PRESS.test(e.key) && !!t?.closest?.('button, a, summary'); if (onButton) return
  e.stopPropagation(); if (e.metaKey || e.altKey || e.ctrlKey || /^(INPUT|SELECT|TEXTAREA)$/.test(t?.tagName ?? '')) return
  if (!off && keys?.(e)) e.preventDefault()
}
