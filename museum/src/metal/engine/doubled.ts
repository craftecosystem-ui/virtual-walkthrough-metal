import * as THREE from 'three'
import { GIVE, HEAD, ONLY, raw } from './glsl'
import { ROWS_ON } from './rowson'
import { rivalOf } from './thrown'

/**
 * The small flames a second time, in the floor under them: the Lamp's floor is dark oil that stands still. The mirrored picture of the finer steps loses them, for they are smaller than its softness, and the smallest step has no such picture; so on every step each flame is drawn once more, where the floor shows it.
 * What carries them stands in the oil too, turned over and dark: the rim, the walls and the vault, with the light that was baked on them. No picture and no file.
 */
export interface Still {
  /** The height of the floor, and between which distances from the axis it lies. */ y: number; from: number; to: number
  /** What stands between a flame and the floor: the core, up to this distance from the axis, and four walls at this bearing from north and south, each with one door (its middle and its half width along the wall, its height). */
  core: number; wall: number; door: readonly [middle: number, half: number, high: number]
  /** How the floor mirrors straight from above, and how sharp the skin of the oil is (the width of its gleam as the metals reckon it). */ f0: number; sharp: number
}
/** What stands turned over in a still floor. */
export interface Turned {
  /** The height of the floor, its middle, and between which distances from there it is polished. */ y: number; middle: readonly [x: number, z: number]; from: number; to: number
  /** Only on the smallest step of quality: the others have the mirrored picture of this floor, and it shows the same. */ small?: true
  /** The skins that stand in it, and how much of their light it gives back when one looks down and when one looks along it; so many metres up it has fallen to a third. */ skins: readonly string[]; shows: readonly [down: number, along: number, high: number]
  /** What stays as clear further down: the gold under the flames, or they would hang in the dark. */ clear?: readonly string[]
  /** Lit openings north and south: how far from the axis they stand, half their width and their height. What is behind them is not drawn again; a soft warm shine stands for it. It stands within the wall of the shaft, clear of the leaves in it: they are round and it is flat, and where it cut through them the oil showed torn pieces of both. */ lit?: readonly [at: number, half: number, high: number]
  /** The wall that these lit openings stand in: how far from the axis, half the width and the height of an opening. The mouldings on its far side stand beside the gate as well, and nothing hid them: in the oil thin pieces of gold line lay at both jambs. */ wall?: readonly [at: number, half: number, high: number]
  /** How much of its loose grey gleam the stone gives up where one looks along it, so that it is black again and what stands in it is seen. */ black?: number
  /** The colour of the mirror itself, where the stone cools what stands in it. */ tone?: readonly [number, number, number]
  /** How soft it is, in steps of its pictures: a fine pattern needs less. */ soft: number
}
/** As the rooms were built: `DOORS`, `DOOR` and `EDGE` in the Lamp's lamp.py, `f0` of its floor in its skin.py. The oil is sharper than the ground under it (there 0.16 and more, squared): else no flame would be left of a flame. */
export const STILL: Readonly<Record<string, Still>> = { lamp: { y: 56, from: 11.36, to: 21.4, core: 11.3, wall: 12.2, door: [17.05, 1.5, 3], f0: 0.05, sharp: 0.008 } }
/** In the Lamp the golden terrace and the walls, and the lit gates of the shaft, the brightest thing for one who arrives. Under Bidri's canopy the ribbon with its inlaid fields and the dark leaves, and nothing of the stars. */
/** A room and its light form, which stands in while the whole one is on its way, wear the same skins and stand alike in a floor. */
export const turnedIn = (room: string): Turned | undefined => TURNED[room.replace(/-far$/, '')]
export const TURNED: Readonly<Record<string, Turned>> = {
  lamp: { y: 56, middle: [0, 0], from: 11.36, to: 21.4, skins: ['l-bowl', 'l-spout', 'l-soot', 'l-clean', 'l-rim', 'l-bronze', 'l-inner', 'l-wall', 'l-niche', 'l-niche2', 'l-vault', 'l-stand'], shows: [0.34, 0.6, 2.4], clear: ['l-bowl', 'l-spout', 'l-soot', 'l-clean', 'l-rim'], soft: 3 },
  'shaft-lamp': { y: 56, middle: [0, 0], from: 11.36, to: 21.4, skins: ['shaft-mould', 'shaft-reveal', 'shaft-spandrel', 'shaft-polish', 'shaft-quiet', 'shaft-leaf', 'shaft-shutter'], shows: [0.34, 0.6, 2.4], lit: [10.3, 1.5, 3.4], wall: [10.75, 1.62, 3.6], soft: 2 },
  bidri: { y: 0, middle: [35.292, -14.618], from: 0, to: 7.7, small: true, skins: ['garden0', 'garden1', 'garden2', 'garden3', 'calm', 'lattice', 'scales', 'chevron', 'make0', 'make1', 'makeback', 'satin', 'edge', 'filed'], shows: [0.62, 0.92, 1.7], black: 0.6, tone: [0.9, 0.97, 1.1], soft: 1.5 },
}

/** How much longer and wider a flame of this height stands in the floor than in the air. `far`: from the place in the floor to the flame; `steep`: the sine of the angle under which one looks down. */
export function spreadOf(high: number, far: number, steep: number, sharp: number): [wide: number, long: number] {
  const e = 2.4 * sharp * far; return [Math.hypot(1, (e * steep) / (0.33 * high)), Math.hypot(1, e / high)]
}
/** Whether nothing solid stands between a place in the floor and a flame; both from the axis, the heights from the floor. The program below reckons the same. */
export function clearTo(s: Still, q: readonly [number, number], f: readonly [number, number, number]): boolean {
  const dx = f[0] - q[0], dz = f[2] - q[1], a = dx * dx + dz * dz, t = a > 1e-6 ? Math.min(1, Math.max(0, -(q[0] * dx + q[1] * dz) / a)) : 0
  if (Math.hypot(q[0] + dx * t, q[1] + dz * t) < s.core) return false
  const w = (s.wall * Math.PI) / 180, S = Math.sin(w), C = Math.cos(w)
  for (const ex of [1, -1]) for (const ez of [1, -1]) {
    const n = [C * ex, -S * ez], a0 = q[0] * n[0] + q[1] * n[1], a1 = f[0] * n[0] + f[2] * n[1]; if (a0 * a1 >= 0) continue
    const k = a0 / (a0 - a1), r = (q[0] + dx * k) * S * ex + (q[1] + dz * k) * C * ez; if (r > 0 && (Math.abs(r - s.door[0]) > s.door[1] || f[1] * k > s.door[2])) return false
  }
  return true
}

const VS = `${HEAD}in vec3 position;in vec4 at;in float lit;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;uniform vec3 cameraPosition;uniform float uTime;uniform float uTall;uniform vec4 uStill;uniform vec4 uWalls;uniform vec3 uSkin;
out vec2 q;out float k;flat out float id;flat out float fire;flat out float own;out vec3 at_;out vec3 go_;
float clear_(vec2 a,vec3 f){vec2 d=f.xz-a;float t=clamp(-dot(a,d)/max(dot(d,d),1e-6),0.,1.),on=smoothstep(uStill.w,uStill.w+.15,length(a+d*t)),S=sin(uWalls.x),C=cos(uWalls.x);
  for(int i=0;i<4;i++){vec2 e=vec2((i&1)==0?1.:-1.,(i&2)==0?1.:-1.),n=vec2(C*e.x,-S*e.y);float a0=dot(a,n),a1=dot(f.xz,n);if(a0*a1>=0.)continue;float x=a0/(a0-a1),r=dot(a+d*x,vec2(S*e.x,C*e.y));if(r>0.)on*=smoothstep(uWalls.z,uWalls.z-.15,abs(r-uWalls.y))*smoothstep(uWalls.w,uWalls.w-.2,f.y*x);}
  return on;}
void main(){own=lit;fire=0.;q=vec2(0.);k=0.;id=0.;at_=vec3(0.);go_=vec3(0.,-1.,0.);gl_Position=vec4(2.,2.,2.,1.);
  vec3 F=(modelMatrix*vec4(at.xyz,1.)).xyz;float up=F.y-uStill.x,eye=cameraPosition.y-uStill.x;if(up<.02||eye<.05)return;
  vec2 go=F.xz-cameraPosition.xz,on=cameraPosition.xz+go*(eye/(eye+up));float rr=length(on);if(rr<uStill.y||rr>uStill.z)return;
  float seen=clear_(on,vec3(F.x,up,F.z));if(seen<=0.)return;
  float D=length(vec3(go,eye+up)),steep=(eye+up)/D,off=D*up/(eye+up),e=2.4*uSkin.y*off;
  id=fract(dot(at.xz,vec2(.7549,.5698))+at.y*.31);float tall=at.w*(1.+.07*sin(uTime*6.3+id*41.)+.05*sin(uTime*11.7+id*97.));
  vec4 c=viewMatrix*vec4(F.x,2.*uStill.x-F.y,F.z,1.);if(c.z>-.05)return;
  vec3 high=normalize(mat3(viewMatrix)*vec3(0.,1.,0.)),side=normalize(cross(high,-c.xyz)),lean=side*(.05*sin(uTime*3.1+id*63.)+.03*sin(uTime*7.9+id*29.))*tall;
  float px=2.*-c.z/(projectionMatrix[1][1]*uTall),wide=max(tall,px*1.6);vec2 more=sqrt(1.+vec2(e*steep/(.33*wide),e/wide)*vec2(e*steep/(.33*wide),e/wide));
  k=tall/wide;k*=seen*(.5+.5*pow(1.-steep,3.));q=vec2(position.x*2.,position.y);float breath=1.+.13*sin(uTime*.9+id*51.)+.06*sin(uTime*2.3+id*83.),long_=tall*6.*breath*max(1.,more.y*.6);
  vec3 p=c.xyz+side*(q.x*wide*1.1*more.x)-high*(q.y*1.18-.18)*max(long_,wide*4.5)+lean*q.y;vec4 s=projectionMatrix*vec4(p,1.);go_=transpose(mat3(viewMatrix))*p;
  /* It stands under the floor and is seen on it: each point has the depth of the floor before it, a finger's breadth up. So whatever stands on the floor hides it. */
  vec3 ray=vec3((s.x/s.w+projectionMatrix[2][0])/projectionMatrix[0][0],(s.y/s.w+projectionMatrix[2][1])/projectionMatrix[1][1],-1.);float z=-projectionMatrix[2][2]-projectionMatrix[3][2]*dot(high,ray)/(eye-.012);
  gl_Position=vec4(s.xy,z*s.w,s.w);}`

/** A flame as still oil shows it: bright where it meets the wick, drawn out downward, wider and softer the deeper it goes, with slow ripples across it and a warm glow about it. */
const FS = `${HEAD}in vec2 q;in float k;flat in float id;flat in float fire;flat in float own;in vec3 at_;in vec3 go_;uniform vec3 cameraPosition;uniform vec4 uStill;uniform vec4 uWalls;out vec4 o;uniform float uTime;uniform vec3 uFlame;${GIVE}${ONLY}
/* The metal sill of a door lies a little higher than the oil, and shows nothing. */
void main(){vec2 on=abs(cameraPosition.xz+go_.xz*((cameraPosition.y-uStill.x)/max(-go_.y,1e-4)));float turn=atan(on.x,on.y);if(turn>uWalls.x-.0237&&turn<uWalls.x+.0292&&abs(length(on)-uWalls.y)<uWalls.z+.06)discard;
  float t=(q.y-.153)/.847,d=max(t,0.),x=q.x+.10*d*sin(d*17.-uTime*1.7+id*40.)+.05*d*sin(d*31.-uTime*2.9+id*77.),w=mix(.15,.40,sqrt(d));
  float body=exp(-x*x/(w*w))*smoothstep(-.03,.05,t)*pow(max(1.-d,0.),1.5)*(1.-.35*d*(.5+.5*sin(d*23.-uTime*1.3+id*29.)));
  float edge=(1.-smoothstep(.55,1.,abs(q.x)))*(1.-smoothstep(.55,1.,d))*smoothstep(0.,.16,q.y),halo=exp(-(q.x*q.x*4.5+(t-.2)*(t-.2)*7.))*edge;
  vec3 c=mix(vec3(1.,.62,.22),vec3(.85,.27,.045),smoothstep(0.,.55,d))*(uFlame.x*.20*body*edge)+vec3(1.,.42,.10)*(.05*halo);o=only(give(c*k*own));}`

/** Takes the flames as they are drawn, the same list, and gives them back in the floor. They go together: the program with the shape. */
export function doubled(room: string, flames: THREE.Mesh): THREE.Mesh | null {
  const s = STILL[room]; if (!s) return null
  const m = new THREE.Mesh(flames.geometry, raw(VS, FS, { ...(flames.material as THREE.RawShaderMaterial).uniforms, uStill: { value: new THREE.Vector4(s.y, s.from, s.to, s.core) }, uWalls: { value: new THREE.Vector4((s.wall * Math.PI) / 180, ...s.door) }, uSkin: { value: new THREE.Vector3(s.f0, s.sharp, 0) } }, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor }))
  m.name = `${flames.name} in the floor`; m.frustumCulled = false; m.renderOrder = 12; flames.geometry.addEventListener('dispose', () => (m.material as THREE.Material).dispose()); return m
}

/* The shapes of the room turned over at the floor. They stand under it and are seen on it: their depth is that of the floor before them, and a very little nearer the nearer they are themselves. So whatever stands on the floor hides them, and they hide each other. */
const UNDER = 'under the oil'
/** `w` is a point as it is built; what is drawn is its image in the oil. */
export const TURN_OVER = `w.y=2.*uStill.x-w.y;vec4 s=projectionMatrix*(viewMatrix*w);vec3 high=mat3(viewMatrix)*vec3(0.,1.,0.);float eye=max(cameraPosition.y-uStill.x,.05);
  /* The depth of a level floor is even across the picture; times w it is so in every triangle, also where one passes behind the eye. */
  float A=projectionMatrix[0][0],B=projectionMatrix[1][1],n=projectionMatrix[3][2]/eye;
  float zf=-projectionMatrix[2][2]*s.w-n*(high.x*(s.x+projectionMatrix[2][0]*s.w)/A+high.y*(s.y+projectionMatrix[2][1]*s.w)/B-high.z*s.w);
  gl_Position=vec4(s.xy,zf-.004*(s.w-s.z),s.w);`
const OVER_VS = `${HEAD}in vec3 position;in vec3 normal;in vec2 uv;in vec2 uv1;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;uniform vec3 cameraPosition;uniform vec4 uStill;out vec3 vW;out vec3 vN;out vec2 vUv;out vec2 vL;invariant gl_Position;
void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vUv=uv;vL=uv1;vN=mat3(modelMatrix)*normal;${TURN_OVER}}`
export const OVER_CUT = `if(vW.y<uStill.x+.004)discard;vec3 go=vW-cameraPosition;float up=vW.y-uStill.x,eye=cameraPosition.y-uStill.x;vec2 on=cameraPosition.xz+go.xz*(eye/(eye+up));float rr=length(on-uMiddle);if(eye<.05||rr<uStill.y||rr>uStill.z)discard;`
/** The floor of the two halls tells itself what stands over it (rowson.ts); here it is left out. */
const NOT_HALLS = `
#ifdef HALLS
if(atan(abs(on.x),abs(on.y))<.193)discard;
#endif
`
/** A thin leaf with a face on either side, a finger's breadth apart: nearer than the depth in the floor tells apart, so both came through in patches. Only the face turned to the eye in the floor is drawn. */
export const LEAVES: readonly string[] = ['shaft-leaf']
const ONE_FACE = `
#ifdef LEAF
if(dot(vN,vec3(cameraPosition.x,2.*uStill.x-cameraPosition.y,cameraPosition.z)-vW)<=0.)discard;
#endif
`
/** Of what stands behind a wall the floor shows only what one sees through its opening. */
const BEHIND_WALL = `
#ifdef WALL
if(abs(vW.z)<WALL.x){float side=on.y<0.?-1.:1.,t=(WALL.x*side-on.y)/(vW.z-on.y);if(abs(on.y)<=WALL.x||abs(mix(on.x,vW.x,t))>WALL.y||up*t>WALL.z)discard;}
#endif
`
/** Whether a place in the floor shows this point, both from the axis and the height from the floor. The program above reckons the same. */
export function pastWall([at, half, high]: readonly [number, number, number], q: readonly [x: number, z: number], p: readonly [x: number, y: number, z: number]): boolean {
  if (Math.abs(p[2]) >= at) return true; if (Math.abs(q[1]) <= at) return false; const t = (at * Math.sign(q[1]) - q[1]) / (p[2] - q[1]); return Math.abs(q[0] + (p[0] - q[0]) * t) <= half && p[1] * t <= high
}
const inHall = (m: THREE.Mesh) => { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld), z = Math.min(Math.abs(b.min.z), Math.abs(b.max.z)); return b.min.z * b.max.z > 0 && Math.max(Math.abs(b.min.x), Math.abs(b.max.x)) < Math.max(z, 11) * 0.23 }
const DEEP_FS = `${HEAD}in vec3 vW;in vec3 vN;out vec4 o;uniform vec3 cameraPosition;uniform vec4 uStill;uniform vec2 uMiddle;void main(){${OVER_CUT}${NOT_HALLS}${BEHIND_WALL}${ONE_FACE}o=vec4(0.);}`
const OVER_FS = `${HEAD}in vec3 vW;in vec3 vN;in vec2 vUv;in vec2 vL;out vec4 o;uniform vec3 cameraPosition;uniform vec4 uStill;uniform vec2 uMiddle;uniform vec4 uShows;uniform vec3 uTone;uniform sampler2D uLight;uniform sampler2D uColour;uniform vec2 uTile;uniform vec3 uTint;${GIVE}
#ifdef ROWS
${ROWS_ON}
#endif
void main(){${OVER_CUT}${NOT_HALLS}${BEHIND_WALL}${ONE_FACE}float steep=(eye+up)/length(vec3(go.xz,eye+up)),k=mix(uShows.x,uShows.y,pow(1.-steep,3.))*exp(-up/uShows.z),soft=smoothstep(.2,1.8,up);
  vec3 c=textureLod(uColour,vUv*uTile,uShows.w*(1.+soft)).rgb*uTint*(textureLod(uLight,vL,uShows.w*soft).rgb
#ifdef ROWS
  +rowsOn(vW,normalize(vN),normalize(vN))
#endif
  )*2.*uTone;o=vec4(give(c).rgb*k,k);}`

/** The same shape, known by where its mirrored picture lies: so what is out of sight in the floor is not drawn. */
function seenBelow(m: THREE.Mesh, y: number): THREE.BufferGeometry {
  const from = m.geometry, g = new THREE.BufferGeometry(); g.setIndex(from.index); for (const k of ['position', 'normal', 'uv', 'uv1']) g.setAttribute(k, from.getAttribute(k)); g.setDrawRange(from.drawRange.start, from.drawRange.count)
  if (!from.boundingSphere) from.computeBoundingSphere(); const ball = from.boundingSphere!.clone(), at = ball.center.applyMatrix4(m.matrixWorld); at.y = 2 * y - at.y; at.applyMatrix4(new THREE.Matrix4().copy(m.matrixWorld).invert()); g.boundingSphere = ball
  from.addEventListener('dispose', () => g.dispose()); return g
}

/** On which side of the halls a shape stands: 1 where x is positive, -1 where it is negative, 0 on both. */
const sideOf = (m: THREE.Mesh) => { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld); return b.min.x > -0.5 ? 1 : b.max.x < 0.5 ? -1 : 0 }
/** Gives the shapes that the oil shows a second, dark drawing under the floor. It is shown and taken away with the shape. */
export function turnedOver(room: string, root: THREE.Object3D, small: boolean): THREE.Mesh[] {
  const s = turnedIn(room), own: THREE.Mesh[] = [], halls = room === 'lamp'; if (!s || (s.small && !small)) return own; const only = { ...(halls && { HALLS: '' }), ...(s.wall && { WALL: `vec3(${s.wall.map((k) => k.toFixed(2)).join(',')})` }) }
  root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !m.name.startsWith(UNDER) && s.skins.includes((m.material as THREE.Material).userData?.skin) && m.geometry.getAttribute('uv1') && !(halls && inHall(m)) && !m.children.some((c) => c.name.startsWith(UNDER))) own.push(m) })
  const still = { value: new THREE.Vector4(s.y, s.from, s.to, 0) }, middle = { value: new THREE.Vector2(...s.middle) }, back = THREE.BackSide /* turned over, a face looks the other way */
  const depth = (side: THREE.Side, more = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: OVER_VS, fragmentShader: DEEP_FS, uniforms: { uStill: still, uMiddle: middle }, defines: { ...only, ...more }, colorWrite: false, transparent: true, side }), deep = depth(back), both = depth(THREE.DoubleSide), thin = depth(THREE.DoubleSide, { LEAF: '' }), made = new Map<THREE.Material, THREE.RawShaderMaterial>()
  const copy = (m: THREE.Mesh, stuff: THREE.Material, order: number) => { const d = new THREE.Mesh(seenBelow(m, s.y), stuff); d.name = `${UNDER} ${m.name}`; d.renderOrder = order; d.raycast = () => {}; d.matrixAutoUpdate = d.matrixWorldAutoUpdate = false; d.matrixWorld = m.matrixWorld; d.userData.side = sideOf(m); m.add(d); return d }
  return own.flatMap((m) => {
    const from = m.material as THREE.RawShaderMaterial, leaf = LEAVES.includes(from.userData.skin), { uLight, uColour, uTile, uTint, uExpo } = from.uniforms; let x = made.get(from)
    if (!x) { made.set(from, (x = raw(OVER_VS, OVER_FS, { uLight, uColour, uTile, uTint, uExpo, ...(from.uniforms.uRival && { uRival: from.uniforms.uRival }), uStill: still, uMiddle: middle, uTone: { value: new THREE.Vector3(...(s.tone ?? [1, 1, 1])) }, uShows: { value: new THREE.Vector4(s.shows[0], s.shows[1], s.shows[2] * (s.clear?.includes(from.userData.skin) ? 3 : 1), s.soft) }, ...(from.uniforms.uRows && { uRows: from.uniforms.uRows, uRowsWall: from.uniforms.uRowsWall, uRowsTone: from.uniforms.uRowsTone }) }, { defines: { ...only, ...(from.uniforms.uRows && { ROWS: '' }), ...(leaf && { LEAF: '' }) }, side: leaf || from.side === THREE.DoubleSide ? THREE.DoubleSide : back, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }))); from.addEventListener('dispose', () => { x!.dispose(); deep.dispose(); both.dispose(); thin.dispose() }) }
    return [copy(m, leaf ? thin : from.side === THREE.DoubleSide ? both : deep, 11.4), copy(m, x, 11.5)]
  })
}

/** From within a hall the rooms beside it are seen through the doors only, and so are their shapes in the oil: a door out of sight, and they are not drawn. */
const view = new THREE.Frustum(), seenBy = new THREE.Matrix4(), door = new THREE.Sphere(), spot = new THREE.Vector3()
export function throughDoors(room: string, shapes: readonly THREE.Mesh[], camera: THREE.Camera) {
  const s = STILL[room]; if (!s || !shapes.length) return; const eye = spot.setFromMatrixPosition(camera.matrixWorld), r = Math.hypot(eye.x, eye.z), within = r > s.core && r < 22.6 && Math.atan2(Math.abs(eye.x), Math.abs(eye.z)) < 0.193, z = Math.sign(eye.z), seen = [true, true]
  if (within) { view.setFromProjectionMatrix(seenBy.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); [1, -1].forEach((x, i) => { seen[i] = false; for (let a = 0; a < 9 && !seen[i]; a++) for (let b = 0; b < 7 && !seen[i]; b++) { const q = s.door[0] + (a / 4 - 1) * s.door[1]; door.set(spot.set(x * q * Math.sin(0.192), s.y + (b / 6) * (s.door[2] + 0.5), z * q * Math.cos(0.192)), 0.3); seen[i] = view.intersectsSphere(door) } }) }
  for (const m of shapes) { const x = (m.userData.side as number | undefined) ?? 0; m.visible = x > 0 ? seen[0] : x < 0 ? seen[1] : seen[0] || seen[1] }
}

/** The light of an opening as the oil shows it: the sill, and the white and gold tiers of the great lamp as one soft upright glow, without an edge; and a faint glow about it, which also takes the hardness from the strips of wall beside the gate. */
const LIT_FS = `${HEAD}in vec3 vW;in vec2 vUv;out vec4 o;uniform vec3 cameraPosition;uniform vec4 uStill;uniform vec2 uMiddle;uniform vec4 uShows;uniform vec3 uLit;uniform float uOpen;${GIVE}
void main(){${OVER_CUT}if((cameraPosition.z-vW.z)*vW.z<=0.)discard;float steep=(eye+up)/length(vec3(go.xz,eye+up)),k=mix(uShows.x,uShows.y,pow(1.-steep,3.))*exp(-up/uShows.z),x=abs(vW.x-uMiddle.x)/uLit.y,h=up/uLit.z;
  if(vUv.x>.5){k*=.30*exp(-x*x*1.1)*(1.-smoothstep(1.2,1.9,x))*(1.-smoothstep(.5,1.3,h));k*=uOpen;o=vec4(give(vec3(.42,.235,.095)).rgb*k,k*.4);return;}
  /* What one sees through the gate, as soft as oil shows it: the pale floor at the sill, the dark edge of the table, on it the great lamp in two tiers of gold, four lit niches below and three above with a flame at the foot of each, and the blue of the night in the lattice beside it. */
#define G(a,s) exp(-(a)*(a)/((s)*(s)))
  float tower=(1.-smoothstep(.37,.47,x))*smoothstep(.38,.46,h),niche=(G(x-.14,.062)+G(x-.37,.055))*G(h-.555,.06)+(G(x,.065)+G(x-.28,.062))*G(h-.80,.06),flame=(G(x-.14,.028)+G(x-.37,.026))*G(h-.515,.035)+(G(x,.028)+G(x-.28,.028))*G(h-.76,.035),band=G(h-.675,.028)+.8*G(h-.455,.022),open=(1.-smoothstep(.80,1.1,x))*(1.-smoothstep(.86,1.12,h));
  vec3 c=vec3(.50,.40,.29)*(1.-smoothstep(.10,.30,h))+vec3(.16,.085,.03)*smoothstep(.24,.32,h)*(1.-smoothstep(.38,.44,h))+tower*(vec3(.17,.095,.035)+vec3(.62,.40,.17)*band+vec3(2.6,1.65,.70)*niche)+vec3(.035,.06,.13)*smoothstep(.47,.6,x)*smoothstep(.36,.5,h);
  k*=open;/* Before shut leaves nothing shines: the oil is dark there, as the plate over it is. */ o=vec4((give(c).rgb+give(vec3(6.,4.,1.8)).rgb*exp(up/uShows.z*.67)*flame*tower)*k*uOpen,k);}`

const BLACK_VS = `${HEAD}in vec3 position;uniform mat4 modelMatrix;uniform mat4 viewMatrix;uniform mat4 projectionMatrix;out vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*(viewMatrix*w);}`
const BLACK_FS = `${HEAD}in vec3 vW;out vec4 o;uniform vec3 cameraPosition;uniform vec4 uStill;uniform vec2 uMiddle;uniform float uBlack;void main(){vec3 d=normalize(cameraPosition-vW);o=vec4(0.,0.,0.,uBlack*pow(1.-clamp(d.y,0.,1.),2.)*(1.-smoothstep(uStill.z-.06,uStill.z,length(vW.xz-uMiddle))));}`
/** What takes the grey from a black floor, before anything is drawn into it: one square just over it. */
function blackOf(s: Turned): THREE.Mesh {
  const g = new THREE.PlaneGeometry(2 * s.to, 2 * s.to).rotateX(-Math.PI / 2).translate(s.middle[0], s.y + 0.002, s.middle[1])
  const m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: BLACK_VS, fragmentShader: BLACK_FS, uniforms: { uStill: { value: new THREE.Vector4(s.y, s.from, s.to, 0) }, uMiddle: { value: new THREE.Vector2(...s.middle) }, uBlack: { value: s.black } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }))
  m.name = `${UNDER} the black`; m.renderOrder = 11.3; m.raycast = () => {}; return m
}
/** How much of its shine an opening gives: as far as its leaves are open, and nothing behind a closed plate. */
export const openOf = (leaves: number, plate: number) => Math.min(1, Math.max(0, leaves)) * (1 - Math.min(1, Math.max(0, plate)))
/** The shine of the lit openings of a room, both in one shape, as loud as the frames about them, or the black of a floor; null where there is neither. */
export function shineOf(room: string, root: THREE.Object3D, small: boolean): THREE.Mesh | null {
  const s = turnedIn(room); if (!s || (s.small && !small)) return null; if (s.black) return blackOf(s); if (!s.lit) return null
  let expo: THREE.IUniform | undefined; root.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.RawShaderMaterial | undefined; if (!expo && s.skins.includes(m?.userData?.skin)) expo = m!.uniforms?.uExpo }); if (!expo) return null
  const [at, half, high] = s.lit, P: number[] = [], U: number[] = [], I: number[] = []
  for (const way of [-1, 1]) for (const [glow, far, w, h] of [[0, at, half * 1.1, high], [1, s.from + 0.005, half * 1.9, high * 1.3]] as const) { const n = P.length / 3; for (const [x, y] of [[-w, 0], [w, 0], [w, h], [-w, h]]) { P.push(s.middle[0] + x, s.y + y, s.middle[1] + way * far); U.push(glow, 0) } I.push(n, n + 1, n + 2, n, n + 2, n + 3) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('uv1', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I)
  const m = new THREE.Mesh(g, raw(OVER_VS, LIT_FS, { uExpo: expo, uRival: rivalOf(room), uStill: { value: new THREE.Vector4(s.y, s.from, s.to, 0) }, uMiddle: { value: new THREE.Vector2(...s.middle) }, uShows: { value: new THREE.Vector4(...s.shows, s.soft) }, uLit: { value: new THREE.Vector3(at, half, high) }, uOpen: { value: 0 } }, { side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }))
  m.name = `${UNDER} the lit gates`; m.userData.shines = room.replace(/^shaft-|-far$/g, ''); m.frustumCulled = false; m.renderOrder = 11.6; m.raycast = () => {}; return m
}
