/** The shapes of the bazaar's wares, drawn here and nowhere else: turned profiles, bent rods, beaten skins. In metres. */
import * as THREE from 'three'
import type { Ware } from './wares'

type P2 = readonly [r: number, y: number]
const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2
/** A line through the points; a point given twice stays a corner. */
function through(p: readonly P2[], fine = 9): THREE.Vector2[] {
  const out: THREE.Vector2[] = []; let from = 0
  for (let i = 1; i <= p.length; i++) {
    if (i < p.length && (p[i][0] !== p[i - 1][0] || p[i][1] !== p[i - 1][1])) continue
    const part = p.slice(from, i); from = i
    if (part.length < 3) out.push(...part.map(([r, y]) => new THREE.Vector2(r, y)))
    else out.push(...new THREE.SplineCurve(part.map(([r, y]) => new THREE.Vector2(r, y))).getPoints((part.length - 1) * fine))
  }
  return out
}
/** Turned on a lathe. The skin is wound by true lengths, so that the marks of the hammer are of one size everywhere. */
function turned(p: readonly P2[], m: THREE.Material, o: { round?: number; fine?: number; scale?: number } = {}): THREE.Mesh {
  const line = through(p, o.fine), n = o.round ?? 128, parts: THREE.Vector2[][] = [[]]
  for (const [i, q] of line.entries()) { const l = parts[parts.length - 1], a = l[l.length - 1]; if (a && a.distanceToSquared(q) < 1e-14) { parts.push([q]); continue } l.push(q); if (i > 0 && i < line.length - 1) { const u = q.clone().sub(line[i - 1]), v = line[i + 1].clone().sub(q); if (u.lengthSq() > 1e-14 && v.lengthSq() > 1e-14 && u.angle() !== v.angle() && Math.abs(Math.atan2(u.cross(v), u.dot(v))) > 0.7) parts.push([q.clone()]) } }
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = []; let way = 0, most = 0; for (const q of line) most = Math.max(most, q.x)
  const turns = Math.max(1, Math.round((TAU * most) / (o.scale ?? 0.12)))
  for (const l of parts) {
    if (l.length < 2) continue
    const g = new THREE.LatheGeometry(l, n), k = pos.length / 3, N = g.attributes.normal, Q = g.attributes.position
    const s = [way]; for (let i = 1; i < l.length; i++) s.push(s[i - 1] + l[i].distanceTo(l[i - 1])); way = s[s.length - 1]
    for (let i = 0; i < Q.count; i++) { pos.push(Q.getX(i), Q.getY(i), Q.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); uv.push((Math.floor(i / l.length) / n) * turns, s[i % l.length] / (o.scale ?? 0.12)) }
    for (const i of g.index!.array) idx.push(k + i)
    g.dispose()
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx)
  return new THREE.Mesh(g, m)
}
/** A rod bent along points, as thick as said at each place along it. */
function rod(p: readonly THREE.Vector3[], thick: number | ((t: number) => number), m: THREE.Material, o: { closed?: boolean; flat?: number; round?: number; long?: number } = {}): THREE.Mesh {
  const c = new THREE.CatmullRomCurve3([...p], o.closed ?? false, 'centripetal'), long = o.long ?? 72, round = o.round ?? 20, g = new THREE.TubeGeometry(c, long, 1, round, o.closed ?? false), Q = g.attributes.position, f = c.computeFrenetFrames(long, o.closed ?? false), r = typeof thick === 'number' ? () => thick : thick
  for (let i = 0; i <= long; i++) { const at = c.getPointAt(i / long), k = r(i / long); for (let j = 0; j <= round; j++) { const a = (j / round) * TAU, s = Math.sin(a), e = -Math.cos(a) * (o.flat ?? 1), q = at.clone().addScaledVector(f.normals[i], e * k).addScaledVector(f.binormals[i], s * k); Q.setXYZ(i * (round + 1) + j, q.x, q.y, q.z) } }
  const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * c.getLength() / 0.12, U.getY(i) * 0.5)
  g.computeVertexNormals(); const N = g.attributes.normal
  for (let i = 0; i <= long; i++) { const a = i * (round + 1), b = a + round, n = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, n.x, n.y, n.z); N.setXYZ(b, n.x, n.y, n.z) }
  const mesh = new THREE.Mesh(g, m); if (o.closed) return mesh
  const all = new THREE.Group() as unknown as THREE.Mesh; all.add(mesh)
  for (const t of [0, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(r(t), 20, 14), m); b.position.copy(c.getPointAt(t)); all.add(b) }
  return all
}
const bead = (m: THREE.Material, r: number, x: number, y: number, z = 0, sy = 1) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), m); b.position.set(x, y, z); b.scale.y = sy; return b }
const ring = (m: THREE.Material, R: number, r: number, y: number) => { const t = new THREE.Mesh(new THREE.TorusGeometry(R, r, 16, 128), m); t.rotation.x = Math.PI / 2; t.position.y = y; return t }

/** Heights beaten by a round hammer, blow beside blow, or drawn as fine lines from turning; as a picture of slopes that repeats. */
export type How = 'beaten' | 'turned' | 'forged'
export function skin(kind: How, seed = 11 + kind.length, n = 512): THREE.DataTexture {
  const h = new Float32Array(n * n); let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  if (kind === 'turned') { const row = new Float32Array(n); for (let i = 0; i < n; i++) row[i] = rnd(); for (let y = 0; y < n; y++) { const v = (row[y] + row[(y + 1) % n] + row[(y + 2) % n]) / 3; for (let x = 0; x < n; x++) h[y * n + x] = v * 0.5 } } else {
    const wide = ((kind === 'beaten' ? 23 : 34) * n) / 512, step = wide * (kind === 'beaten' ? 1.18 : 0.9), rows = Math.round(n / step); h.fill(9)
    for (let i = 0; i < rows; i++) for (let j = 0; j < rows; j++) {
      const cx = ((j + (i % 2) * 0.5 + (rnd() - 0.5) * 0.34) * n) / rows, cy = ((i + (rnd() - 0.5) * 0.34) * n) / rows, deep = rnd() * 0.3, R = wide * 1.5
      for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) { const d = ((x - cx) ** 2 + (y - cy) ** 2) / (wide * wide), k = (((y % n) + n) % n) * n + (((x % n) + n) % n); h[k] = Math.min(h[k], d * 1.6 + deep) }
    }
    if (kind === 'forged') for (let i = 0; i < n * n; i++) h[i] += rnd() * 0.25
  }
  const d = new Uint8Array(n * n * 4), at = (x: number, y: number) => h[((y + n) % n) * n + ((x + n) % n)], k = ((kind === 'turned' ? 0.5 : kind === 'beaten' ? 2.1 : 2.6) * n) / 512
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = V((at(x - 1, y) - at(x + 1, y)) * k, (at(x, y - 1) - at(x, y + 1)) * k, 1).normalize(), i = (y * n + x) * 4; d[i] = (v.x * 0.5 + 0.5) * 255; d[i + 1] = (v.y * 0.5 + 0.5) * 255; d[i + 2] = (v.z * 0.5 + 0.5) * 255; d[i + 3] = 255 }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t
}
const COLOUR = { brass: [0xd8a94c, 0.24], copper: [0xc9774f, 0.27], bronze: [0xc29a5e, 0.22], iron: [0x4b4a4b, 0.52], tin: [0xc9c7c0, 0.3], dark: [0x5e4326, 0.5] } as const
function metal(c: keyof typeof COLOUR, how: How, deep = 0.35): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ userData: { how, deep }, color: COLOUR[c][0], roughness: COLOUR[c][1], metalness: 1, normalMap: skin(how), normalScale: new THREE.Vector2(deep, deep), side: THREE.DoubleSide })
}

const FORMS: Record<Ware, () => THREE.Object3D[]> = {
  // a round water pot: low heavy belly, drawn-in neck, a lip that throws the water clear
  lota: () => {
    const m = metal('brass', 'beaten', 0.3), s = metal('brass', 'turned', 0.12)
    return [turned([[0, 0.004], [0.026, 0.004], [0.026, 0.004], [0.03, 0], [0.034, 0.001], [0.035, 0.006], [0.031, 0.011], [0.031, 0.011], [0.047, 0.019], [0.064, 0.036], [0.071, 0.058], [0.067, 0.08], [0.053, 0.096], [0.041, 0.103]], m), turned([[0.041, 0.103], [0.0425, 0.105], [0.0425, 0.1075], [0.0405, 0.109], [0.0385, 0.114], [0.0385, 0.12], [0.042, 0.128], [0.05, 0.1335], [0.0555, 0.135], [0.0568, 0.1362], [0.0555, 0.1375], [0.049, 0.1365], [0.041, 0.13], [0.0372, 0.121], [0.0372, 0.113], [0.0395, 0.104], [0.052, 0.094], [0.065, 0.079], [0.069, 0.058], [0.062, 0.037], [0.045, 0.021], [0, 0.016]], s), ring(s, 0.0545, 0.0011, 0.1335), ring(s, 0.0705, 0.0009, 0.0655), ring(s, 0.0712, 0.0009, 0.0605)]
  },
  // the great pot for water, sunk and joined at the shoulder, with two rings to carry it by
  pot: () => {
    const m = metal('copper', 'beaten', 0.5), s = metal('copper', 'turned', 0.12), b = metal('brass', 'turned', 0.12), out: THREE.Object3D[] = [turned([[0, 0.003], [0.07, 0.003], [0.098, 0.014], [0.128, 0.05], [0.146, 0.1], [0.148, 0.128], [0.148, 0.128], [0.1492, 0.1305], [0.148, 0.133], [0.148, 0.133], [0.1474, 0.143], [0.1392, 0.17], [0.112, 0.204], [0.078, 0.224], [0.066, 0.231]], m, { scale: 0.17 }), turned([[0.066, 0.231], [0.0655, 0.243], [0.07, 0.259], [0.083, 0.271], [0.0925, 0.274], [0.0945, 0.2765], [0.0925, 0.2788], [0.082, 0.2765], [0.068, 0.263], [0.0632, 0.244], [0.0645, 0.23], [0.11, 0.2], [0.137, 0.166], [0.144, 0.12], [0.12, 0.05], [0, 0.01]], s)]
    out.push(ring(b, 0.0675, 0.0024, 0.2335))
    for (const k of [-1, 1]) { const h = rod([V(k * 0.121, 0.203, -0.028), V(k * 0.142, 0.217, -0.024), V(k * 0.157, 0.219, 0), V(k * 0.142, 0.217, 0.024), V(k * 0.121, 0.203, 0.028)], 0.0044, b); out.push(h); for (const z of [-0.028, 0.028]) { const q = bead(b, 0.0085, k * 0.1155, 0.2015, z, 0.55); q.rotation.z = -k * 0.75; out.push(q) } }
    return out
  },
  // a jug with a long spout and an arched handle
  jug: () => {
    const m = metal('brass', 'turned', 0.1), c = metal('copper', 'beaten', 0.32)
    const out: THREE.Object3D[] = [turned([[0, 0.004], [0.036, 0.004], [0.036, 0.004], [0.043, 0], [0.047, 0.003], [0.046, 0.008], [0.034, 0.016], [0.028, 0.026], [0.03, 0.033]], m), turned([[0.03, 0.033], [0.051, 0.045], [0.067, 0.068], [0.071, 0.093], [0.063, 0.118], [0.045, 0.138], [0.03, 0.152]], c), turned([[0.03, 0.152], [0.0315, 0.1545], [0.0312, 0.158], [0.0285, 0.161], [0.025, 0.174], [0.0245, 0.19], [0.0285, 0.204], [0.0355, 0.212], [0.0372, 0.2145], [0.0355, 0.217]], m), turned([[0.0355, 0.217], [0.031, 0.222], [0.021, 0.231], [0.011, 0.239], [0.0065, 0.245], [0.0065, 0.249], [0.0095, 0.254], [0.0095, 0.26], [0.0045, 0.267], [0, 0.271]], m), ring(m, 0.0298, 0.0022, 0.0325)]
    out.push(rod([V(0.058, 0.066), V(0.079, 0.079), V(0.092, 0.106), V(0.096, 0.139), V(0.105, 0.171), V(0.122, 0.196), V(0.134, 0.206)], (t) => 0.0125 - 0.0072 * Math.min(1, t * 1.5) + 0.0016 * Math.max(0, t - 0.88) * 8, m)); out.push(bead(metal('dark', 'turned', 0), 0.0035, 0.1372, 0.2092)); const eye = bead(m, 0.017, 0.0585, 0.068, 0, 1); eye.scale.x = 0.5; out.push(eye)
    out.push(rod([V(-0.029, 0.201), V(-0.052, 0.212), V(-0.079, 0.2), V(-0.093, 0.17), V(-0.09, 0.135), V(-0.075, 0.108), V(-0.066, 0.099)], (t) => 0.0042 + 0.0022 * Math.sin(Math.PI * t), m, { flat: 0.8 })); for (const [x, y] of [[-0.0665, 0.1], [-0.0905, 0.1545]]) out.push(bead(m, x > -0.08 ? 0.0078 : 0.0075, x, y, 0, 0.8))
    return out
  },
  // a plate of bell metal with three bowls
  plate: () => {
    const m = metal('bronze', 'beaten', 0.13), s = metal('bronze', 'turned', 0.12), dish = (R: number, H: number, k: number): readonly P2[] => [[0, 0.0015], [R * 0.86, 0.0015], [R * 0.94, 0.004], [R * 0.985, H * 0.55], [R * 1.005, H * 0.93], [R * 1.012, H], [R * 1.005, H + 0.0012], [R * 0.99, H], [R * 0.965, H * 0.55], [R * 0.925, 0.0036 + k], [R * 0.85, 0.0032 + k], [0, 0.0032 + k]]
    const out: THREE.Object3D[] = [turned(dish(0.15, 0.021, 0), m, { round: 160 }), ring(s, 0.1515, 0.0017, 0.0213)]; for (const r of [0.116, 0.119, 0.034, 0.0365]) out.push(ring(s, r, 0.0005, 0.0032))
    for (const [i, a] of [-2.45, -1.57, -0.69].entries()) { const g = new THREE.Group(), R = i === 1 ? 0.041 : 0.038; g.add(turned([[0, 0.001], [R * 0.45, 0.001], [R * 0.45, 0.001], [R * 0.5, 0], [R * 0.54, 0.0025], [R * 0.75, 0.007], [R * 0.95, 0.018], [R * 1.02, 0.032], [R * 1.04, 0.0365], [R * 1.02, 0.0378], [R * 0.985, 0.036], [R * 0.9, 0.018], [R * 0.66, 0.0082], [0, 0.0058]], s), ring(s, R * 1.0, 0.0006, 0.0285)); g.position.set(Math.cos(a) * 0.082, 0.0034, Math.sin(a) * 0.082); out.push(g) }
    const all = new THREE.Group(); all.add(...out); all.rotation.x = 0.42; return [all]
  },
  // tinned inside
  tumbler: () => {
    const m = metal('copper', 'beaten', 0.55), s = metal('copper', 'turned', 0.12), t = metal('tin', 'turned', 0.1)
    return [turned([[0, 0.002], [0.024, 0.002], [0.024, 0.002], [0.0265, 0], [0.028, 0.002], [0.0285, 0.006], [0.0295, 0.03], [0.0325, 0.07], [0.0355, 0.098]], m, { scale: 0.1 }), turned([[0.0355, 0.098], [0.0365, 0.1], [0.0362, 0.1022], [0.0368, 0.104], [0.0385, 0.111], [0.0398, 0.1155], [0.0392, 0.117], [0.0378, 0.1155]], s), turned([[0.0378, 0.1155], [0.034, 0.096], [0.031, 0.07], [0.0275, 0.03], [0.0262, 0.008], [0, 0.006]], t), ring(s, 0.0364, 0.0013, 0.0995), ring(s, 0.0371, 0.0011, 0.1045)]
  },
  mortar: () => {
    const m = metal('bronze', 'turned', 0.2), out: THREE.Object3D[] = [turned([[0, 0.003], [0.036, 0.003], [0.036, 0.003], [0.046, 0], [0.051, 0.004], [0.05, 0.011], [0.041, 0.018], [0.037, 0.026], [0.037, 0.026], [0.04, 0.0275], [0.04, 0.0305], [0.038, 0.032], [0.038, 0.032], [0.045, 0.05], [0.0495, 0.075], [0.053, 0.094], [0.059, 0.1], [0.0635, 0.103], [0.0635, 0.107], [0.058, 0.109], [0.051, 0.106], [0.0445, 0.09], [0.039, 0.06], [0.026, 0.037], [0, 0.031]], m)]
    for (const y of [0.056, 0.0595, 0.084, 0.0875]) out.push(ring(m, 0.0425 + (y - 0.05) * 0.21 + 0.0036, 0.0013, y))
    for (const k of [-1, 1]) out.push(bead(m, 0.0105, k * 0.0535, 0.0715, 0, 0.8))
    const p = new THREE.Group(); p.add(turned([[0, -0.012], [0.01, -0.0105], [0.0155, -0.003], [0.016, 0.006], [0.0125, 0.018], [0.0078, 0.034], [0.0066, 0.07], [0.0074, 0.1], [0.0074, 0.1], [0.0105, 0.1025], [0.0105, 0.107], [0.0078, 0.1095], [0.0078, 0.1095], [0.0125, 0.117], [0.0135, 0.126], [0.009, 0.136], [0, 0.139]], m, { round: 64 })); p.position.set(0.008, 0.052, 0.006); p.rotation.set(0.12, 0, -0.5); out.push(p); return out
  },
  // a round box with a domed lid, for betel, spices or small things
  box: () => {
    const m = metal('brass', 'turned', 0.1), h = metal('brass', 'beaten', 0.34), out: THREE.Object3D[] = [turned([[0, 0.006], [0.058, 0.006], [0.064, 0.009], [0.0685, 0.017], [0.0685, 0.05], [0.0685, 0.05]], h), turned([[0.0685, 0.05], [0.0712, 0.051], [0.0712, 0.054], [0.0692, 0.055], [0.0692, 0.055], [0.0692, 0.0556], [0.0692, 0.0556], [0.0722, 0.0565], [0.0722, 0.0605], [0.069, 0.062], [0.069, 0.062], [0.064, 0.0695], [0.052, 0.077]], m), turned([[0.052, 0.077], [0.036, 0.0835], [0.018, 0.0875], [0.01, 0.0885]], h), turned([[0.01, 0.0885], [0.0065, 0.091], [0.0055, 0.0945], [0.0055, 0.0945], [0.01, 0.0985], [0.0115, 0.1045], [0.0085, 0.1105], [0.003, 0.1135], [0, 0.117]], m, { round: 48 }), ring(m, 0.0525, 0.0013, 0.0768)]
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; out.push(bead(m, 0.0085, Math.cos(a) * 0.052, 0.0066, Math.sin(a) * 0.052, 0.8)) } for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; out.push(bead(m, 0.0021, Math.cos(a) * 0.0715, 0.0586, Math.sin(a) * 0.0715)) }
    const hasp = rod([V(0, 0.063, 0.069), V(0, 0.054, 0.0752), V(0, 0.043, 0.0745), V(0, 0.038, 0.0705)], 0.0044, m, { flat: 0.45 }); out.push(hasp); return out
  },
  // a hand lamp: a leaf-shaped bowl for oil, a lip for the wick, a loop for the finger
  lamp: () => {
    const m = metal('brass', 'turned', 0.1), b = turned([[0, 0.0165], [0.02, 0.017], [0.036, 0.0215], [0.0465, 0.0315], [0.0495, 0.039], [0.0505, 0.0402], [0.0498, 0.0412], [0.048, 0.0402], [0.044, 0.033], [0.034, 0.0245], [0, 0.0205]], m), Q = b.geometry.attributes.position
    for (let i = 0; i < Q.count; i++) { const x = Q.getX(i), z = Q.getZ(i), r = Math.hypot(x, z), c = r ? x / r : 0, k = 1 + 0.62 * Math.max(0, c) ** 7; Q.setX(i, x * k); Q.setY(i, Q.getY(i) + 0.004 * Math.max(0, c) ** 7 * (r / 0.05)) }
    b.geometry.computeVertexNormals(); const M = b.geometry.attributes.normal
    // the seam of the lathe is closed again after the bend
    const by = new Map<string, number[]>(); for (let i = 0; i < Q.count; i++) { const k = `${Q.getX(i).toFixed(5)} ${Q.getY(i).toFixed(5)} ${Q.getZ(i).toFixed(5)}`; by.set(k, [...(by.get(k) ?? []), i]) } for (const l of by.values()) if (l.length > 1) { const n = V(0, 0, 0); for (const i of l) n.add(V(M.getX(i), M.getY(i), M.getZ(i))); n.normalize(); for (const i of l) M.setXYZ(i, n.x, n.y, n.z) }
    const out: THREE.Object3D[] = [b, turned([[0, 0.002], [0.024, 0.002], [0.024, 0.002], [0.03, 0], [0.0325, 0.003], [0.031, 0.0065], [0.02, 0.0095], [0.0125, 0.013], [0.0135, 0.0165], [0.021, 0.019]], m)]
    out.push(rod([V(-0.044, 0.034), V(-0.062, 0.043), V(-0.079, 0.0395), V(-0.0835, 0.026), V(-0.073, 0.0155), V(-0.056, 0.0165), V(-0.043, 0.0255)], (t) => 0.0036 + 0.001 * Math.sin(Math.PI * t), m)); const leaf = rod([V(-0.047, 0.04), V(-0.055, 0.052), V(-0.066, 0.057), V(-0.077, 0.053)], (t) => 0.0075 * Math.sin(Math.PI * (0.12 + 0.8 * t)), m, { flat: 0.3 }); out.push(leaf)
    const oil = new THREE.Mesh(new THREE.CircleGeometry(0.0425, 64), new THREE.MeshStandardMaterial({ color: 0x6b4a12, roughness: 0.06, metalness: 0 })); oil.rotation.x = -Math.PI / 2; oil.position.y = 0.0312; out.push(oil)
    out.push(rod([V(0.024, 0.0318, 0), V(0.045, 0.035, 0.001), V(0.062, 0.0415, 0), V(0.0765, 0.0478, 0)], 0.0025, new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.95 }), { round: 10 })); return out
  },
  // the bell a herd wears: sheet iron folded, brazed over with copper and brass, a wooden tongue
  bell: () => {
    const m = metal('copper', 'forged', 0.5), i = metal('iron', 'forged', 0.4), out: THREE.Object3D[] = [turned([[0, 0.128], [0.018, 0.1275], [0.031, 0.122], [0.0365, 0.112], [0.0385, 0.09], [0.041, 0.05], [0.0445, 0.018], [0.0475, 0.004], [0.048, 0.001], [0.0465, 0.0005], [0.043, 0.018], [0.0395, 0.05], [0.037, 0.09], [0.034, 0.112], [0, 0.124]], m)]
    out.push(ring(m, 0.0457, 0.0018, 0.0125), ring(m, 0.0376, 0.0016, 0.108)); out.push(rod([V(-0.017, 0.125), V(-0.0185, 0.139), V(-0.0115, 0.153), V(0, 0.158), V(0.0115, 0.153), V(0.0185, 0.139), V(0.017, 0.125)], 0.0046, i, { flat: 0.65 }))
    const wood = new THREE.MeshStandardMaterial({ color: 0x6a4527, roughness: 0.75 }), t = turned([[0, 0], [0.0095, 0.002], [0.0125, 0.012], [0.01, 0.028], [0.0045, 0.05], [0.004, 0.08], [0, 0.081]], wood, { round: 32 }); t.position.set(0.006, -0.013, 0.004); t.rotation.z = 0.06; out.push(t)
    for (let k = 0; k < 4; k++) out.push(bead(i, 0.0042, 0.0372 + 0.0002 * k, 0.097 - k * 0.024 * 0.98, 0.0002, 1).translateX([0, 0.0008, 0.002, 0.0036][k])); return out
  },
  // weights that stand in one another's place, the largest a hundred times the smallest
  weights: () => {
    const m = metal('brass', 'turned', 0.12), out: THREE.Object3D[] = [], R = [0.0295, 0.0235, 0.0186, 0.0148, 0.0118, 0.0094]
    const at = [[-0.062, -0.012], [-0.004, -0.02], [0.046, -0.012], [-0.026, 0.034], [0.018, 0.036], [0.055, 0.031]]
    for (const [k, r] of R.entries()) { const g = new THREE.Group(); g.add(turned([[0, 0.02], [0.72, 0.02], [0.72, 0.02], [0.93, 0], [1, 0.05], [1, 0.12], [0.94, 0.17], [0.94, 0.17], [0.92, 0.55], [0.94, 0.95], [0.94, 0.95], [1, 1], [1, 1.08], [0.92, 1.14], [0.6, 1.17], [0.3, 1.22], [0.2, 1.3], [0.2, 1.3], [0.21, 1.42], [0.34, 1.52], [0.4, 1.66], [0.33, 1.81], [0.15, 1.89], [0, 1.9]].map(([a, b]) => [a * r, b * r] as const), m, { round: 72 }), ring(m, r * 0.945, r * 0.022, r * 0.42), ring(m, r * 0.945, r * 0.022, r * 0.7)); g.position.set(at[k][0], 0, at[k][1]); out.push(g) }
    return out
  },
  ladle: () => {
    const m = metal('brass', 'beaten', 0.34), i = metal('iron', 'forged', 0.35), b = turned([[0, 0], [0.018, 0.0025], [0.032, 0.01], [0.0405, 0.0225], [0.043, 0.034], [0.0442, 0.0352], [0.0432, 0.0362], [0.0415, 0.035], [0.0385, 0.023], [0.0305, 0.012], [0.017, 0.0045], [0, 0.002]], m, { scale: 0.09 }), g = new THREE.Group()
    g.add(b, rod([V(-0.036, 0.0265), V(-0.047, 0.036), V(-0.055, 0.052), V(-0.062, 0.09), V(-0.071, 0.16), V(-0.078, 0.235), V(-0.082, 0.27)], (t) => 0.0052 - 0.001 * t, i, { flat: 0.62, long: 120 }), rod([V(-0.082, 0.268), V(-0.083, 0.283), V(-0.074, 0.294), V(-0.062, 0.289), V(-0.06, 0.277)], (t) => 0.0042 - 0.0022 * t, i)); for (const [x, y] of [[-0.0412, 0.0288], [-0.0482, 0.0375]]) g.add(bead(i, 0.0042, x - 0.0035, y - 0.0015, 0, 0.8)); g.rotation.z = -0.2; return [g]
  },
  // a hook from the smithy: a flattened plate with a hole, a bend, a tip that curls back
  hook: () => {
    const m = metal('iron', 'forged', 0.3), s = new THREE.Shape(); s.moveTo(-0.008, 0.07); s.bezierCurveTo(-0.016, 0.084, -0.0195, 0.098, -0.0165, 0.11); s.bezierCurveTo(-0.012, 0.122, -0.004, 0.124, 0, 0.131); s.bezierCurveTo(0.004, 0.124, 0.012, 0.122, 0.0165, 0.11); s.bezierCurveTo(0.0195, 0.098, 0.016, 0.084, 0.008, 0.07); s.closePath(); const o = new THREE.Path(); o.absarc(0, 0.105, 0.0045, 0, TAU, true); s.holes.push(o)
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.0026, bevelEnabled: true, bevelSize: 0.0014, bevelThickness: 0.0012, bevelSegments: 4, curveSegments: 28 }); g.translate(0, 0, -0.0013); const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) / 0.12, U.getY(i) / 0.12)
    return [new THREE.Mesh(g, m), rod([V(0, 0.076, 0), V(0, 0.05, 0.0005), V(0, 0.022, 0.0015), V(0, 0, 0.0085), V(0, -0.0125, 0.025), V(0, -0.0085, 0.044), V(0, 0.0075, 0.054), V(0, 0.022, 0.0545)], (t) => 0.0068 - 0.0032 * t, m, { long: 120 }), rod([V(0, 0.022, 0.0545), V(0, 0.0315, 0.0565), V(0, 0.0355, 0.0635), V(0, 0.031, 0.0695), V(0, 0.025, 0.0675), V(0, 0.0255, 0.0625)], (t) => 0.0036 - 0.0012 * t, m)]
  },
}
export function drawn(w: Ware): THREE.Group { const g = new THREE.Group(); g.add(...FORMS[w]()); return g }
