import * as THREE from 'three'

interface Held { __webglTexture?: WebGLTexture }
/** Pictures that lie on the card unpressed, with all their sizes: four bytes a point. */
export const weightOf = (t: THREE.Texture) => { const { width: w = 0, height: h = 0 } = (t.userData.lies ?? t.image ?? {}) as { width?: number; height?: number }; return w * h * 4 * (t.generateMipmaps ? 4 / 3 : 1) }

/**
 * Takes the `k` largest sizes of a picture off the card. The smaller ones are copied on the card itself, point for point, so what is drawn from them stays the same.
 * `moved`: two pictures of one file may be one on the card; both are led to the smaller one.
 * Only for pictures of eight bits with all their sizes; any other stays as it is, and the answer is 0.
 */
export function fewer(by: THREE.WebGLRenderer, t: THREE.Texture, k: number, moved: Map<WebGLTexture, WebGLTexture> = new Map()): number {
  const lies = (t.userData.lies ?? t.image) as { width: number; height: number } | null, held = by.properties.get(t) as Held, old = held.__webglTexture
  if (!lies?.width || !old || !t.generateMipmaps || t.format !== THREE.RGBAFormat || t.type !== THREE.UnsignedByteType || t.colorSpace !== THREE.NoColorSpace) return 0
  const gl = by.getContext() as WebGL2RenderingContext, all = Math.floor(Math.log2(Math.max(lies.width, lies.height))) + 1; k = Math.min(k, all - 1); if (k < 1) return 0
  const there = moved.get(old); if (there) { held.__webglTexture = there; t.userData.lies = { width: Math.max(1, lies.width >> k), height: Math.max(1, lies.height >> k) }; return k }
  const size = (l: number): [number, number] => [Math.max(1, lies.width >> l), Math.max(1, lies.height >> l)], [w, h] = size(k), s = by.state, own: number[] = [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER], more = gl.getExtension('EXT_texture_filter_anisotropic')
  if (more) own.push(more.TEXTURE_MAX_ANISOTROPY_EXT)
  const to = gl.createTexture(), from = gl.createFramebuffer(); if (!to || !from) return 0
  s.activeTexture(gl.TEXTURE0); s.bindTexture(gl.TEXTURE_2D, old); const set = own.map((q) => gl.getTexParameter(gl.TEXTURE_2D, q) as number)
  s.bindTexture(gl.TEXTURE_2D, to); gl.texStorage2D(gl.TEXTURE_2D, all - k, gl.RGBA8, w, h); own.forEach((q, i) => gl.texParameterf(gl.TEXTURE_2D, q, set[i]))
  s.bindFramebuffer(gl.READ_FRAMEBUFFER, from); let good = true
  for (let l = k; l < all && good; l++) { gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, old, l); good = gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; if (good) gl.copyTexSubImage2D(gl.TEXTURE_2D, l - k, 0, 0, 0, 0, ...size(l)) }
  s.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.deleteFramebuffer(from); s.unbindTexture()
  if (!good) { gl.deleteTexture(to); return 0 }
  moved.set(old, to); gl.deleteTexture(old); held.__webglTexture = to; t.userData.lies = { width: w, height: h }; return k
}
