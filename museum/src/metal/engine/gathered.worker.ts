import './inworker'
import * as THREE from 'three'
import { gridOf } from './beams'
import { lists } from './cells'
import type { Question, Told } from './gathering'

const page = self as unknown as { onmessage: (e: MessageEvent<Question>) => void; postMessage(a: Told, give?: Transferable[]): void }
page.onmessage = ({ data: { n, beams, min, max, cell, even, cells } }) => {
  try {
    const { vector, colour, low, per } = gridOf(beams, new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max)), cell, even, cells ? lists(cells) : null), v = vector.image as unknown as { data: Uint16Array<ArrayBuffer>; width: number; height: number; depth: number }, c = (colour.image as unknown as { data: Uint8Array<ArrayBuffer> }).data
    page.postMessage({ n, made: { vector: v.data, colour: c, size: [v.width, v.height, v.depth], low: low.toArray(), per: per.toArray() } }, [v.data.buffer, c.buffer])
  } catch { page.postMessage({ n }) }
}
page.postMessage({ up: true })
