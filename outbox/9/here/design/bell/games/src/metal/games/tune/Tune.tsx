'use client'
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { calm, Choice, Frame, keep, show, useKeys, type GameProps } from '../kit/Frame'
import { fromPoint } from '../kit/hands'
import * as sound from '../kit/sound'
import { useWords, type Word } from '../kit/words'
import { heightAt, paintBell, strokeAt } from './bell'
import { apart, beats, BELLS, canCut, cast, cut, FULL, hertz, hint, shavings, stateOf, STROKES, THIN, TONES, TRUE, wantedHertz, type Bell, type Stroke, type Tone } from './rules'
import { hop, paintSand, strew } from './sand'

const place = (v: number) => `${50 + Math.max(-48, Math.min(48, v * 1.1))}%`, signed = (v: number) => `${v > 0 ? '+' : ''}${Math.round(v)}`.replace('-', '−')
const SIZE = 640, HOPS = 160
const all = (b: Bell) => TONES.map((_, i) => hertz(b, i))
export default function Tune({ onDone }: GameProps) {
  const { say } = useWords(), [which, setWhich] = useState(0), [bell, setBell] = useState(() => cast(BELLS[0])), [aim, setAim] = useState<Stroke>('whole'), [tell, setTell] = useState(''), [much, setMuch] = useState<'full' | 'thin'>('full'), [ring, setRing] = useState(false), canvas = useRef<HTMLCanvasElement>(null)
  const deep = much === 'full' ? FULL : THIN, can = canCut(bell, aim, deep), state = useMemo(() => stateOf(bell), [bell]), off = apart(bell), then = apart(can ? cut(bell, aim, deep) : bell), most = then.reduce((m, v, i) => (Math.abs(v - off[i]) > Math.abs(then[m] - off[m]) ? i : m), 0), tone = (t: Tone) => say(`tune.tone.${t}` as Word)
  useEffect(() => { if (!ring) show(canvas.current, paintBell(bell, SIZE, SIZE, aim)) }, [bell, aim, ring])
  const strike = useCallback(() => { sound.bell(all(bell)); setTell(say('tune.struck')) }, [bell, say])
  const take = () => {
    if (ring) return; if (!can) { setTell(say('tune.none')); return }
    const b = cut(bell, aim, deep), d = apart(b), i = d.reduce((m, v, k) => (Math.abs(v) > Math.abs(d[m]) ? k : m), 0); setBell(b); sound.rush(0.7, 2600, 3400, 0.14)
    setTell(say('tune.taken', { place: say(`tune.stroke.${aim}` as Word), tone: tone(TONES[i]), n: Math.round(Math.abs(d[i])) }))
  }
  const listen = (i: number) => { sound.pair(hertz(bell, i), wantedHertz(bell, i)); const n = beats(bell, i), k = Math.round(n * 10) / 10; setTell(say(k === 0 ? 'tune.still' : n > 8 ? 'tune.fast' : 'tune.beats', { tone: tone(TONES[i]), n: k })) }
  const fresh = (n: number) => { sound.quiet(); setWhich(n); setBell(cast(BELLS[n])); setRing(false); setTell('') }
  const finish = () => { setRing(true); sound.bell(all(bell)); setTell(say('tune.end', { kg: Math.round(shavings(bell) / 100) / 10 })); onDone() }
  useKeys((code, down) => {
    if (code === 'Space') { if (down) take(); return true }
    if (!down) return false
    if (code === 'ArrowUp' || code === 'ArrowDown') { setAim(STROKES[(STROKES.indexOf(aim) + (code === 'ArrowUp' ? 1 : -1) + STROKES.length) % STROKES.length]); return true }
    if (code === 'KeyB') { strike(); return true }
    const n = /^(?:Digit|Numpad)([1-5])$/.exec(code); if (n) { listen(+n[1] - 1); return true } return false
  })
  const point = (e: PointerEvent<HTMLCanvasElement>) => { const a = fromPoint(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect()); if (a.k === 'aim') setAim(strokeAt(heightAt(a.y))) }
  const low = off.some((v) => v < -TRUE)
  return (
    <Frame how={say(ring ? 'done' : 'tune.how')} tell={tell} know={say('tune.know')} keys={say('tune.keys')}
      bench={ring ? null : <>
        <Choice name="stroke" label={say('tune.where')} value={aim} set={setAim} of={[...STROKES].reverse().map((k) => ({ v: k, name: say(`tune.stroke.${k}` as Word), note: say(`tune.stroke.${k}.does` as Word) }))} />
        <Choice name="much" label={say('tune.much')} value={much} set={setMuch} of={(['full', 'thin'] as const).map((v) => ({ v, name: say(`tune.much.${v}`) }))} />
        <p className="mg-here">{can ? say('tune.before', { tone: tone(TONES[most]), a: signed(off[most]), b: signed(then[most]) }) : say('tune.none')}</p>
        <button type="button" className="st-go mg-wide" disabled={!can} onClick={take}>{say('tune.take')}</button>
        <h3 id="mg-tones">{say('tune.tones')}</h3>
        <ul className="mg-tones" aria-labelledby="mg-tones">{TONES.map((k, i) => { const v = off[i], ok = Math.abs(v) <= TRUE, n = Math.round(Math.abs(v)); return (
          <li key={k}><button type="button" aria-label={`${say('tune.listen', { tone: tone(k) })}. ${say(ok ? 'tune.true' : v > 0 ? 'tune.high' : 'tune.low', { n })}`} onClick={() => listen(i)}><b>{tone(k)}</b><i aria-hidden="true" data-true={ok || undefined}><u style={{ left: place(then[i]) }} /><s style={{ left: place(v) }} /></i><small>{i === 4 ? say('tune.measure') : say(ok ? 'tune.true' : v > 0 ? 'tune.high' : 'tune.low', { n })}</small></button></li>) })}</ul>
        {low && state !== 'thin' && <p className="mg-note">{say('tune.low.why')}</p>}{state === 'thin' && <p className="mg-note">{say('tune.thin')}</p>}
      </>}
      foot={ring ? <><button type="button" className="st-go" onClick={() => fresh((which + 1) % BELLS.length)}>{say('tune.next')}</button><button type="button" className="st-btn" onClick={() => { sound.quiet(); setRing(false); setTell('') }}>{say('back')}</button><button type="button" className="st-btn" onClick={() => keep(canvas.current, 'sand.png')}>{say('save')}</button></>
        : <>{state === 'true' && <button type="button" className="st-go" onClick={finish}>{say('tune.ring')}</button>}<button type="button" className="st-btn" onClick={strike}>{say('tune.strike')}</button>{state === 'tune' && <button type="button" className="st-btn" onClick={() => { const next = hint(bell); if (next) { setAim(next); setTell(say(`tune.hint.${next}` as Word)) } }}>{say('ask')}</button>}<button type="button" className="st-btn" onClick={() => fresh(which)}>{say('tune.melt')}</button></>}>
      {ring ? <Sand bell={bell} canvas={canvas} /> : <canvas ref={canvas} className="mg-canvas mg-canvas--square" role="img" aria-label={say('tune.picture')} onPointerDown={point} />}
    </Frame>
  )
}
function Sand({ bell, canvas }: { bell: Bell; canvas: React.RefObject<HTMLCanvasElement | null> }) {
  const { say } = useWords(), [n, setN] = useState(0), grains = useRef<ReturnType<typeof strew> | null>(null)
  useEffect(() => {
    const g = (grains.current ??= strew(14000)); let k = 0, raf = 0
    if (calm()) { for (; k < HOPS; k++) hop(g, n, k); show(canvas.current, paintSand(g, 420)); return }
    const run = () => { hop(g, n, k, 1 - (0.6 * k) / HOPS); if (k % 2 === 0) show(canvas.current, paintSand(g, 420)); if (++k < HOPS) raf = requestAnimationFrame(run) }
    raf = requestAnimationFrame(run); return () => cancelAnimationFrame(raf)
  }, [n, canvas])
  const text = say('tune.sand', { tone: say(`tune.tone.${TONES[n]}` as Word) })
  return <figure className="mg-end"><canvas ref={canvas} className="mg-canvas mg-canvas--square" role="img" aria-label={text} /><figcaption>{text}</figcaption><button type="button" className="st-btn" onClick={() => { const m = (n + 1) % TONES.length; setN(m); sound.pair(hertz(bell, m), hertz(bell, m), 6) }}>{say('tune.sand.next')}</button></figure>
}
