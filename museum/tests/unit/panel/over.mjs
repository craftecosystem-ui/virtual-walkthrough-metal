/** The panels over an open work, with the session as it is and a stand-in for the engine. It runs by itself, beside the tests (`metal-panels.test.ts`), because they run with React's server half. */
import { registerHooks } from 'node:module'

registerHooks({ load: (url, context, next) => (/\.css(\?|$)/.test(url) ? { format: 'module', source: '', shortCircuit: true } : next(url, context)) })
globalThis.location = { search: '', hash: '' } // the plain address of the museum, which `attach` reads for a link to a place
const { get, set } = await import('../../../src/metal/engine/state.ts'), { attach, getPage, setPage } = await import('../../../src/metal/ui/session.ts'), { spendTap } = await import('../../../src/metal/ui/tap.ts')
const visitor = { onBeside() {} }, now = () => [getPage().sheet, get().open], out = {}
attach({ visitor, film: { update() {}, playing: false }, closePiece() { set({ open: null, phase: 'walk' }) } })
for (const sheet of ['menu', 'passport', 'works', 'book']) {
  const page = new EventTarget(), l = (out[sheet] = [])
  set({ phase: 'walk', open: null }); setPage({ sheet }); set({ phase: 'inspect', open: 'a' }); l.push(now())
  setPage({ sheet }); l.push(now()); visitor.onBeside(); l.push(now())
  spendTap(page); visitor.onBeside(); l.push(now()); page.dispatchEvent(new Event('pointerup')); visitor.onBeside(); l.push(now())
}
console.log(JSON.stringify(out)); process.exit(0)
