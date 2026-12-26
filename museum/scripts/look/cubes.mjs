/**
 * The way of src/metal/engine/cubes.ts in a browser: a packed cube of noise is unpacked, every point of every face and step is read, and a sum of all of it is told, which has to be the
 * same on every machine. Where a packed cube can be had (not on a Mac), every point is also compared with what the chip itself reads from it.
 *   node scripts/look/cubes.mjs
 */
import { build } from 'esbuild'
import fs from 'node:fs'
import pp from 'puppeteer-core'

const mac = process.platform === 'darwin', page = `
import * as THREE from 'three'
import { chipOf, noPackedCubes, packedCube, Unpacker } from './src/metal/engine/cubes'
window.go = async (side) => {
  const gl = new THREE.WebGLRenderer(), g = gl.getContext(), chip = chipOf(g); let n = 7; if (!g.getExtension('EXT_texture_compression_bptc') || !g.getExtension('EXT_color_buffer_float')) return { chip, no: 'the chip has no BC6H' }
  const steps = Math.floor(Math.log2(side)) + 1, faces = Array.from({ length: 6 }, () => ({ width: side, height: side, mipmaps: Array.from({ length: steps }, (_, k) => { const s = Math.max(1, side >> k), data = new Uint8Array(Math.ceil(s / 4) ** 2 * 16); for (let i = 0; i < data.length; i++) { n = (n * 48271) % 2147483647; data[i] = n & 255 } return { data, width: s, height: s } }) }))
  const make = () => { const t = new THREE.CompressedCubeTexture(faces.map((f) => ({ ...f, mipmaps: [...f.mipmaps] })), THREE.RGB_BPTC_UNSIGNED_Format, THREE.HalfFloatType); t.minFilter = THREE.NearestMipmapNearestFilter; t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t }, from = make(); if (!packedCube(from)) return { chip, no: 'not a packed cube' }
  const t0 = performance.now(), u = new Unpacker(gl), t = u.cube(from); g.finish(); const ms = Math.round(performance.now() - t0), safe = noPackedCubes(chip), packed = safe ? null : make()
  const read = (cube) => {
    const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, uniforms: { t: { value: cube }, f: { value: 0 }, k: { value: 0 }, s: { value: 1 } }, vertexShader: 'in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp float;precision highp samplerCube;uniform samplerCube t;uniform int f;uniform float k,s;out vec4 o;void main(){vec2 p=gl_FragCoord.xy/s*2.-1.;vec3 d=f==0?vec3(1,-p.y,-p.x):f==1?vec3(-1,-p.y,p.x):f==2?vec3(p.x,1,p.y):f==3?vec3(p.x,-1,-p.y):f==4?vec3(p.x,-p.y,1):vec3(-p.x,-p.y,-1);o=textureLod(t,d,k);}' })
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const q = new THREE.Mesh(b, m), S = new THREE.Scene(), C = new THREE.Camera(); q.frustumCulled = false; S.add(q); const out = []
    for (let f = 0; f < 6; f++) for (let k = 0; k < steps; k++) { const s = Math.max(1, side >> k), r = new THREE.WebGLRenderTarget(s, s, { type: THREE.FloatType, depthBuffer: false }); m.uniforms.f.value = f; m.uniforms.k.value = k; m.uniforms.s.value = s; gl.setRenderTarget(r); gl.render(S, C); const px = new Float32Array(s * s * 4); gl.readRenderTargetPixels(r, 0, 0, s, s, px); out.push(px); r.dispose() } return out
  }
  const a = read(t); let sum = 0, lit = 0, off = 0, most = 0; for (const px of a) for (let i = 0; i < px.length; i++) { sum = (Math.imul(sum, 31) + Math.round(px[i] * 256)) | 0; if (i % 4 < 3 && px[i]) lit++ }
  if (packed) { const b = read(packed); a.forEach((px, i) => px.forEach((v, j) => { const d = Math.abs(v - b[i][j]); if (d) { off++; most = Math.max(most, d) } })) }
  await new Promise((f) => setTimeout(f, 1500)); return { chip, side, ms, points: a.reduce((s, p) => s + p.length / 4, 0), lit, sum, ...(packed && { differ: off, most }), error: g.getError(), lost: g.isContextLost() }
}`
const { outputFiles } = await build({ stdin: { contents: page, resolveDir: process.cwd(), loader: 'js' }, bundle: true, write: false, format: 'iife', target: 'es2022' })
const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--ignore-gpu-blocklist', ...(mac ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])] }); let bad = false
try { for (const side of [64, 512]) { const p = await b.newPage(); p.on('pageerror', (e) => console.log(String(e))); await p.addScriptTag({ content: outputFiles[0].text }); const r = await p.evaluate((s) => window.go(s), side), line = JSON.stringify(r); console.log(line); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line}\n\n`); if (r.no || r.lost || r.error || !r.lit || r.differ) bad = true; await p.close() } } finally { await b.close() }
if (bad) process.exitCode = 1
