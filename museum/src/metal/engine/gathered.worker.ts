import { DataUtils } from 'three/src/extras/DataUtils.js'
import { gridRows, seenIn } from './gathered'
import type { Question } from './gathering'

self.onmessage = ({ data: { n, beams, box, cell, even, seen, named } }: MessageEvent<Question & { n: number }>) => {
  try {
    const rows = gridRows(DataUtils.toHalfFloat, beams, box, cell, even, named ? seenIn(named) : seen); for (;;) { const r = rows.next(); if (!r.done) continue; (self as unknown as Worker).postMessage({ n, rows: r.value }, [r.value.vector.buffer, r.value.colour.buffer]); return }
  } catch { (self as unknown as Worker).postMessage({ n }) }
}
