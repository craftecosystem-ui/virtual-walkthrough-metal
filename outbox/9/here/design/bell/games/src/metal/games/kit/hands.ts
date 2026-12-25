export type Act = { k: 'aim'; x: number; y: number } | { k: 'nudge'; x: number; y: number } | { k: 'down' } | { k: 'up' } | { k: 'pick'; by: 1 | -1 } | { k: 'leave' }
const ARROWS: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
export function fromKey(code: string, down: boolean, fine = false): Act | null {
  const a = ARROWS[code]; if (a) return down ? { k: 'nudge', x: a[0] * (fine ? 0.25 : 1), y: a[1] * (fine ? 0.25 : 1) } : null
  if (code === 'Space') return { k: down ? 'down' : 'up' }
  if (down && (code === 'KeyE' || code === 'KeyQ')) return { k: 'pick', by: code === 'KeyE' ? 1 : -1 }
  return null
}
export const fromPoint = (px: number, py: number, box: { left: number; top: number; width: number; height: number }): Act => ({ k: 'aim', x: (px - box.left) / (box.width || 1), y: (py - box.top) / (box.height || 1) })
export interface Pad { trigger: boolean; squeeze: boolean; x: number; y: number }
export const REST: Pad = { trigger: false, squeeze: false, x: 0, y: 0 }
export function fromPad(was: Pad, now: Pad, hit: { x: number; y: number } | null, dt: number): Act[] {
  const out: Act[] = []; if (now.squeeze && !was.squeeze) return [{ k: 'up' }, { k: 'leave' }]
  if (hit) out.push({ k: 'aim', ...hit }); else if (Math.hypot(now.x, now.y) > 0.2) out.push({ k: 'nudge', x: now.x * dt * 12, y: now.y * dt * 12 })
  if (now.trigger !== was.trigger) out.push({ k: now.trigger ? 'down' : 'up' })
  if (hit && Math.abs(now.x) > 0.7 && Math.abs(was.x) <= 0.7) out.push({ k: 'pick', by: now.x > 0 ? 1 : -1 })
  return out
}
export interface Hold { x: number; y: number; down: boolean; tool: number }
export function act(h: Hold, a: Act, tools: number, step: readonly [number, number]): Hold {
  const in01 = (v: number) => Math.min(1, Math.max(0, v))
  switch (a.k) {
    case 'aim': return { ...h, x: a.x, y: a.y }
    case 'nudge': return { ...h, x: in01(h.x + a.x * step[0]), y: in01(h.y + a.y * step[1]) }
    case 'down': return { ...h, down: true }
    case 'up': case 'leave': return h.down ? { ...h, down: false } : h
    case 'pick': return { ...h, down: false, tool: (h.tool + a.by + tools) % tools }
  }
}
