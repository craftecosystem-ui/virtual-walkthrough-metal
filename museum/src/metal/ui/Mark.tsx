'use client'
import { useEffect, useRef, useState } from 'react'
import { PLAN } from '../world/plan'
import { drawMark, halves, POSE, REACH } from './markShape'
import './Mark.css'

const SWING = [[36, 47], [40, 37], [-54, 29]]
export function Mark({ turning = false }: { turning?: boolean }) {
  const box = useRef<SVGSVGElement>(null), [drawn] = useState(() => { const { defs, body } = drawMark(PLAN, 'large', 'mk'); return { __html: `<defs>${defs}</defs>${body}` } })
  useEffect(() => {
    const el = box.current; if (!turning || !el) return
    const at = (k: string) => el.querySelector(`#mk-${k}`)!, rings = POSE.large.map((q, i) => ({ ...q, orbit: PLAN.orbits.find((o) => o.id === q.id)!, by: SWING[i][0], every: SWING[i][1], front: at(`f${i}`), back: at(`k${i}`), near: at(`lf${i}`), far: at(`lk${i}`), gleam: at(`s${i}`), dark: at(`lk${i}`).lastElementChild! }))
    let age = 0, last = performance.now(), frame = 0
    const to = (e: Element, [x, y]: number[]) => { e.setAttribute('x2', `${x}`); e.setAttribute('y2', `${y}`) }
    const turn = (now: number) => {
      age += Math.max(0, Math.min(50, now - last)) / 1000; last = now
      for (const r of rings) { const h = halves(r.orbit, r.tilt + (r.by * (1 - Math.cos((2 * Math.PI * age) / r.every))) / 2, r.metal); r.front.setAttribute('d', h.front); r.back.setAttribute('d', h.back); to(r.near, h.near); to(r.far, h.far); to(r.gleam, h.end); r.gleam.setAttribute('x1', `${-h.end[0]}`); r.gleam.setAttribute('y1', `${-h.end[1]}`); r.dark.setAttribute('stop-color', h.dark) }
      frame = requestAnimationFrame(turn)
    }
    frame = requestAnimationFrame(turn); return () => cancelAnimationFrame(frame)
  }, [turning])
  return <svg ref={box} className="mk" viewBox={`${-REACH.large} ${-REACH.large} ${2 * REACH.large} ${2 * REACH.large}`} aria-hidden="true" focusable="false" dangerouslySetInnerHTML={drawn} />
}
