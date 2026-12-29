import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import ts from 'typescript'

/** Children of one parent that have the same key. Of two such neighbours React keeps the old one on the page: under a new title the text of the work before stayed. */
function twice(name: string, code: string): string[] {
  const file = ts.createSourceFile(name, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX), out: string[] = []
  const keyOf = (e: ts.JsxOpeningLikeElement) => { const k = e.attributes.properties.find((a) => ts.isJsxAttribute(a) && a.name.getText() === 'key') as ts.JsxAttribute | undefined; return k?.initializer?.getText() }
  /** What may stand in one place of the parent. A list of its own (`map`) has its own keys, and of `a ? b : c` only one is there. */
  const keys = (n: ts.Node): string[] => {
    if (ts.isJsxElement(n)) return [keyOf(n.openingElement)].flatMap((k) => k ?? [])
    if (ts.isJsxSelfClosingElement(n)) return [keyOf(n)].flatMap((k) => k ?? [])
    if (ts.isJsxExpression(n)) return n.expression ? keys(n.expression) : []
    if (ts.isParenthesizedExpression(n)) return keys(n.expression)
    if (ts.isBinaryExpression(n)) return [...new Set([...keys(n.left), ...keys(n.right)])]
    if (ts.isConditionalExpression(n)) return [...new Set([...keys(n.whenTrue), ...keys(n.whenFalse)])]
    return []
  }
  const walk = (n: ts.Node) => {
    if (ts.isJsxElement(n) || ts.isJsxFragment(n)) { const all = n.children.flatMap(keys); for (const k of new Set(all.filter((x, i) => all.indexOf(x) !== i))) out.push(`${name}:${file.getLineAndCharacterOfPosition(n.getStart()).line + 1} ${k}`) }
    ts.forEachChild(n, walk)
  }
  walk(file); return out
}
const pages = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? pages(join(dir, e.name)) : e.name.endsWith('.tsx') ? [join(dir, e.name)] : []))

test('no two parts beside each other have the same key, so that nothing of the work before stays', () => {
  assert.equal(twice('a.tsx', 'const a = <div><A key={p.id} /><p />{on && <B key={p.id} />}</div>').length, 1)
  assert.deepEqual(twice('b.tsx', 'const b = <div><A key={`a-${p.id}`} />{on ? <B key={p.id} /> : <C key={p.id} />}{l.map((p) => <i key={p.id} />)}</div>'), [])
  const all = [...pages('src'), ...pages('app')]
  assert.ok(all.length > 40)
  assert.deepEqual(all.flatMap((f) => twice(f, readFileSync(f, 'utf8'))), [])
})
test('Next, Next, Previous: under each title stands one text, that of its own work', () => {
  const { steps, twice } = JSON.parse(execFileSync(process.execPath, ['--import', 'tsx', 'tests/unit/panel/steps.mjs', 'c19129f7'], { encoding: 'utf8', timeout: 120000, env: { ...process.env, NODE_OPTIONS: '' } })) as { steps: { id: string; title: string; called: string; texts: number; own: boolean; others: string[] }[]; twice: string[] }
  assert.equal(steps.length, 4); assert.equal(new Set(steps.map((s) => s.id)).size, 3); assert.equal(steps[3].id, steps[1].id)
  for (const s of steps) { assert.equal(s.title, s.called); assert.equal(s.texts, 1, `${s.title}: ${s.texts} texts`); assert.ok(s.own, s.title); assert.deepEqual(s.others, [], s.title) }
  assert.deepEqual(twice, [])
})
