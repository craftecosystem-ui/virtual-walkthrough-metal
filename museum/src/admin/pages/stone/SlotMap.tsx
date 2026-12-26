import { useState } from 'react'
import { hasPlace } from '../../../metal/content/fit'
import { outline } from '../../../metal/world/outline'
import { groundY, LAYOUT, SLOTS, SLOT_BY_ID, type Slot } from '../../../metal/world/plan'
import type { StonePiece } from '../../../metal/content/types'

const floorOf = (s: Slot) => Math.round(groundY(s.x, s.z, s.y) * 10) / 10
const FLOORS = [...new Set(SLOTS.map(floorOf))].sort((a, b) => a - b).map((y) => {
  const slots = SLOTS.filter((s) => floorOf(s) === y), zones = new Set(slots.map((s) => s.zone)), rooms = LAYOUT.rooms.filter((r) => zones.has(r.zone)).map((r) => ({ id: r.id, o: outline(r.shape) })), box = rooms.map((r) => r.o.box)
  const x0 = Math.min(...box.map((b) => b.x0)) - 3, x1 = Math.max(...box.map((b) => b.x1)) + 3, z0 = Math.min(...box.map((b) => b.z0)) - 3, z1 = Math.max(...box.map((b) => b.z1)) + 3; return { y, slots, rooms, view: `${x0} ${z0} ${x1 - x0} ${z1 - z0}`, wide: x1 - x0 }
})

export function SlotMap({ pieces, current, value, onPick }: { pieces: StonePiece[]; current: string; value: string; onPick: (slot: string) => void }) {
  const shown = pieces.filter((p) => p.visible && !p.held && p.id !== current), by = new Map(shown.map((p) => [p.slot, p])), own = SLOT_BY_ID[value], [y, setY] = useState(own ? floorOf(own) : FLOORS[0]?.y), floor = FLOORS.find((f) => f.y === y); if (!floor) return null
  const u = floor.wide / 100
  return (
    <>
      <p role="group" aria-label="Floor">{FLOORS.map((f) => <button key={f.y} type="button" aria-pressed={f.y === y} onClick={() => setY(f.y)}>{f.y} m</button>)}</p>
      <svg className="stone-map" viewBox={floor.view} role="group" aria-label={`Plan of the floor at ${y} metres, north at the top`}>
        <g className="rooms">{floor.rooms.map((r) => <path key={r.id} d={r.o.d()} />)}</g>
        {floor.slots.map((s) => {
          const o = by.get(s.id), mine = s.id === value, other = !!o && !hasPlace(s.id, shown), label = `${s.id}${other ? `, taken by ${o.title}` : mine ? ', here now' : ', free'}`
          return (
            <g key={s.id} role="button" tabIndex={0} aria-label={label} aria-pressed={mine} className={`slot${mine ? ' mine' : other ? ' taken' : ''}`} onClick={() => onPick(s.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(s.id) } }}>
              <title>{label}</title><circle className="hit" cx={s.x} cy={s.z} r={1.6 * u} /><circle className="dot" cx={s.x} cy={s.z} r={(mine ? 1.2 : 0.8) * u} />
            </g>
          )
        })}
      </svg>
    </>
  )
}
