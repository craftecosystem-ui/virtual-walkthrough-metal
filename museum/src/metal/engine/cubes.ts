/**
 * Chrome on a Mac loses all its graphics as soon as a packed picture is handed straight from the page's memory into a face of a cube that has its storage already, which is how three.js
 * does it: in every packed form, at every size, with any number of steps. The same bytes are taken when they go through a buffer of the graphics chip first. Safari, and everything on
 * iPhones and iPads, draw by the same way, so all of them get the buffer. Nothing else changes: the same packed panorama, the same memory. Measured by scripts/look/formats.mjs.
 */
export const cubesByBuffer = (chip: string) => /apple|metal/i.test(chip)
export function chipOf(gl: WebGL2RenderingContext | WebGLRenderingContext): string { const x = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) }

type Give = (target: number, level: number, x: number, y: number, w: number, h: number, form: number, from: ArrayBufferView | number, offset?: number, length?: number) => void
export function giveByBuffer(gl: WebGL2RenderingContext) {
  const own = gl.compressedTexSubImage2D.bind(gl) as Give, first = gl.TEXTURE_CUBE_MAP_POSITIVE_X
  const give: Give = (target, level, x, y, w, h, form, from, ...more) => {
    if (!(target >= first && target < first + 6 && ArrayBuffer.isView(from)) || more.some((n) => n !== undefined)) return own(target, level, x, y, w, h, form, from, ...more)
    const b = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, b)
    try { gl.bufferData(gl.PIXEL_UNPACK_BUFFER, from, gl.STREAM_DRAW); own(target, level, x, y, w, h, form, from.byteLength, 0) } finally { gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); gl.deleteBuffer(b) }
  }
  gl.compressedTexSubImage2D = give as WebGL2RenderingContext['compressedTexSubImage2D']
}
