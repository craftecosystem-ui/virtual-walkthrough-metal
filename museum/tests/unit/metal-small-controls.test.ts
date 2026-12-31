import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const read = (f: string) => readFileSync(f, 'utf8').replace(/\r/g, ''), ui = (f: string) => read(`src/metal/ui/${f}`)
test('a switch and the row it stands in are 44 px high for a finger', () => {
  const c = ui('a11y.css'), at = c.slice(c.indexOf('@media (pointer: coarse) {\n  .ui-a11y__row')); assert.match(at, /^@media \(pointer: coarse\) \{\n {2}\.ui-a11y__row \{\n {4}min-height: 44px/)
  const high = Number(/\.ui-switch \{[^}]*?\n {2}height: (\d+)px/.exec(c)?.[1]), more = Number(/\.ui-switch::before \{[^}]*inset: -(\d+)px/.exec(at)?.[1]); assert.ok(high - 2 + 2 * more >= 44, `${high} + 2 x ${more}`)
})
test('a QR label is never wider than the window, and in print it keeps its size', () => {
  const [screen, print] = read('app/qr/qr.css').split('@media print'); assert.match(screen, /\.qr-label \{[^}]*width: 100mm;\n {2}max-width: 100%/); assert.match(screen, /\.qr-page--large \.qr-label__code \{\n {2}width: 80mm;\n {2}max-width: 100%;\n {2}height: auto/)
  assert.match(screen, /\.qr-label__text \{\n {2}min-width: 0/); assert.match(print, /\.qr-label \{\n {4}max-width: none/)
})
test('on a phone the words of a QR label stand below its code, and the longest word of a title in Tamil and Malayalam fits one line', () => {
  const css = read('app/qr/qr.css'), at = css.indexOf('@media screen and (max-width: 440px)'), phone = css.slice(at, css.indexOf('@media print')); assert.ok(at > css.indexOf('.qr-page--large .qr-label__title {'), 'after the rules it changes'); assert.match(phone, /\.qr-label \{\n {4}flex-direction: column;/)
  const em = Number(/:lang\(ta\), :lang\(ml\)\) \.qr-label__title \{\n {4}font-size: min\(15pt, calc\(\(100vw - 90px\) \/ ([\d.]+)\)\)/.exec(phone)?.[1]), mm = 96 / 25.4
  // the widest words, with the letters' own widths and before any of them are joined: 16.1 em, in Noto Serif Malayalam
  for (const w of [320, 360, 440]) { const room = w - 2 * 20 - 2 * 0.3 * mm - 2 * 6 * mm, size = Math.min(20, (w - 90) / em); assert.ok(16.1 * size <= room, `${w} px: ${(16.1 * size).toFixed(1)} in ${room.toFixed(1)}`); assert.ok(size >= 14, `${w} px: ${size}`) }
})
test('a headset is offered only to somebody on their feet: while a work is open the button would do nothing', () => {
  assert.match(ui('Hud.tsx'), /\{phase === 'walk' && <button[^>]*aria-label=\{t\('vr\.enter'\)\}/); assert.match(ui('Panel.tsx'), /id: 'headset',[^}]*when: \(n\) => n\.walks/); assert.match(read('src/metal/xr/Headset.tsx'), /return walks && <div/)
})
test('before leaves that are still closed the card of the gong does not say “Step onto it”', () => {
  const c = ui('GongCard.tsx'); assert.match(c, /shut: !aboard && !!gate && THE_GONG\.isOpen\(gate\.id\) && \(current\(\)\?\.house\.pit\.ready \?\? 1\) <= 0\.8/); assert.match(c, /step1 = !aboard && still && at === floor && !shut/)
  assert.match(ui('ride.ts'), /THE_GONG\.isOpen\(from\) && e\.house\.pit\.ready > 0\.8/) // the same bound as for whoever is led onto it
})
test('at the entrance the cover never offers the way to the entrance', () => {
  assert.match(ui('StoneApp.tsx'), /slow && \(canGoBack\(\) \|\| at !== 'link'\) && <button/)
})
test('only a closed gate speaks of a floor: over one of the bells the words are about the museum', () => {
  assert.match(ui('StoneApp.tsx'), /gate = useStone\(\(s\) => !!s\.behind\)/); assert.match(ui('StoneApp.tsx'), /t\(gate \? 'gate\.waits' : 'trouble\.load\.text'\)/)
})
test('the floors of the gong are 44 px high for a finger, and no later rule makes them lower', () => {
  const c = ui('GongCard.css'), steps = [...c.matchAll(/--step: (\d+)px/g)].map((m) => Number(m[1])); assert.deepEqual(steps.slice(-2), [44, 44])
  assert.match(c.slice(c.lastIndexOf('--step: 44px')), /\.gc-stop \{ height: 44px; \}/); assert.match(c, /\.gc-list \{ display: block; flex: 0 1 auto;[^}]*overflow: hidden auto/)
})
