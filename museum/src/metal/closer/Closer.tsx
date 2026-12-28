'use client'
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Raycaster, Vector2, Vector3 } from 'three'
import { useStone } from '../engine/state'
import { figured, tr, useT } from '../i18n'
import { coarse } from '../ui/Hud'
import { Keys } from '../ui/Frame'
import { IconClose, IconMinus, IconReset } from '../ui/icons'
import { IconPlus, IconTurn } from '../ui/stoneIcons'
import { current, detailComing, setPage } from '../ui/session'
import { about, bar, offset, perCentimetre, slid, written, type Part } from './scale'

const START: Part = { z: 2.2, x: 0.5, y: 0.5 }, WHOLE: Part = { z: 1, x: 0.5, y: 0.5 }, STEP = 1.5
const ray = new Raycaster(), MID = new Vector2(0, 0), look = new Vector3()
function depthOf(id: string): number {
  const e = current(), q = e?.stood(id), o = q && (q.far ?? q.near ?? q.full); if (!e || !o) return 0
  o.updateWorldMatrix(true, true); ray.setFromCamera(MID, e.camera); const hit = ray.intersectObject(o, true)[0]; return hit ? hit.point.sub(e.camera.position).dot(e.camera.getWorldDirection(look)) : 0
}

export function Closer() {
  const w = useT(), { t } = w, id = useStone((s) => s.open), p = useStone((s) => s.pieces.find((x) => x.id === s.open)), still = useStone((s) => s.still)
  const want = useRef<Part>(START), now = useRef<Part>(WHOLE), ruler = useRef<HTMLDivElement>(null), label = useRef<HTMLSpanElement>(null), times = useRef<HTMLSpanElement>(null), shut = useRef<HTMLButtonElement>(null)
  const [hint, setHint] = useState(true), [touch] = useState(coarse), [coming, setComing] = useState(false), fingers = useRef(new Map<number, { x: number; y: number }>())
  const close = () => setPage({ closer: false }), move = (f: (p: Part) => Part) => { want.current = f(want.current); setHint(false) }

  useEffect(() => { shut.current?.focus({ preventScroll: true }); const k = setTimeout(() => setHint(false), 7000); return () => clearTimeout(k) }, [])
  useEffect(() => { if (!id) return; const f = () => setComing(detailComing(id)), k = setInterval(f, 300); f(); return () => clearInterval(k) }, [id])
  useEffect(() => {
    const e = current(); if (!e || !p) return
    let raf = 0, last = performance.now(), felt = 0, depth = 0
    const tick = (at: number) => {
      raf = requestAnimationFrame(tick); const dt = Math.min(0.1, (at - last) / 1000), a = now.current, b = want.current, k = still ? 1 : 1 - Math.exp(-dt * 9), W = innerWidth, H = innerHeight; last = at
      const z = a.z * Math.pow(b.z / a.z, k); now.current = { z, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; e.camera.setViewOffset(...offset(now.current, W, H)); e.camera.updateMatrixWorld()
      if (at - felt > 200) { felt = at; depth = depthOf(p.id) }
      if (times.current) times.current.textContent = `${z.toLocaleString(figured(tr().lang), { maximumFractionDigits: 1, minimumFractionDigits: 1 })}×`
      const per = perCentimetre({ fov: e.camera.fov, tall: H, z, depth, height: p.height, real: p.real }), b2 = per && bar(per, Math.min(190, W * 0.3)), r = ruler.current
      if (r) { r.style.visibility = b2 ? '' : 'hidden'; if (b2) { r.style.width = `${b2.px.toFixed(1)}px`; if (label.current) label.current.textContent = written(b2.cm, figured(tr().lang)) } }
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); e.camera.clearViewOffset() }
  }, [p, still])
  useEffect(() => {
    const f = (ev: KeyboardEvent) => {
      if (ev.key === 'Tab' || ev.ctrlKey || ev.metaKey || ev.altKey) return
      const k = ev.key.toLowerCase(), by = ({ arrowleft: [1, 0], a: [1, 0], arrowright: [-1, 0], d: [-1, 0], arrowup: [0, 1], w: [0, 1], arrowdown: [0, -1], s: [0, -1] } as Record<string, [number, number]>)[k]
      if ((k === 'enter' || k === ' ') && (ev.target as Element).closest?.('button')) { ev.stopPropagation(); return }
      if (k === 'f') return
      ev.stopPropagation(); let mine = true
      if (k === 'escape' || k === 'c') close(); else if (k === '+' || k === '=') move((q) => about(q, STEP)); else if (k === '-') move((q) => about(q, 1 / STEP)); else if (k === '0' || k === 'home') move(() => START)
      else if (by && ev.shiftKey && by[0]) current()?.orbit(-by[0] * 0.12, 0); else if (by) move((q) => slid(q, by[0] * 0.15, by[1] * 0.15)); else mine = false
      if (mine) ev.preventDefault()
    }
    addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true)
  }, [])
  const stage = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = stage.current!, f = (ev: WheelEvent) => { ev.preventDefault(); const d = Math.max(-120, Math.min(120, ev.deltaMode ? ev.deltaY * 30 : ev.deltaY)); move((q) => about(q, Math.exp(-d * (ev.ctrlKey ? 0.01 : 0.002)), ev.clientX / innerWidth, ev.clientY / innerHeight)) }
    el.addEventListener('wheel', f, { passive: false }); return () => el.removeEventListener('wheel', f)
  }, [])
  const down = (ev: ReactPointerEvent) => { ev.currentTarget.setPointerCapture(ev.pointerId); fingers.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY }) }
  const drag = (ev: ReactPointerEvent) => {
    const all = fingers.current, f = all.get(ev.pointerId), W = innerWidth, H = innerHeight; if (!f) { current()?.lamp(((ev.clientX / W) * 2 - 1) * 0.95, (1 - (ev.clientY / H) * 2) * 0.95); return }
    const other = [...all].find(([k]) => k !== ev.pointerId)?.[1], dx = ev.clientX - f.x, dy = ev.clientY - f.y
    if (other) { const was = Math.hypot(f.x - other.x, f.y - other.y), is = Math.hypot(ev.clientX - other.x, ev.clientY - other.y); move((q) => slid(about(q, is / Math.max(1, was), (ev.clientX + other.x) / 2 / W, (ev.clientY + other.y) / 2 / H), dx / 2 / W, dy / 2 / H)) } else if (dx || dy) move((q) => slid(q, dx / W, dy / H))
    f.x = ev.clientX; f.y = ev.clientY; now.current = { ...now.current, x: want.current.x, y: want.current.y }
  }
  const up = (ev: ReactPointerEvent) => { fingers.current.delete(ev.pointerId) }
  if (!p) return null
  return (
    <div className="st-closer" role="dialog" aria-modal="true" aria-label={t('closer.of', { title: w.work(p).title })}>
      <div ref={stage} className="st-closer__stage" onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up} onDoubleClick={(ev) => move((q) => about(q, 2, ev.clientX / innerWidth, ev.clientY / innerHeight))} />
      <header className="st-closer__head ui-panel"><div><div className="ui-kicker">{t('closer.title')}</div><h2 lang={w.reads(p.title)}>{w.work(p).title}</h2><p role="status">{coming && t('work.loading')}</p></div>
        <button ref={shut} type="button" className="ui-icon-btn" aria-label={t('closer.close')} data-tip={`${t('closer.close')} · Esc`} onClick={close}><IconClose /></button></header>
      <div className="st-closer__foot">
        <div className="st-closer__rule">{p.real ? <div ref={ruler} role="img" aria-label={t('closer.measure')}><span ref={label} /></div> : <p>{t('closer.unknown')}</p>}</div>
        <p className={`st-closer__hint ui-panel${hint ? ' is-on' : ''}`} aria-hidden={!hint || undefined}><Keys text={t(touch ? 'closer.hint.touch' : 'closer.hint.desk')} /></p>
        <div className="st-closer__tools ui-panel" role="toolbar" aria-label={t('closer.tools')}>
          <button type="button" className="ui-icon-btn" aria-label={t('lamp.turnLeft')} data-tip={t('lamp.turnLeft')} onClick={() => current()?.orbit(-0.2, 0)}><IconTurn left /></button>
          <button type="button" className="ui-icon-btn" aria-label={t('lamp.turnRight')} data-tip={t('lamp.turnRight')} onClick={() => current()?.orbit(0.2, 0)}><IconTurn /></button>
          <span className="ui-hud__sep" aria-hidden="true" />
          <button type="button" className="ui-icon-btn" aria-label={t('lamp.further')} data-tip={`${t('lamp.further')} · −`} onClick={() => move((q) => about(q, 1 / STEP))}><IconMinus /></button>
          <span ref={times} className="st-closer__times" />
          <button type="button" className="ui-icon-btn" aria-label={t('lamp.nearer')} data-tip={`${t('lamp.nearer')} · +`} onClick={() => move((q) => about(q, STEP))}><IconPlus /></button>
          <button type="button" className="ui-icon-btn" aria-label={t('closer.reset')} data-tip={`${t('closer.reset')} · 0`} onClick={() => move(() => START)}><IconReset /></button>
        </div>
      </div>
    </div>
  )
}
