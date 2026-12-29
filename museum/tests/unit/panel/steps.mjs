/**
 * The panel of an open work as React keeps it on the page, stepped from work to work. It runs by itself, beside the tests
 * (`metal-own-keys.test.ts`), because they run with React's server half. The page is a small stand-in with what React asks of it.
 * It prints for every step what stands there, and what React said about parts with one key.
 */
import { registerHooks } from 'node:module'

registerHooks({ load: (url, context, next) => (/\.css(\?|$)/.test(url) ? { format: 'module', source: '', shortCircuit: true } : next(url, context)) })
class Leaf {
  constructor(type, name, page) { Object.assign(this, { nodeType: type, nodeName: name, tagName: name, ownerDocument: page, childNodes: [], parentNode: null, namespaceURI: 'http://www.w3.org/1999/xhtml', data: '', attributes: {}, dataset: {}, offsetWidth: 0, offsetHeight: 0, relList: { supports: () => false }, style: { setProperty() {}, removeProperty() {} } }) }
  get firstChild() { return this.childNodes[0] ?? null }
  get lastChild() { return this.childNodes.at(-1) ?? null }
  get nextSibling() { const l = this.parentNode?.childNodes ?? []; return l[l.indexOf(this) + 1] ?? null }
  removeChild(c) { this.childNodes.splice(this.childNodes.indexOf(c), 1); c.parentNode = null; return c }
  appendChild(c) { return this.insertBefore(c, null) }
  insertBefore(c, b) { c.parentNode?.removeChild(c); this.childNodes.splice(b ? this.childNodes.indexOf(b) : this.childNodes.length, 0, c); c.parentNode = this; return c }
  get textContent() { return this.nodeType === 3 ? this.data : this.childNodes.map((c) => c.textContent).join('') }
  set textContent(t) { this.childNodes = []; if (t) this.appendChild(this.ownerDocument.createTextNode(t)) }
  get nodeValue() { return this.data }
  set nodeValue(t) { this.data = t }
  setAttribute(k, v) { this.attributes[k] = String(v) }
  removeAttribute(k) { delete this.attributes[k] }
  addEventListener() {}
  removeEventListener() {}
  contains() { return false }
  focus() {}
  getRootNode() { return this.ownerDocument }
  all(cls) { return [...(` ${this.className ?? this.attributes.class ?? ''} `.includes(` ${cls} `) ? [this] : []), ...this.childNodes.flatMap((c) => c.all(cls))] }
}
const page = new Leaf(9, '#document', null)
page.createElement = (n) => new Leaf(1, n.toUpperCase(), page)
page.createElementNS = (_, n) => new Leaf(1, n, page)
page.createTextNode = (t) => Object.assign(new Leaf(3, '#text', page), { data: t })
page.body = page.createElement('body'); page.head = page.createElement('head'); page.documentElement = page.createElement('html'); page.defaultView = globalThis; page.activeElement = null
page.querySelector = () => null; page.querySelectorAll = () => []
const quiet = () => {}
Object.assign(globalThis, { window: globalThis, document: page, HTMLElement: Leaf, HTMLIFrameElement: class {}, addEventListener: quiet, removeEventListener: quiet, getSelection: () => null, innerWidth: 1280, innerHeight: 800, location: new URL('https://great-bell.test/'), matchMedia: () => ({ matches: false, addEventListener: quiet, removeEventListener: quiet }), ResizeObserver: class { observe() {} disconnect() {} } })
const said = []
console.error = (...a) => said.push(a.map(String).join(' '))

const { createElement } = await import('react'), { createRoot } = await import('react-dom/client'), { flushSync } = await import('react-dom')
const { get, set } = await import('../../../src/metal/engine/state.ts'), { bundledPieces } = await import('../../../src/metal/content/seed.ts'), { neighbours } = await import('../../../src/metal/ui/session.ts')
const { Inspect } = await import('../../../src/metal/ui/Inspect.tsx'), { openBook } = await import('../../../src/metal/ui/WorkLabel.tsx')
const book = await openBook('en'), root = page.createElement('div'), steps = [], seen = new Set(), pieces = bundledPieces()
/** What the label says of a work. */
const words = (id) => { const w = book.work(id); return [w?.making?.s, w?.text?.s].filter((x) => x?.length > 20) }
const show = async (id) => {
  await new Promise((go) => setImmediate(go))
  flushSync(() => set({ open: id })); flushSync(() => {}); seen.add(id)
  const body = root.all('st-piece__body')[0], says = body.textContent
  steps.push({ id, title: root.all('ui-info__title')[0].textContent, called: pieces.find((p) => p.id === id).title, texts: body.childNodes.filter((c) => c.all('ui-info__facts').length).length, own: words(id).length > 0 && words(id).every((x) => says.split(x).length === 2), others: [...seen].filter((k) => k !== id && words(k).some((x) => says.includes(x))) })
}
set({ pieces, phase: 'walk' })
flushSync(() => createRoot(root).render(createElement(Inspect)))
await show(process.argv[2])
for (const d of [1, 1, 0]) await show(neighbours(get().open)[d].id)
process.stdout.write(JSON.stringify({ steps, twice: said.filter((x) => /same key/.test(x)) }), () => process.exit(0))
