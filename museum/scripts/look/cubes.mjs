/**
 * The way of src/metal/engine/cubes.ts in a browser: a packed cube of noise is handed over by three.js, every point of every face and step is read, and a sum of all of it is told, which
 * has to be the same on every machine. Off a Mac the cube is handed over in both ways, and every point is compared.
 *   node scripts/look/cubes.mjs
 */
import { build } from 'esbuild'
import fs from 'node:fs'
import pp from 'puppeteer-core'

/* what Linux reads from cubes that were handed over in the usual way */
const SUMS = { 64: 2042365277, 512: -1112144259 }, mac = process.platform === 'darwin', page = `
import * as THREE from 'three'
import { chipOf, cubesByBuffer, giveByBuffer } from './src/metal/engine/cubes'
window.go = async (side, form) => {
  const gl = new THREE.WebGLRenderer(), g = gl.getContext(), chip = chipOf(g); let n = 7; const astc = form === 'astc'; if (!g.getExtension(astc ? 'WEBGL_compressed_texture_astc' : 'EXT_texture_compression_bptc') || !g.getExtension('EXT_color_buffer_float')) return { chip, side, form, no: 'the chip does not know this form' }
  const steps = Math.floor(Math.log2(side)) + 1, faces = Array.from({ length: 6 }, () => ({ width: side, height: side, mipmaps: Array.from({ length: steps }, (_, k) => { const s = Math.max(1, side >> k), data = new Uint8Array(Math.ceil(s / 4) ** 2 * 16); for (let i = 0; i < data.length; i++) { n = (n * 48271) % 2147483647; data[i] = n & 255 } return { data, width: s, height: s } }) }))
  const kind = astc ? [THREE.RGBA_ASTC_4x4_Format, THREE.UnsignedByteType] : [THREE.RGB_BPTC_UNSIGNED_Format, THREE.HalfFloatType]
  const make = (from = 0) => { const t = new THREE.CompressedCubeTexture(faces.map((f) => ({ ...f, width: side >> from, height: side >> from, mipmaps: f.mipmaps.slice(from) })), ...kind); t.minFilter = THREE.NearestMipmapNearestFilter; t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t }
  const plain = cubesByBuffer(chip) ? null : make(); if (plain) gl.initTexture(plain)
  const t0 = performance.now(); giveByBuffer(g); const t = make(); gl.initTexture(t); g.finish(); const ms = Math.round(performance.now() - t0)
  /* one sum over every point of every face and step, as the shader of a room would read them */
  const read = (cube, from = 0) => {
    const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, uniforms: { t: { value: cube }, f: { value: 0 }, k: { value: 0 }, s: { value: 1 } }, vertexShader: 'in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp float;precision highp samplerCube;uniform samplerCube t;uniform int f;uniform float k,s;out vec4 o;void main(){vec2 p=gl_FragCoord.xy/s*2.-1.;vec3 d=f==0?vec3(1,-p.y,-p.x):f==1?vec3(-1,-p.y,p.x):f==2?vec3(p.x,1,p.y):f==3?vec3(p.x,-1,-p.y):f==4?vec3(p.x,-p.y,1):vec3(-p.x,-p.y,-1);o=textureLod(t,d,k);}' })
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const q = new THREE.Mesh(b, m), S = new THREE.Scene(), C = new THREE.Camera(); q.frustumCulled = false; S.add(q); let sum = 0, lit = 0, points = 0
    for (let f = 0; f < 6; f++) for (let k = 0; k < steps - from; k++) { const s = Math.max(1, side >> (k + from)), r = new THREE.WebGLRenderTarget(s, s, { type: THREE.FloatType, depthBuffer: false }); m.uniforms.f.value = f; m.uniforms.k.value = k; m.uniforms.s.value = s; gl.setRenderTarget(r); gl.render(S, C); const px = new Float32Array(s * s * 4); gl.readRenderTargetPixels(r, 0, 0, s, s, px); r.dispose(); points += s * s; for (let i = 0; i < px.length; i++) { sum = (Math.imul(sum, 31) + Math.round(px[i] * 256)) | 0; if (i % 4 < 3 && px[i]) lit++ } } return { sum, lit, points }
  }
  /* the same points out of six plain pictures, which every chip takes: the measure on a chip that does not take the cube in the usual way */
  const flat = (from = 0) => {
    let sum = 0; for (const f of faces) {
      const mips = f.mipmaps.slice(from), t = new THREE.CompressedTexture([...mips], side >> from, side >> from, ...kind); t.minFilter = THREE.NearestMipmapNearestFilter; t.magFilter = THREE.NearestFilter; t.needsUpdate = true
      const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, uniforms: { t: { value: t }, k: { value: 0 } }, vertexShader: 'in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp float;precision highp sampler2D;uniform sampler2D t;uniform int k;out vec4 o;void main(){o=texelFetch(t,ivec2(gl_FragCoord.xy),k);}' })
      const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const q = new THREE.Mesh(b, m), S = new THREE.Scene(), C = new THREE.Camera(); q.frustumCulled = false; S.add(q)
      mips.forEach((_, k) => { const s = Math.max(1, side >> (k + from)), r = new THREE.WebGLRenderTarget(s, s, { type: THREE.FloatType, depthBuffer: false }); m.uniforms.k.value = k; gl.setRenderTarget(r); gl.render(S, C); const px = new Float32Array(s * s * 4); gl.readRenderTargetPixels(r, 0, 0, s, s, px); r.dispose(); for (let i = 0; i < px.length; i++) sum = (Math.imul(sum, 31) + Math.round(px[i] * 256)) | 0 }); t.dispose(); m.dispose()
    } return sum
  }
  const a = read(t), b = plain && read(plain), asFlat = flat() === a.sum
  /* a coarser step takes its place, as when memory is short, and is let in softly, as the engine does it: by the texture's own name on the chip */
  t.dispose(); const c = make(1); gl.initTexture(c); const own = gl.properties.get(c).__webglTexture; gl.state.activeTexture(g.TEXTURE15); gl.state.bindTexture(g.TEXTURE_CUBE_MAP, own); g.texParameterf(g.TEXTURE_CUBE_MAP, g.TEXTURE_MIN_LOD, 1); g.texParameterf(g.TEXTURE_CUBE_MAP, g.TEXTURE_MIN_LOD, -1000)
  const coarse = read(c, 1), coarserAsFlat = flat(1) === coarse.sum, same = !plain || (b.sum === a.sum && b.lit === a.lit)
  await new Promise((f) => setTimeout(f, 1500)); return { chip, side, form, ms, asFlat, coarserAsFlat, ...a, coarser: coarse.sum, ...(plain && { same }), error: g.getError(), lost: g.isContextLost() }
}`
const { outputFiles } = await build({ stdin: { contents: page, resolveDir: process.cwd(), loader: 'js' }, bundle: true, write: false, format: 'iife', target: 'es2022' })
const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--ignore-gpu-blocklist', ...(mac ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])] }); let bad = false
try { for (const form of ['bc6h', 'astc']) for (const side of [64, 512, 2048]) { const p = await b.newPage(); p.on('pageerror', (e) => { bad = true; console.log('WRONG', String(e)) }); await p.addScriptTag({ content: outputFiles[0].text }); const r = await p.evaluate((s, f) => window.go(s, f), side, form), line = JSON.stringify(r); console.log(line); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line}\n\n`); if (r.no) { if (form === 'bc6h') bad = true } else if (r.lost || !r.asFlat || !r.coarserAsFlat || r.error || r.same === false || (form === 'bc6h' && side in SUMS && r.sum !== SUMS[side])) bad = true; await p.close() } } finally { await b.close() }
if (bad) process.exitCode = 1
