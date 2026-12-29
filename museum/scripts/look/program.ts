/** Writes the program of the rooms of the Fire as the graphics driver gets it, for a check by a compiler: npx tsx scripts/look/program.ts <folder> */
import fs from 'node:fs'
import * as THREE from 'three'
import { type Cover, type Lighting, roomMaterial } from '../../src/metal/engine/metal'
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true })
const held = { value: null }, one = () => ({ value: null }), cover: Cover = { colour: held, normal: held, orm: held, rm: true, metres: [1, 1], normalScale: 1, tint: [1, 1, 1], rough: 0.5, metal: 1, f0: 0.04, cut: 0, glow: [1, 1, 1], glowAll: null, twoSided: false }
for (const calm of [false, true]) for (const two of [false, true]) for (const molten of [0, 1]) {
  const m = roomMaterial(calm ? { uCalm: one() } : {}, { uFrame: { value: new THREE.Matrix4() }, uBeam: one(), ...(two && { uCap2: one() }) } as unknown as Lighting, held, { ...cover, molten }, held), d = Object.entries(m.defines ?? {}).map(([k, v]) => `#define ${k} ${v}`).join('\n')
  for (const [k, s] of [['vert', m.vertexShader], ['frag', m.fragmentShader]] as const) fs.writeFileSync(`${out}/room-${+calm}${+two}${molten}.${k}`, `#version 300 es\n${d}\n${s.replace(/^\s*#version.*\n/, '')}`)
}
