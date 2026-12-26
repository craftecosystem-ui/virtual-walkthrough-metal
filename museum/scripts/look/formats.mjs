/**
 * Which kind of packed picture a graphics chip does not survive. Each is given to a browser of its own, drawn once and read back; nothing of the museum is loaded.
 *   node scripts/look/formats.mjs
 */
import fs from 'node:fs'
import pp from 'puppeteer-core'

const BC6 = 0x8e8f, BC7 = 0x8e8c, BC7S = 0x8e8d, BC5 = 0x8dbd, ASTC = 0x93b0, whole = (n) => Math.floor(Math.log2(n)) + 1, args = ['--no-sandbox', '--ignore-gpu-blocklist', '--enable-logging=stderr', `--use-angle=${process.platform === 'darwin' ? 'metal' : 'default'}`]
/* name, cube, form, side, levels, how often, in which way: 'image' without storage first, 'buffer' through a buffer of the chip, 'array' as layers */
const KINDS = [
  ['BC7, 2048, all levels', false, BC7, 2048, whole(2048)], ['BC7 sRGB, 3072, all levels', false, BC7S, 3072, whole(3072)], ['BC5, 1024, all levels', false, BC5, 1024, whole(1024)],
  ['BC6H, 2048, three levels', false, BC6, 2048, 3], ['BC6H, 2048, all levels', false, BC6, 2048, whole(2048)], ['BC6H cube, 128, all levels', true, BC6, 128, whole(128)], ['BC6H cube, 512, all levels', true, BC6, 512, whole(512)],
  ['BC6H cube, 512, one level', true, BC6, 512, 1], ['BC6H cube, 512, down to 4', true, BC6, 512, 8], ['BC6H cube, 512, all levels, eight of them', true, BC6, 512, whole(512), 8], ['BC7 cube, 512, all levels', true, BC7, 512, whole(512)], ['half floats, cube, 512, all levels', true, 0x881a, 512, whole(512)],
  ['BC6H cube, 512, one face after another without storage', true, BC6, 512, whole(512), 1, 'image'], ['BC6H cube, 512, through a buffer', true, BC6, 512, whole(512), 1, 'buffer'], ['BC6H in layers, 512, all levels', false, BC6, 512, whole(512), 1, 'array'],
  ['BC6H, 510 (no multiple of 4), all levels', false, BC6, 510, whole(510)], ['ASTC, 512, all levels', false, ASTC, 512, whole(512)], ['ASTC in layers, 512, all levels', false, ASTC, 512, whole(512), 1, 'array'], ['ASTC cube, 512, all levels', true, ASTC, 512, whole(512)], ['ASTC cube, 512, through a buffer', true, ASTC, 512, whole(512), 1, 'buffer'], ['ASTC cube sRGB, 512, through a buffer', true, 0x93d0, 512, whole(512), 1, 'buffer'], ['ETC2 cube, 512, all levels', true, 0x9278, 512, whole(512)], ['ETC2 cube, 512, through a buffer', true, 0x9278, 512, whole(512), 1, 'buffer'], ['BC1 cube, 512, all levels', true, 0x83f1, 512, whole(512)], ['BC1 cube, 512, through a buffer', true, 0x83f1, 512, whole(512), 1, 'buffer'], ['BC7 cube, 512, through a buffer', true, BC7, 512, whole(512), 1, 'buffer'],
  ['BC6H cube, 512, through a buffer, eight of them', true, BC6, 512, whole(512), 8, 'buffer'], ['ASTC cube, 512, through a buffer, eight of them', true, ASTC, 512, whole(512), 8, 'buffer'],
]
const lines = []
for (const [name, cube, form, side, levels, times = 1, way = ''] of KINDS) {
  const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, args }); let said = ''; b.process().stderr.on('data', (d) => { said += d })
  const p = await b.newPage(), r = await p.evaluate(async (cube, form, side, levels, times, way) => {
    const c = document.createElement('canvas'), g = c.getContext('webgl2'); if (!g) return 'no WebGL2'; for (const n of ['EXT_texture_compression_bptc', 'EXT_texture_compression_rgtc', 'WEBGL_compressed_texture_etc', 'WEBGL_compressed_texture_s3tc']) g.getExtension(n); const astc = g.getExtension('WEBGL_compressed_texture_astc'), profiles = astc?.getSupportedProfiles().join(' '); if (form !== 0x881a && !g.getParameter(g.COMPRESSED_TEXTURE_FORMATS).includes(form)) return 'the chip has no such form'
    const T = cube ? g.TEXTURE_CUBE_MAP : way === 'array' ? g.TEXTURE_2D_ARRAY : g.TEXTURE_2D, block = form === 0x83f1 ? 8 : 16, sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, `#version 300 es\nprecision highp float;${s}`); g.compileShader(x); g.attachShader(q, x) }, q = g.createProgram(); let n = 7; const noise = (bytes, half) => { const v = half ? new Uint16Array(bytes / 2) : new Uint8Array(bytes); for (let i = 0; i < v.length; i++) { n = (n * 48271) % 2147483647; v[i] = half ? n % 15000 : n & 255 } return v }
    sh(g.VERTEX_SHADER, 'out vec2 u;void main(){u=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(u*2.-1.,0,1);}'); sh(g.FRAGMENT_SHADER, cube ? 'uniform samplerCube t;in vec2 u;out vec4 o;void main(){o=textureLod(t,vec3(u*2.-1.,1),u.x*9.);}' : way === 'array' ? 'precision highp sampler2DArray;uniform sampler2DArray t;in vec2 u;out vec4 o;void main(){o=textureLod(t,vec3(u,3),u.x*9.);}' : 'uniform sampler2D t;in vec2 u;out vec4 o;void main(){o=textureLod(t,u,u.x*9.);}'); g.linkProgram(q); g.useProgram(q)
    const px = new Uint8Array(4); let sum = 0
    for (let k = 0; k < times; k++) {
      g.bindTexture(T, g.createTexture()); if (way === 'array') g.texStorage3D(T, levels, form, side, side, 6); else if (way !== 'image') g.texStorage2D(T, levels, form, side, side); g.texParameteri(T, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR)
      for (let f = 0; f < (cube || way === 'array' ? 6 : 1); f++) for (let l = 0; l < levels; l++) { const s = Math.max(1, side >> l), at = cube ? g.TEXTURE_CUBE_MAP_POSITIVE_X + f : T; if (form === 0x881a) g.texSubImage2D(at, l, 0, 0, s, s, g.RGBA, g.HALF_FLOAT, noise(s * s * 8, true)); else { const d = noise(Math.ceil(s / 4) ** 2 * block); if (way === 'image') g.compressedTexImage2D(at, l, form, s, s, 0, d); else if (way === 'array') g.compressedTexSubImage3D(T, l, 0, 0, f, s, s, 1, form, d); else if (way === 'buffer') { g.bindBuffer(g.PIXEL_UNPACK_BUFFER, g.createBuffer()); g.bufferData(g.PIXEL_UNPACK_BUFFER, d, g.STATIC_DRAW); g.compressedTexSubImage2D(at, l, 0, 0, s, s, form, d.length, 0); g.bindBuffer(g.PIXEL_UNPACK_BUFFER, null) } else g.compressedTexSubImage2D(at, l, 0, 0, s, s, form, d) } }
      g.drawArrays(g.TRIANGLES, 0, 3); g.readPixels(150, 75, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); sum += px[0]; await new Promise((f) => setTimeout(f, 200))
    }
    g.finish(); await new Promise((f) => setTimeout(f, 1500)); return g.isContextLost() ? 'LOST' : `stands, error ${g.getError()}, read ${sum}${form === 0x93b0 ? `, profiles ${profiles}` : ''}`
  }, cube, form, side, levels, times, way).catch((e) => `LOST with the page: ${e.message}`)
  lines.push(`${name}: ${r}${/exit_code=(\d+)/.test(said) ? `, the graphics process ended with ${/exit_code=(\d+)/.exec(said)[1]}` : ''}`); console.log(lines.at(-1)); await b.close()
}
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.map((l) => `- ${l}`).join('\n')}\n`)
