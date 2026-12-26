import path from 'node:path'
import fs from 'node:fs'
import sharp from 'sharp'
import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { NodeIO } from '@gltf-transform/core'
import { npy } from './kit.mjs'
import { skinOf } from './names.mjs'

const straight = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
/** What is to be seen from a point in the open air: the lit things of the outside, with the mean colour of their skins, and the sky where nothing stands in the way. */
export async function around(dir) {
  const room = JSON.parse(fs.readFileSync(path.join(dir, 'room.json'), 'utf8')), sky = npy(path.join(dir, 'sky-1.npy')), light = npy(path.join(dir, 'light.npy')), doc = await new NodeIO().read(path.join(dir, 'room.glb')), places = [], uvs = [], of = [], colours = []
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue; const m = new THREE.Matrix4().fromArray(node.getWorldMatrix()), v = new THREE.Vector3()
    for (const p of mesh.listPrimitives()) {
      const name = p.getMaterial().getName(), a = p.getAttribute('POSITION'), l = p.getAttribute('TEXCOORD_1'), ix = p.getIndices().getArray(), q = [], u = [0, 0]; let c = colours.findIndex((x) => x.name === name)
      if (c < 0) { const { skin, at } = skinOf(dir, room.id, name, room.skins[name] ?? {}); let mean = skin.colourFactor?.slice(0, 3) ?? [0.4, 0.36, 0.3]; if (skin.colour) { const { data, info } = await sharp(at(skin.colour)).resize(64, 64, { fit: 'fill' }).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true }); mean = [0, 1, 2].map((k) => { let s = 0; for (let i = k; i < data.length; i += info.channels) s += straight(data[i] / 255); return s / (info.width * info.height) }) } c = colours.push({ name, mean }) - 1 }
      for (const i of ix) { a.getElement(i, q); v.fromArray(q).applyMatrix4(m); places.push(v.x, v.y, v.z); if (l) l.getElement(i, u); uvs.push(u[0], u[1]) } for (let i = 0; i < ix.length / 3; i++) of.push(c)
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(places), 3)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: places.length / 3 }, (_, i) => i), 1)); const tree = new MeshBVH(g, { indirect: true }), ray = new THREE.Ray(), at = new THREE.Vector3(), b = new THREE.Vector3(), t = [0, 1, 2].map(() => new THREE.Vector3())
  const dot = (p, x, y) => { const i = (Math.min(p.h - 1, Math.max(0, Math.floor(y * p.h))) * p.w + Math.min(p.w - 1, Math.max(0, Math.floor(x * p.w)))) * 3; return [p.data[i], p.data[i + 1], p.data[i + 2]] }
  return (eye) => (d, beyond) => {
    ray.origin.fromArray(eye); ray.direction.fromArray(d); const h = tree.raycastFirst(ray, THREE.DoubleSide, beyond)
    if (!h) return dot(sky, 0.5 + Math.atan2(d[0], -d[2]) / (2 * Math.PI), 0.5 + Math.asin(d[1]) / Math.PI)
    const f = h.faceIndex * 3; at.copy(h.point); t.forEach((x, k) => x.fromArray(places, (f + k) * 3)); THREE.Triangle.getBarycoord(at, t[0], t[1], t[2], b); const w = [b.x, b.y, b.z], uv = [0, 1].map((k) => w.reduce((s, x, i) => s + x * uvs[(f + i) * 2 + k], 0)), e = dot(light, uv[0], 1 - uv[1]), m = colours[of[f / 3]].mean
    return e.map((x, k) => x * m[k])
  }
}
