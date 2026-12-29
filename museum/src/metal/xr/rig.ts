import { plainId } from '../world/twins'
import * as THREE from 'three'
import type { Engine } from '../engine/engine'
import { get } from '../engine/state'
import { tr } from '../i18n'
import { OWN_LAYER } from '../live-visitors/lights'
import { groundY, walkable } from '../world/plan'
import { setting } from '../sutradhar/lines'
import { shutAt } from '../sutradhar/shown'
import { arc, pointedAt, SNAP, standOn, toMuseum, turnBy, type Floor, type V3 } from './aim'
import { CARD, drawCard } from './card'

const VS = `precision highp float;uniform mat4 projectionMatrix,viewMatrix,modelMatrix;in vec3 position;in vec2 uv;out vec2 v;void main(){v=uv;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}`
const FS = `precision highp float;uniform vec3 uCol;uniform sampler2D uMap;uniform float uHas,uK;in vec2 v;out vec4 o;void main(){vec3 c=(uHas>.5?pow(texture(uMap,v).rgb,vec3(2.2)):uCol)*uK;o=vec4(c/(1.+max(c.r,max(c.g,c.b))),1.);}`
const own = (col: [number, number, number], map: THREE.Texture | null = null) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, uniforms: { uCol: { value: new THREE.Vector3(...col) }, uMap: { value: map }, uHas: { value: map ? 1 : 0 }, uK: { value: 1 } } })
const lend = (gl: THREE.WebGLRenderer, to: THREE.WebGLRenderTarget, fb: WebGLFramebuffer | null | undefined) => (gl as unknown as { setRenderTargetFramebuffer(t: THREE.WebGLRenderTarget, f: WebGLFramebuffer | null | undefined): void }).setRenderTargetFramebuffer(to, fb)
/** How fast a stick turns whoever chose not to be turned in steps, in radians a second at its edge. */
const SMOOTH = 2.2
interface Hand { src: XRInputSource; ray: THREE.Mesh; aiming: boolean; turned: boolean }

export async function runHeadset(e: Engine, session: XRSession, onEnd: () => void): Promise<void> {
  const ctx = e.gl.getContext() as WebGL2RenderingContext; await ctx.makeXRCompatible()
  const layer = new XRWebGLLayer(session, ctx, { antialias: false, depth: false, stencil: false, alpha: false, framebufferScaleFactor: e.tier === 'low' ? 0.7 : e.tier === 'medium' ? 0.85 : 1 })
  await session.updateRenderState({ baseLayer: layer, depthNear: e.camera.near, depthFar: e.camera.far })
  const space = await session.requestReferenceSpace('local-floor'), v = e.visitor
  const eye = () => { const to = new THREE.WebGLRenderTarget(layer.framebufferWidth, layer.framebufferHeight, { depthBuffer: false }), cam = new THREE.PerspectiveCamera(); lend(e.gl, to, layer.framebuffer); to.scissorTest = true; cam.layers.enable(OWN_LAYER); return { cam, to } }
  const eyes = [eye(), eye()], all = new THREE.Group(); all.name = 'headset'
  const rayMat = own([1, 0.72, 0.4]), arcMat = own([1, 0.72, 0.4]), dots = [...Array(30)].map(() => new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), arcMat)), ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.27, 40).rotateX(-Math.PI / 2), arcMat), slabMat = own([1, 1, 1]), slab = new THREE.Mesh(new THREE.PlaneGeometry(CARD.metres, (CARD.metres * CARD.h) / CARD.w), slabMat)
  all.add(...dots, ring, slab); all.traverse((o) => { o.layers.set(OWN_LAYER); o.frustumCulled = false; o.visible = o === all }); e.camera.layers.enable(OWN_LAYER); e.scene.add(all)
  const hands = new Map<XRInputSource, Hand>(), handOf = (src: XRInputSource) => { let h = hands.get(src); if (!h) { const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.003, 1.2, 6).rotateX(-Math.PI / 2).translate(0, 0, -0.62), rayMat); ray.layers.set(OWN_LAYER); ray.frustumCulled = false; all.add(ray); hands.set(src, (h = { src, ray, aiming: false, turned: false })) } return h }

  let floor: Floor = { x: v.pos.x, y: groundY(v.pos.x, v.pos.z, v.pos.y), z: v.pos.z, turn: -v.yaw }, head = { x: 0, y: 1.6, z: 0 }, first = true, last = 0, shade = 0, goal: { to: V3 } | { turn: number } | null = null, story = '', gone = false, size = 0
  const pos = new THREE.Vector3(), q = new THREE.Quaternion(), turnQ = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0)
  const place = (o: THREE.Object3D, t: XRRigidTransform) => { o.position.set(...toMuseum(floor, t.position)); o.quaternion.copy(turnQ.setFromAxisAngle(UP, floor.turn)).multiply(q.set(t.orientation.x, t.orientation.y, t.orientation.z, t.orientation.w)); o.updateMatrixWorld() }
  const pointing = (o: THREE.Object3D): [V3, V3] => { pos.set(0, 0, -1).applyQuaternion(o.quaternion); return [o.position.toArray(), pos.toArray()] }
  /** Nobody leaps through the closed door of a bell that is still on its way. */
  const open = ([x, y, z]: V3) => !shutAt(x, z, y) && e.house.doors.lets(v.pos, { x, y, z }), go = (to: V3) => { if (open(to)) goal ??= { to } }
  const close = () => { story = ''; slab.visible = false }
  const tell = async (id: string) => {
    const p = get().pieces.find((k) => k.id === id && !k.held); if (!p) return
    story = id; const c = await drawCard(p, tr()); if (story !== id || gone) return
    slabMat.uniforms.uMap.value?.dispose(); const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; slabMat.uniforms.uMap.value = t; slabMat.uniforms.uHas.value = 1
    const f = pos.set(0, 0, -1).applyQuaternion(e.camera.quaternion).setY(0).normalize().clone(), r = f.clone().cross(UP), h = e.camera.position
    slab.position.copy(h).addScaledVector(f, 1.3).addScaledVector(r, 0.5); slab.position.y = Math.max(floor.y + 0.75, h.y - 0.12); slab.lookAt(h.x, slab.position.y, h.z); slab.updateMatrixWorld(); slab.visible = true
  }
  const ray = new THREE.Raycaster(); ray.layers.enable(OWN_LAYER)
  const press = (ev: XRInputSourceEvent) => {
    const t = ev.frame.getPose(ev.inputSource.targetRaySpace, space)?.transform; if (!t) return
    const o = new THREE.Object3D(); place(o, t); const [from, dir] = pointing(o); ray.set(new THREE.Vector3(...from), new THREE.Vector3(...dir))
    if (slab.visible && ray.intersectObject(slab).length) return close()
    const id = pointedAt(from, dir, [...e.placed.values()].filter((k) => k.far && !k.piece.held).map((k) => ({ id: plainId(k.piece.id), slot: k.slot.id, height: k.tall, radius: k.radius, x: k.mid.x, y: k.mid.y - k.tall / 2, z: k.mid.z })))
    if (id) { if (id === story) close(); else void tell(id) } else { const a = arc(from, dir, e.obstacles(), 11); if (a.land) go(a.land) }
  }
  session.addEventListener('select', press)

  function sticks(dt: number, frame: XRFrame) {
    for (const [src, h] of hands) if (![...session.inputSources].includes(src)) { all.remove(h.ray); h.ray.geometry.dispose(); hands.delete(src) }
    for (const d of dots) d.visible = false; ring.visible = false
    for (const src of session.inputSources) {
      const t = frame.getPose(src.targetRaySpace, space)?.transform, h = handOf(src); h.ray.visible = !!t && src.targetRayMode === 'tracked-pointer'; if (!t) continue
      place(h.ray, t); const a = src.gamepad?.axes ?? [], x = a[2] ?? 0, y = a[3] ?? 0
      if (setting('walking', 'headsetTurn') === 'smooth') { if (Math.abs(x) > 0.2 && Math.abs(y) < 0.6) floor = turnBy(floor, head, -Math.sign(x) * (Math.abs(x) - 0.2) * SMOOTH * dt) }
      else if (Math.abs(x) > 0.6 && Math.abs(y) < 0.6 && !h.turned) { h.turned = true; goal ??= { turn: x > 0 ? -SNAP : SNAP } } else if (Math.abs(x) < 0.3) h.turned = false
      if (y < -0.6) h.aiming = true
      if (!h.aiming) continue
      const [from, dir] = pointing(h.ray), found = arc(from, dir, e.obstacles()), way = found.land && !open(found.land) ? { ...found, land: null } : found
      if (y > -0.3) { h.aiming = false; if (way.land) go(way.land); continue }
      way.path.slice(0, dots.length).forEach((p, i) => { dots[i].visible = i > 0; dots[i].position.set(...p); dots[i].updateMatrixWorld() }); arcMat.uniforms.uCol.value.set(...(way.land ? [1, 0.72, 0.4] : [0.5, 0.12, 0.08])); if (way.land) { ring.visible = true; ring.position.set(way.land[0], way.land[1] + 0.03, way.land[2]); ring.updateMatrixWorld() }
    }
    if (goal) { shade = Math.min(1, shade + dt / 0.1); if (shade === 1) { floor = 'to' in goal ? standOn(floor, head, goal.to) : turnBy(floor, head, goal.turn); goal = null; if (slab.visible && slab.position.distanceTo(e.camera.position) > 3) close(); e.post.snap = true } } else shade = Math.max(0, shade - dt / 0.1)
  }
  function draw(now: number, frame: XRFrame) {
    if (gone) return
    session.requestAnimationFrame(draw); const view = frame.getViewerPose(space); if (!view) return
    const dt = last ? Math.min(0.05, Math.max(0.001, (now - last) / 1000)) : 0.011; last = now; head = view.transform.position
    if (first) { first = false; floor = standOn(floor, head, [v.pos.x, floor.y, v.pos.z]); const o = view.transform.orientation; floor = turnBy(floor, head, -Math.atan2(2 * (o.w * o.y + o.x * o.z), 1 - 2 * (o.y * o.y + o.x * o.x))); e.post.snap = true }
    sticks(dt, frame)
    place(e.camera, view.transform); const c = e.camera.position, under = groundY(c.x, c.z, floor.y), inside = walkable(c.x, c.z, under)
    v.pos.set(c.x, floor.y, c.z); pos.set(0, 0, -1).applyQuaternion(e.camera.quaternion); v.yaw = Math.atan2(pos.x, -pos.z)
    if (inside) floor.y += (under - floor.y) * (1 - Math.exp(-dt * 10))
    e.post.fade = (1 - shade) * (inside ? 1 : 0.12)
    const k = 1; rayMat.uniforms.uK.value = 0.35 * k; arcMat.uniforms.uK.value = 0.7 * k; slabMat.uniforms.uK.value = 0.75 * k
    e.eyes = view.views.slice(0, 2).map((w, i) => {
      const p = layer.getViewport(w)!, { cam, to } = eyes[i]; if (p.width * 10000 + p.height !== size) { size = p.width * 10000 + p.height; e.post.scene.samples = 4; e.post.scene.dispose(); e.post.size(p.width, p.height) }
      place(cam, w.transform); cam.projectionMatrix.fromArray(w.projectionMatrix); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); to.viewport.set(p.x, p.y, p.width, p.height); to.scissor.copy(to.viewport); return { cam, to }
    })
    e.frame(dt)
  }
  session.addEventListener('end', () => {
    gone = true; e.eyes = null; e.rig = null; e.post.lens = 1; e.post.fade = 1; e.post.snap = true; e.scene.remove(all); all.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose() }); for (const m of [rayMat, arcMat, slabMat]) m.dispose(); slabMat.uniforms.uMap.value?.dispose(); e.gl.setRenderTarget(null); for (const x of eyes) { lend(e.gl, x.to, undefined); x.to.dispose() }
    const { x, z } = v.pos, y = groundY(x, z, floor.y), ok = walkable(x, z, y, e.obstacles()); e.hold(false); e.post.scene.samples = e.post.samples; e.post.scene.dispose(); e.resize(); if (get().phase === 'walk') { if (ok) v.place(x, z, (v.yaw * 180) / Math.PI, 0, y); else v.goTo(get().zone) } onEnd()
  }, { once: true })
  e.hold(true); e.post.lens = 0; e.rig = () => {}; session.requestAnimationFrame(draw)
}
