/** What stands in every page before the museum does: each new museum in it is told, and each loss of the graphics. */
export const listen = () => {
  const tier = (m) => { try { return m?.store.getState().tier ?? '?' } catch { return '?' } }, own = (at, first) => { let now = first; Object.defineProperty(at, '__museum', { configurable: true, enumerable: true, get: () => now, set: (m) => { now = m; tell(m) } }) }, tell = (m) => window.__begun('begun', `quality ${tier(m)}, the page is ${Math.round(performance.now() / 1000)} s old`)
  // the museum is taken away with delete and put there again: what lies on the prototype hears that too
  Object.defineProperty(Window.prototype, '__museum', { configurable: true, get: () => undefined, set(m) { own(this, m); tell(m) } })
  addEventListener('webglcontextlost', (e) => { if (e.target?.isConnected) window.__begun('lost', e.statusMessage || 'no reason given') }, true)
}
/**
 * A museum that begins again by itself comes back to the same place, and a picture taken after that looks right. So nothing hides it here: `wrong` is called and a line is
 * written when the graphics are lost, when the tab breaks, and when a second museum begins without the script having opened a page. Call it before the first goto.
 */
export async function unasked(p, name, wrong, say = console.log) {
  let begun = 0; const red = (what) => { wrong(); say(`WRONG ${name}: ${what}`) }
  await p.exposeFunction('__begun', (what, more) => { if (what === 'lost') red(`the graphics were lost: ${more}`); else if (++begun > 1) red(`the museum began again unasked: ${more}`) })
  await p.evaluateOnNewDocument(listen); p.on('error', (e) => red(`the tab broke: ${String(e.message ?? e).slice(0, 200)}`))
  for (const way of ['goto', 'reload']) { const go = p[way].bind(p); p[way] = (...a) => { begun = 0; return go(...a) } }
}
