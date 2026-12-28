'use client'
import { useEffect, useState } from 'react'
import { onMoment } from '../engine/events'
import { useStone } from '../engine/state'
import { useT, type Key } from '../i18n'
import { added, ofHour, ofMoment, ofRoom, type Heard as What, type Line } from '../sound/captions'
import { onStamp } from './passport'
import { usePage } from './Hud'

export function Heard() {
  const [lines, setLines] = useState<Line[]>([]), { t } = useT(), { aloft } = usePage(), zone = useStone((s) => s.zone), hour = useStone((s) => s.hour), walking = useStone((s) => s.phase === 'walk') && !aloft
  useEffect(() => {
    const say = (w: What | null) => { if (w) setLines((l) => added(l, w, performance.now())) }, off = [onMoment((m) => say(ofMoment(m))), onStamp(() => say('find'))]
    return () => off.forEach((f) => f())
  }, [])
  useEffect(() => { if (!walking) return; const k = setTimeout(() => setLines((l) => [...ofRoom(zone), ...ofHour(zone, hour)].reduce((a, w) => added(a, w, performance.now()), l)), 700); return () => clearTimeout(k) }, [zone, hour, walking])
  useEffect(() => { if (!lines.length) return; const k = setTimeout(() => setLines((l) => l.filter((q) => q.until > performance.now())), Math.max(30, Math.min(...lines.map((l) => l.until)) - performance.now() + 20)); return () => clearTimeout(k) }, [lines])
  return <div className="st-heard" role="status">{lines.map((l) => <p key={l.what}>[{t(`heard.${l.what}` as Key)}]</p>)}</div>
}
