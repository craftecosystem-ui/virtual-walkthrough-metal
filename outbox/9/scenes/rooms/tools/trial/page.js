// Loads one finished room with plain three.js and runs the modules of tools/keys on it, the same files the museum's engine uses: steps, motion, sparks, tremble, pose, warm.
// It is a trial of those files, not of the museum: simple light (stored light, one panorama as reflection), small pictures.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { belongs, Stepping } from '/keys/steps.ts'
import { EMBERS, glowOf, Motion } from '/keys/motion.ts'
import { SPARKS_FS, SPARKS_VS, sparksOf } from '/keys/sparks.ts'
import { Air, TREMBLE } from '/keys/tremble.ts'
import { holdOf } from '/keys/pose.ts'
import { bytesOf, oneByOne } from '/keys/warm.ts'

const send = (name, body) => fetch(`/out/${name}`, { method: 'POST', body })
const log = [], bad = []
const say = (t) => { log.push(t); return send('say', t) }
const wrong = (t) => { if (!bad.includes(t)) { bad.push(t); say(`WRONG ${t}`) } }
addEventListener('error', (e) => wrong(`${e.message} ${e.filename}:${e.lineno}`))
addEventListener('unhandledrejection', (e) => { wrong(String(e.reason?.stack ?? e.reason)); send('done', 'stopped') })
const json = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json() }
const there = async (u) => (await fetch(u, { method: 'HEAD' })).ok

const job = await json('/maker/job.json'), room = await json('/room/room.json'), trial = job.trial
const W = trial.wide ?? 960, H = trial.high ?? 540
const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
gl.setSize(W, H); document.body.append(gl.domElement)
gl.toneMapping = THREE.AgXToneMapping; gl.toneMappingExposure = 2 ** (job.exposure ?? 0)
gl.info.autoReset = false
gl.debug.onShaderError = (c, p, v, f) => { for (const s of [v, f]) if (!c.getShaderParameter(s, c.COMPILE_STATUS)) wrong(`a shader does not compile: ${c.getShaderInfoLog(s).slice(0, 400)}`) }
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, W / H, 0.05, 400)
const time = { value: 0 }, visitor = { value: new THREE.Vector4(0, -1e3, 0, 0) }

// The arrays: header of a .npy file, then 16-bit floats, lowest row first
async function halves(name, shift = 0) {
  const b = await (await fetch(`/room/${name}`)).arrayBuffer(), v = new DataView(b), long = v.getUint8(6) > 1, n = long ? v.getUint32(8, true) : v.getUint16(8, true), at = (long ? 12 : 10) + n
  const [h, w] = new TextDecoder().decode(new Uint8Array(b, long ? 12 : 10, n)).match(/shape['"]:\s*\(([^)]*)\)/)[1].split(',').map(Number), a = new Uint16Array(b.slice(at)), o = new Uint16Array(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + ((x + shift * w) % w)) * 3, k = (y * w + x) * 4; o[k] = a[i]; o[k + 1] = a[i + 1]; o[k + 2] = a[i + 2]; o[k + 3] = 15360 }
  const t = new THREE.DataTexture(o, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t
}
const light = room.light !== false && (await there('/room/light.npy')) ? await halves('light.npy') : null
if (light) light.channel = 1; else wrong('light.npy is missing')
const mirror = new THREE.PMREMGenerator(gl), caps = []
for (const c of room.captures ?? []) { const t = await halves(c.file, 0.25); t.mapping = THREE.EquirectangularReflectionMapping; caps.push({ at: new THREE.Vector3(...c.at), env: mirror.fromEquirectangular(t).texture }); t.dispose() } // the middle of ours looks north, that of three.js looks east

const kept = new Map()
async function picture(name, colour) {
  const key = `${name} ${colour}`; if (kept.has(key)) return kept.get(key)
  const made = (async () => { const r = await fetch((await there(`/low/${name}`)) ? `/low/${name}` : `/room/${name}`); if (!r.ok) { wrong(`${name} is missing`); return null }
    const t = new THREE.Texture(await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t })()
  kept.set(key, made); return made
}
const steps = room.steps ? await json(`/room/${room.steps}`) : null, motion = room.motion ? await json(`/room/${room.motion}`) : null
const trembling = Object.entries(room.moves ?? {}).filter(([, v]) => v === 'tremble').map(([k]) => k)
await say(`keys in room.json: middle ${room.middle ?? 'none'}, steps ${room.steps ?? 'none'}, motion ${room.motion ?? 'none'}, trembling ${trembling.join(' ') || 'none'}`)
const hang = { value: new THREE.Vector3(room.hull?.axis?.[0] ?? 0, room.hull?.axis?.[1] ?? 0, 0) }, breathing = motion?.embers

const stuffs = new Map()
const coals = [], blown = (o) => (motion?.parts ?? []).find((p) => p.coals && belongs(o, p.coals.part))
async function stuff(name, shakes, blow) {
  const key = `${name} ${shakes} ${blow?.part ?? ''}`; if (stuffs.has(key)) return stuffs.get(key)
  const s = room.skins[name] ?? room.skins[name.split('@')[0]], m = new THREE.MeshStandardMaterial({ name, side: THREE.DoubleSide, roughness: 0.6, metalness: 0 }); stuffs.set(key, m)
  if (!s) { wrong(`skin ${name} is not in room.json`); return m }
  const size = [].concat(s.metres ?? 1), pic = async (k, colour = false) => (typeof s[k] === 'string' ? picture(s[k], colour) : null)
  m.userData.metres = [size[0], size[1] ?? size[0]]
  m.map = await pic('colour', true); if (Array.isArray(s.colour)) m.color.setRGB(...s.colour)
  m.roughnessMap = await pic('rough'); m.roughness = m.roughnessMap ? 1 : s.rough ?? 0.5
  m.metalnessMap = await pic('metal'); m.metalness = m.metalnessMap ? 1 : typeof s.metal === 'number' ? s.metal : 0
  m.normalMap = await pic('normal'); m.normalScale.setScalar(s.normalScale ?? 1)
  if (light) { m.lightMap = light; m.lightMapIntensity = Math.PI }
  if (s.glow) { if (typeof s.glow === 'string') { m.emissiveMap = await pic('glow'); m.emissive.setRGB(1, 1, 1); m.userData.glow = s.glowColour ?? [1, 1, 1] } else m.userData.glow = s.glow; const top = Math.max(...m.userData.glow, 1e-6); m.emissive.setRGB(...m.userData.glow.map((v) => v / top)); m.emissiveIntensity = top }
  if (s.cut) m.alphaTest = s.cut
  if (s.blend === 'add') { m.alphaTest = 0; m.transparent = true; m.blending = THREE.AdditiveBlending; m.depthWrite = false }
  const breathes = !!breathing && name.split('@')[0] === breathing.skin
  m.customProgramCacheKey = () => `${breathes} ${shakes}`
  m.onBeforeCompile = (p) => {
    p.uniforms.trialTime = time; p.uniforms.uTime = time; p.uniforms.uVisitor = visitor; p.uniforms.uMetres = { value: new THREE.Vector2(...m.userData.metres) }; p.uniforms.uHang = hang
    p.vertexShader = p.vertexShader.replace('#include <common>', `#include <common>\nuniform vec2 uMetres; varying vec3 vTrial;\n${shakes ? `uniform float uTime;${TREMBLE}` : ''}`).replace('#include <uv_vertex>', `#include <uv_vertex>\n${['MAP', 'NORMALMAP', 'ROUGHNESSMAP', 'METALNESSMAP', 'EMISSIVEMAP'].map((k) => `#ifdef USE_${k}\n v${{ MAP: 'Map', NORMALMAP: 'NormalMap', ROUGHNESSMAP: 'RoughnessMap', METALNESSMAP: 'MetalnessMap', EMISSIVEMAP: 'EmissiveMap' }[k]}Uv /= uMetres;\n#endif`).join('\n')}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${shakes ? 'transformed = tremble(transformed, uTime);' : ''}\nvTrial = (modelMatrix * vec4(transformed, 1.)).xyz;`)
    p.fragmentShader = p.fragmentShader.replace('#include <common>', `#include <common>\nuniform float trialTime; varying vec3 vTrial;\n${breathes ? EMBERS : ''}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${breathes ? 'totalEmissiveRadiance *= breathe(vTrial, trialTime);' : ''}`)
  }
  return m
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), files = []
for (const f of ['room.glb', room.middle, 'far.glb']) {
  if (!f || !(await there(`/room/${f}`))) continue
  const { scene: s } = await loader.loadAsync(`/room/${f}`), meshes = []; s.name = f; s.traverse((o) => { if (o.isMesh) meshes.push(o) })
  for (const o of meshes) { const shakes = trembling.some((t) => o.name === t || o.name.split('@')[0] === t); const blow = blown(o); o.material = await stuff(o.material.name, shakes, blow); if (blow && !coals.some((c) => c.m === o.material)) coals.push({ p: blow, m: o.material, base: o.material.emissiveIntensity }); if (shakes && f === 'room.glb') { const b = new THREE.Box3().setFromObject(o); hang.value.z = Math.max(hang.value.z, b.max.y); await say(`${o.name} trembles, it hangs from ${b.max.y.toFixed(2)} m down to ${b.min.y.toFixed(2)} m`) } }
  s.name = f; scene.add(s); files.push(s)
}
scene.updateMatrixWorld(true)
const own = (s, part) => { const l = []; s?.traverse((o) => { if (o.isMesh && belongs(o, part)) l.push(o) }); return l }
const middle = files.find((f) => f.name === room.middle) ?? null, distant = files.find((f) => f.name === 'far.glb') ?? null, box = new THREE.Box3().setFromObject(files[0])
const show = new Stepping(files[0], middle, distant, steps ?? []), drive = motion ? new Motion(motion.parts ?? [], [files[0], middle, distant], belongs) : null, air = new Air()
await say(`shapes on the card: ${(bytesOf(...files) / 1048576).toFixed(1)} MB`); for (const m of drive?.missing ?? []) wrong(`nothing is called ${m}`)
for (const p of motion?.parts ?? []) if (p.coals) { const l = coals.filter((c) => c.p === p), v = Array.from({ length: 50 }, (_, i) => glowOf(p, (i / 50) * p.period)); await say(`@${p.part}: blows on ${p.coals.part}, ${l.length} skins, ${Math.min(...v).toFixed(2)} to ${Math.max(...v).toFixed(2)} times their light`); if (!l.length) wrong(`no coals are called ${p.coals.part}`) }
if (motion?.sparks?.length) {
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: `precision highp float;\n${SPARKS_VS}`, fragmentShader: `precision highp float;\nuniform float uGain;vec4 give(vec3 c){return vec4(pow(1.-exp(-c*uGain),vec3(1./2.2)),1.);}\n${SPARKS_FS}`, uniforms: { uTime: time, uGain: { value: gl.toneMappingExposure } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
  scene.add(new THREE.Mesh(sparksOf(motion.sparks), m))
}

// The works on their stands: scale, pose, shift, turn, place, as the engine does it; every point is compared with the makers' own rule
const info = (await there('/shapes/info.json')) ? await json('/shapes/info.json') : {}
for (const w of info.works ?? []) {
  if (!(await there(`/works/${w.id}/info.json`))) continue
  const root = new THREE.Group(), body = new THREE.Group(), grown = 1.25, list = await json(`/works/${w.id}/info.json`), raw = async (i, k, T) => new T(await (await fetch(`/works/${w.id}/${i}.${k}`)).arrayBuffer()); root.position.set(w.x, w.y, w.z); root.rotation.y = ((w.turn ?? 0) * Math.PI) / 180; root.scale.setScalar(grown) // the engine's group may be scaled; the result must not change
  body.matrixAutoUpdate = false; const hold = holdOf(w, grown); if ((w.pose || w.shift || w.scale) && !hold) wrong(`${w.id}: the pose is no turn`); body.matrix.copy(hold ?? new THREE.Matrix4()).multiply(new THREE.Matrix4().makeScale(1 / grown, 1 / grown, 1 / grown)); root.add(body); scene.add(root)
  const image = async (n, colour) => { if (!n) return null; const t = new THREE.Texture(await createImageBitmap(await (await fetch(`/works/${w.id}/${n}`)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t }
  for (const [i, q] of list.entries()) {
    const g = new THREE.BufferGeometry(); for (const [k, n, c] of [['P', 'position', 3], ['N', 'normal', 3], ['T', 'uv', 2]]) g.setAttribute(n, new THREE.BufferAttribute(await raw(i, k, Float32Array), c)); g.setIndex(new THREE.BufferAttribute(await raw(i, 'I', Uint32Array), 1))
    const m = new THREE.MeshStandardMaterial({ map: await image(q.colour, true), normalMap: await image(q.relief), roughness: q.rough, metalness: q.metal, side: THREE.DoubleSide }), orm = await image(q.skin); m.roughnessMap = m.metalnessMap = orm; if (!q.colour) m.color.setRGB(...q.base.slice(0, 3)); if (q.green === 'down') m.normalScale.y = -1; body.add(new THREE.Mesh(g, m))
  }
  root.updateMatrixWorld(true); const M = w.pose ?? [[1, 0, 0], [0, 1, 0], [0, 0, 1]], s = w.shift ?? [0, 0, 0], k = w.scale ?? 1, a = ((w.turn ?? 0) * Math.PI) / 180, v = new THREE.Vector3(), b = new THREE.Box3().setFromObject(root, true); let off = 0
  for (const o of body.children) { const p = o.geometry.getAttribute('position'); for (let i = 0; i < p.count; i += 97) { const P = [p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k], q = M.map((r, j) => r[0] * P[0] + r[1] * P[1] + r[2] * P[2] + s[j]); v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); off = Math.max(off, Math.hypot(v.x - (Math.cos(a) * q[0] + Math.sin(a) * q[2] + w.x), v.y - (q[1] + w.y), v.z - (-Math.sin(a) * q[0] + Math.cos(a) * q[2] + w.z))) } }
  await say(`work ${w.id} on stand ${w.spot}${w.pose ? ', posed' : ''}: ${(b.max.y - b.min.y).toFixed(3)} m high, its lowest point ${((b.min.y - w.y) * 1000).toFixed(0)} mm over the stand, ${(off * 1000).toFixed(3)} mm off the makers' rule`); if (off > 0.0005) wrong(`work ${w.id} does not stand where the makers put it`)
}
const pictures = () => new Promise((r) => requestAnimationFrame(r)); scene.environment = caps[0]?.env ?? null
await say(`programs made one after the other: ${await oneByOne(gl, scene, camera, scene, pictures, () => false, (m) => `${m.type} ${m.customProgramCacheKey?.()} ${!!m.map} ${!!m.normalMap} ${!!m.roughnessMap} ${!!m.metalnessMap} ${!!m.emissiveMap} ${m.transparent} ${m.alphaTest > 0} ${!!m.lightMap}`)}, on the card ${gl.info.programs.length}`)

// Every named part must be there, and must really move
if (drive) {
  const spot = (o) => { const p = o.geometry.getAttribute('position'), v = new THREE.Vector3(), c = []; for (let i = 0; i < p.count; i += Math.max(1, Math.floor(p.count / 40))) c.push(...v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray()); return c }
  for (const p of motion.parts) {
    const l = own(files[0], p.part); if (!l.length) { wrong(`nothing is called @${p.part}`); continue }
    const seen = []; for (const t of [0, 0.13, 0.37, 0.61, 0.83]) { drive.tick(t * p.period); seen.push(l.flatMap(spot)) }
    let far = 0; for (const s of seen) for (let i = 0; i < s.length; i += 3) far = Math.max(far, Math.hypot(s[i] - seen[0][i], s[i + 1] - seen[0][i + 1], s[i + 2] - seen[0][i + 2]))
    await say(`@${p.part}: ${p.kind}, ${l.length} meshes, ${(far * 100).toFixed(1)} cm of way, once in ${p.period} s`); if (!(far > 0.002)) wrong(`@${p.part} does not move`)
  }
}
const drawn = () => { const n = [0, 0, 0]; let faces = 0, meshes = 0; files.forEach((f, i) => f.visible && f.traverse((o) => { if (o.isMesh && o.visible && f.visible) { meshes++; faces += (o.geometry.index?.count ?? o.geometry.getAttribute('position').count) / 3; if (o.name.includes('@') || !steps) n[i]++ } })); return { n, faces, meshes } }
if (steps) {
  show.show(0, 0, 0)
  const table = []
  for (const s of steps) {
    const l = files.map((f) => own(f, s.part)); l.forEach((q, i) => { if (!q.length) wrong(`step ${i} of @${s.part} is empty`) })
    const at = s.at ?? (() => { const a = ((s.sector[0] + s.sector[1]) / 2) * Math.PI / 180, r = s.sector[2]; return [r * Math.sin(a), 0, -r * Math.cos(a)] })(), k = Math.hypot(at[0], at[2]), u = [-at[0] / k, -at[2] / k], seen = []
    for (const d of [0.1, s.near - 0.2, s.near + 0.2, s.middle + 1, s.near + 0.2, 0.1]) { if (d > 60) continue; show.show(0, at[0] + u[0] * d, at[2] + u[1] * d); const on = l.map((q) => q.some((o) => o.visible)); if (on.filter(Boolean).length !== 1) wrong(`@${s.part} at ${d.toFixed(1)} m shows ${on.filter(Boolean).length} steps at once`); seen.push(`${d.toFixed(1)} m ${['room.glb', room.middle, 'far.glb'].includes(files[on.indexOf(true)]?.name) ? { 'room.glb': 'near', [room.middle]: 'middle', 'far.glb': 'far' }[files[on.indexOf(true)].name] : 'nothing'}`) }
    table.push(`@${s.part}: ${seen.join(', ')}`)
  }
  await say(table.join('\n'))
}

const place = (shot) => {
  if (shot.work !== undefined) { const w = (info.works ?? []).find((q) => q.spot === shot.work); if (!w) { wrong(`the view ${shot.name} looks for a work that is not there`); return null } const c = room.hull?.axis ?? [0, 0], k = Math.hypot(c[0] - w.x, c[1] - w.z) || 1, d = shot.from ?? 1.4, eye = [w.x + ((c[0] - w.x) / k) * d, 1.6, w.z + ((c[1] - w.z) / k) * d]; return { eye, to: shot.to ?? eye, at: [w.x, w.y + w.size[1] / 2, w.z] } }
  const named = shot.part && (motion?.parts ?? []).find((p) => p.part === shot.part) || shot.sparks && (motion?.sparks ?? []).find((p) => p.name === shot.sparks)
  if ((shot.part || shot.sparks) && !named) { wrong(`the view ${shot.name} looks for something motion.json does not name`); return null }
  if (!named) return { eye: shot.eye, to: shot.to ?? shot.eye, at: shot.at }
  const [x, y, z] = named.at, c = room.hull?.axis ?? [0, 0], k = Math.hypot(x - c[0], z - c[1]) || 1, d = shot.from ?? 3, a = ((shot.aside ?? 0) * Math.PI) / 180, u = k > 0.05 ? [(c[0] - x) / k, (c[1] - z) / k] : [0, 1], v = [u[0] * Math.cos(a) - u[1] * Math.sin(a), u[0] * Math.sin(a) + u[1] * Math.cos(a)], eye = [x + v[0] * d, shot.high ?? y + 0.6, z + v[1] * d]; return { eye, to: eye, at: [x, y, z] }
}
for (const shot of trial.shots) {
  const p = place(shot); if (!p) continue
  const n = shot.frames ?? 16, gap = shot.gap ?? 0.125, eye = new THREE.Vector3(); camera.fov = shot.fov ?? 70; camera.updateProjectionMatrix()
  const t0 = performance.now(), counts = new Set()
  for (let i = 0; i < n; i++) {
    time.value = 2 + i * gap; eye.fromArray(p.eye).lerp(new THREE.Vector3(...p.to), n > 1 ? i / (n - 1) : 0); camera.position.copy(eye); camera.lookAt(...p.at)
    air.step(eye.x, eye.y, eye.z, i ? gap : 0); air.write(visitor.value, eye.x, eye.y, eye.z); if (shot.stirred !== undefined) visitor.value.w = shot.stirred
    if (caps.length) scene.environment = caps.reduce((a, c) => (c.at.distanceTo(eye) < a.at.distanceTo(eye) ? c : a)).env
    show.show(box.distanceToPoint(eye), eye.x, eye.z); drive?.tick(time.value); for (const c of coals) c.m.emissiveIntensity = c.base * glowOf(c.p, time.value)
    gl.info.reset(); gl.render(scene, camera); counts.add(`${gl.info.render.triangles.toLocaleString('en')} faces in ${gl.info.render.calls} draws`)
    await send(`${shot.name}-${String(i).padStart(3, '0')}.jpg`, await new Promise((r) => gl.domElement.toBlob(r, 'image/jpeg', 0.92)))
  }
  const d = drawn(), list = [...counts]; await say(`${shot.name}: ${n} pictures ${gap} s apart, ${list[0]}${list.length > 1 ? ` to ${list.at(-1)}` : ''}; parts shown near ${d.n[0]}, middle ${d.n[1]}, far ${d.n[2]}; ${((performance.now() - t0) / n / 1000).toFixed(1)} s a picture without a graphics card`)
}
await say(bad.length ? `${bad.length} things are wrong` : 'everything asked for loaded, moved and changed its steps')
await send('done', bad.length ? 'wrong' : 'good')
