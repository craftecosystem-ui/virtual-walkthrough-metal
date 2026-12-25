'use client'
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { calm, Choice, Frame, keep, show, useKeys, type GameProps } from '../kit/Frame'
import { act, fromKey, fromPoint, type Act, type Hold } from '../kit/hands'
import * as sound from '../kit/sound'
import { useWords, type Word } from '../kit/words'
import { paintLeaf } from './paint'
import { at, H, hottest, leaf, named, NAMES, polish, quench, shares, TOUCH, W, warm, worthShowing, type Leaf } from './rules'

const TOOLS = ['flame', 'stick'] as const, SIZES = { small: 3, middle: 4, large: 6 } as const
type Size = keyof typeof SIZES
const WIDE = 840, HIGH = 327, STEP = [1 / W, 1 / H] as const, REPEAT = 1 / 12
const hatch = (nm: number) => NAMES.indexOf(named(nm))
export default function Steel({ onDone }: GameProps) {
  const { say } = useWords(), canvas = useRef<HTMLCanvasElement>(null), ring = useRef<HTMLSpanElement>(null), steel = useRef<Leaf | null>(null), hand = useRef<Hold>({ x: 0.5, y: 0.5, down: false, tool: 0 }), resting = useRef(false), arrows = useRef(new Map<string, boolean>())
  const [tool, setTool] = useState(0), [size, setSize] = useState<Size>('middle'), [marks, setMarks] = useState(false), [tell, setTell] = useState(''), [here, setHere] = useState(''), [done, setDone] = useState(false), [ready, setReady] = useState(false), [grey, setGrey] = useState(false), [tilt, setTilt] = useState(0)
  const mine = useCallback(() => (steel.current ??= leaf()), [])
  const draw = useCallback((t: number, part = 1) => show(canvas.current, paintLeaf(mine(), Math.round(WIDE * part), Math.round(HIGH * part), t, marks ? hatch : null)), [marks, mine])
  const look = useCallback(() => {
    const l = mine(), h = hand.current, p = h.x >= 0 && h.x < 1 && h.y >= 0 && h.y < 1 ? at(l, h.x * W, h.y * H) : null
    setHere(p ? say('steel.here', { colour: say(`steel.colour.${p.colour}` as Word), heat: Math.round(p.heat / 5) * 5 }) : say('steel.off')); const s = shares(l); setReady(worthShowing(l)); setGrey(s.some((q) => q.colour === 'grey' && q.share > 0.01))
  }, [mine, say])
  const list = useCallback(() => say('steel.on', { list: shares(mine()).filter((s) => s.share >= 0.01).map((s) => say('steel.part', { colour: say(`steel.colour.${s.colour}` as Word), n: Math.round(s.share * 100) })).join(', ') }), [mine, say])
  const does = useCallback((a: Act) => { const h = (hand.current = act(hand.current, a, TOOLS.length, STEP)); setTool(h.tool); if (ring.current) { ring.current.style.left = `${h.x * 100}%`; ring.current.style.top = `${h.y * 100}%`; ring.current.dataset.down = String(h.down) } }, [])
  useEffect(() => {
    if (done) return
    let raf = 0, last = 0, told = 0, moved = 0, was = ''; const l = mine(); draw(0)
    const run = (t: number) => {
      raf = requestAnimationFrame(run); const dt = Math.min(0.05, last ? (t - last) / 1000 : 0); last = t; if (resting.current) { does({ k: 'up' }); arrows.current.clear(); return }
      if (arrows.current.size && (moved += dt) > REPEAT) { moved = 0; for (const [c, fine] of arrows.current) { const a = fromKey(c, true, fine); if (a) does(a) } }
      const h = hand.current, r = SIZES[size], hot = hottest(l), heating = h.down && h.tool === 0; let change = false
      if (heating || hot > 21) { warm(l, dt, heating ? { x: h.x * W, y: h.y * H, r } : null); change = true }
      if (h.down && h.tool === 1) { if (hot > TOUCH) { if (t - told > 1500) { told = t; setTell(say('steel.hot')) } } else if (polish(l, h.x * W, h.y * H, r * 0.7)) change = true }
      if (change) draw(0)
      const now = `${h.x.toFixed(2)},${h.y.toFixed(2)},${change}`; if (t - told > 300 && (change || now !== was)) { was = now; told = t; look() }
    }
    raf = requestAnimationFrame(run); return () => cancelAnimationFrame(raf)
  }, [done, draw, does, look, mine, say, size])
  const water = useCallback(() => { if (hottest(mine()) > TOUCH) sound.rush(1.6, 5200, 900, 0.3); quench(mine()); draw(0); look(); setTell(`${say('steel.cold')} ${list()}`) }, [draw, list, look, mine, say])
  const finish = () => { does({ k: 'up' }); quench(mine()); setDone(true); setTell(list()); onDone() }
  useEffect(() => {
    if (!done) return; let raf = 0; const t0 = performance.now()
    if (calm()) { draw(tilt); return }
    const run = (t: number) => { const s = (t - t0) / 5200; if (s < 1) draw(tilt + Math.sin(s * 2 * Math.PI) * 0.8, 0.5); else draw(tilt); if (s < 1) raf = requestAnimationFrame(run) }
    raf = requestAnimationFrame(run); return () => cancelAnimationFrame(raf)
  }, [done, draw, tilt])
  useEffect(() => { const f = () => { arrows.current.clear(); does({ k: 'up' }) }; addEventListener('blur', f); return () => removeEventListener('blur', f) }, [does])
  useKeys((code, down, fine) => {
    if (done) return false
    if (down && code === 'KeyW') { water(); return true }
    if (code.startsWith('Arrow')) { if (!down) arrows.current.delete(code); else if (!arrows.current.has(code)) { arrows.current.set(code, fine); const a = fromKey(code, true, fine); if (a) does(a) } return true }
    const a = fromKey(code, down, fine); if (!a) return false; does(a); return true
  })
  const move = (e: PointerEvent<HTMLDivElement>) => does(fromPoint(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect()))
  const lift = () => does({ k: 'up' })
  return (
    <Frame how={say(done ? 'steel.end' : 'steel.how')} tell={tell} know={say('steel.know')} keys={say('steel.keys')} resting={resting}
      bench={done ? <label className="mg-range"><span>{say('steel.turn')}</span><input type="range" min={-1} max={1} step={0.05} value={tilt} onChange={(e) => setTilt(+e.target.value)} /></label> : <>
        <Choice name="tool" label={say('steel.tool')} value={TOOLS[tool]} set={(v) => { does({ k: 'up' }); hand.current = { ...hand.current, tool: TOOLS.indexOf(v) }; setTool(TOOLS.indexOf(v)) }} of={TOOLS.map((v) => ({ v, name: say(`steel.tool.${v}`), note: say(`steel.tool.${v}.does`) }))} />
        <Choice name="size" label={say('steel.size')} value={size} set={setSize} of={(['small', 'middle', 'large'] as const).map((v) => ({ v, name: say(`steel.size.${v}`) }))} />
        <button type="button" className="st-btn mg-wide" onClick={water}>{say('steel.water')}<small>{say('steel.water.does')}</small></button>
        <p className="mg-here">{here}</p><p className="mg-note">{say(grey ? 'steel.grey' : 'steel.order')}</p>
        <label className="mg-tick"><input type="checkbox" checked={marks} onChange={(e) => setMarks(e.target.checked)} />{say('steel.marks')}</label>
      </>}
      foot={done ? <><button type="button" className="st-go" onClick={() => keep(canvas.current, 'feather.png')}>{say('save')}</button><button type="button" className="st-btn" onClick={() => { setTilt(0); setDone(false); setTell('') }}>{say('back')}</button><button type="button" className="st-btn" onClick={() => { steel.current = leaf(); setTilt(0); setDone(false); setTell(''); setReady(false); setGrey(false) }}>{say('again')}</button></>
        : <button type="button" className="st-go" disabled={!ready} onClick={finish}>{say('steel.finish')}</button>}>
      <div className="mg-leaf" data-work={!done || undefined} role={done ? undefined : 'application'} tabIndex={done ? undefined : 0} aria-label={done ? undefined : say('steel.picture')}
        onPointerDown={done ? undefined : (e) => { e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.focus({ preventScroll: true }); move(e); does({ k: 'down' }) }} onPointerMove={done ? undefined : move} onPointerUp={lift} onPointerCancel={lift} onLostPointerCapture={lift}>
        <canvas ref={canvas} className="mg-canvas" role={done ? 'img' : undefined} aria-label={done ? tell : undefined} />
        {!done && <span ref={ring} className="mg-tool" data-tool={TOOLS[tool]} style={{ left: '50%', top: '50%', width: `${((SIZES[size] * (tool ? 1.4 : 2)) / W) * 100}%` }} aria-hidden="true" />}
      </div>
    </Frame>
  )
}
