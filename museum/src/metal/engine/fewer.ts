import * as THREE from 'three'
import type { Tier } from './state'

interface Held { __webglTexture?: WebGLTexture }
/** Pictures that lie on the card unpressed, with all their sizes: four bytes a point. */
export const weightOf = (t: THREE.Texture) => { const { width: w = 0, height: h = 0 } = (t.userData.lies ?? t.image ?? {}) as { width?: number; height?: number }; return w * h * 4 * (t.generateMipmaps ? 4 / 3 : 1) }

/** The words of the library for the card. */
const WORD: Record<number, number> = { [THREE.RepeatWrapping]: 0x2901, [THREE.ClampToEdgeWrapping]: 0x812f, [THREE.MirroredRepeatWrapping]: 0x8370, [THREE.NearestFilter]: 0x2600, [THREE.LinearFilter]: 0x2601, [THREE.NearestMipmapNearestFilter]: 0x2700, [THREE.LinearMipmapNearestFilter]: 0x2701, [THREE.NearestMipmapLinearFilter]: 0x2702, [THREE.LinearMipmapLinearFilter]: 0x2703 }
/** Cards that have shown once that such a picture can be copied. */
const can = new WeakMap<object, boolean>()

/**
 * Takes the `k` largest sizes of a picture off the card. The smaller ones are copied on the card itself, point for point, so what is drawn from them stays the same.
 * `moved`: two pictures of one file may be one on the card; both are led to the smaller one.
 * The card is asked nothing on the way: every question waits until it has done all it was given before, up to a second while rooms are coming, and the picture stands still. What it would answer is known.
 * Only for pictures of eight bits with all their sizes; any other stays as it is, and the answer is 0.
 */
export function fewer(by: THREE.WebGLRenderer, t: THREE.Texture, k: number, moved: Map<WebGLTexture, WebGLTexture> = new Map()): number {
  const lies = (t.userData.lies ?? t.image) as { width: number; height: number } | null, held = by.properties.get(t) as Held, old = held.__webglTexture
  if (!lies?.width || !old || !t.generateMipmaps || t.format !== THREE.RGBAFormat || t.type !== THREE.UnsignedByteType || t.colorSpace !== THREE.NoColorSpace) return 0
  const gl = by.getContext() as WebGL2RenderingContext, all = Math.floor(Math.log2(Math.max(lies.width, lies.height))) + 1; k = Math.min(k, all - 1); if (k < 1) return 0
  const there = moved.get(old); if (there) { held.__webglTexture = there; t.userData.lies = { width: Math.max(1, lies.width >> k), height: Math.max(1, lies.height >> k) }; return k }
  const size = (l: number): [number, number] => [Math.max(1, lies.width >> l), Math.max(1, lies.height >> l)], [w, h] = size(k), s = by.state, own: [number, number][] = [[gl.TEXTURE_WRAP_S, WORD[t.wrapS]], [gl.TEXTURE_WRAP_T, WORD[t.wrapT]], [gl.TEXTURE_MIN_FILTER, WORD[t.minFilter]], [gl.TEXTURE_MAG_FILTER, WORD[t.magFilter]]], more = gl.getExtension('EXT_texture_filter_anisotropic')
  if (more && t.anisotropy > 1) own.push([more.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(t.anisotropy, by.capabilities.getMaxAnisotropy())])
  const to = gl.createTexture(), from = gl.createFramebuffer(); if (!to || !from) return 0
  s.activeTexture(gl.TEXTURE0); s.bindTexture(gl.TEXTURE_2D, to); gl.texStorage2D(gl.TEXTURE_2D, all - k, gl.RGBA8, w, h); for (const [q, v] of own) gl.texParameterf(gl.TEXTURE_2D, q, v)
  s.bindFramebuffer(gl.READ_FRAMEBUFFER, from); let good = can.get(gl) ?? true
  for (let l = k; l < all && good; l++) { gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, old, l); if (!can.has(gl)) can.set(gl, (good = gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE)); if (good) gl.copyTexSubImage2D(gl.TEXTURE_2D, l - k, 0, 0, 0, 0, ...size(l)) }
  s.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.deleteFramebuffer(from); s.unbindTexture()
  if (!good) { gl.deleteTexture(to); return 0 }
  moved.set(old, to); gl.deleteTexture(old); held.__webglTexture = to; t.userData.lies = { width: w, height: h }; return k
}

/** The longest side below High of the pictures that say how a work shines, in points. One of 8192 takes 358 MB on the card, one of this 89. */
const LONG = 4096
/** What `lay` will take on the card for these pictures, bytes. */
export function takes(maps: Iterable<THREE.Texture>, tier: Tier, fine: ReadonlySet<THREE.Texture> = new Set()): number {
  const groups = new Map<unknown, THREE.Texture[]>(); for (const t of maps) { const l = groups.get(t.source); if (l) l.push(t); else groups.set(t.source, [t]) }
  return [...groups.values()].reduce((n, l) => { const { width, height } = l[0].image as { width: number; height: number }; return n + weightOf(l[0]) / (tier !== 'high' && !l.some((t) => fine.has(t)) && Math.max(width, height) > LONG ? 4 : 1) }, 0)
}
/** Lays the pictures of a file on the card and notes how large they lie there. Below High one that is longer than LONG gives up its largest size before the next is laid; a card that cannot copy it keeps it whole. `fine`: colour and relief, whose points one still sees through the lens from nearby; they stay as they came. Pictures of one source are one on the card, so they are laid together. */
export function lay(by: THREE.WebGLRenderer, maps: Iterable<THREE.Texture>, tier: Tier, fine: ReadonlySet<THREE.Texture> = new Set()) {
  const groups = new Map<unknown, THREE.Texture[]>(); for (const t of maps) { const l = groups.get(t.source); if (l) l.push(t); else groups.set(t.source, [t]) }
  for (const l of groups.values()) {
    for (const t of l) { by.initTexture(t); const { width, height } = t.image as { width: number; height: number }; t.userData.lies = { width, height } }
    const moved = new Map<WebGLTexture, WebGLTexture>(); if (tier !== 'high' && !l.some((t) => fine.has(t))) for (const t of l) if (Math.max(t.userData.lies.width, t.userData.lies.height) > LONG) fewer(by, t, 1, moved)
  }
}
