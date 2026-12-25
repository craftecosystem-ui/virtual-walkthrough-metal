import type { Vector4 } from 'three'

/** Hanging drops tremble: a breath of air always, more when somebody walks by. For the vertex program; `p` in metres in the room's own frame.
 *  uHang: x and z of the room's axis, the height the drops hang from. uVisitor: the visitor in the same frame, and how much the air is stirred, 0 to 1. */
export const TREMBLE = `
uniform vec3 uHang;uniform vec4 uVisitor;
vec3 tremble(vec3 p,float time){float deep=max(uHang.z-p.y,0.);vec2 from=p.xz-uHang.xy;float turn=atan(from.x,-from.y);vec2 away=from/max(length(from),1e-4),along=vec2(-away.y,away.x);
float near=1.-smoothstep(.8,3.4,distance(p.xz,uVisitor.xz)),air=.0025+.020*near*uVisitor.w,a=sin(time*4.6+turn*41.),b=sin(time*6.1+turn*67.+1.7);p.xz+=(away*a+along*b*.6)*air*deep;return p;}
`
/** The air behind a walking visitor: stirred at once, calm again after two or three seconds. */
export class Air {
  private x = NaN
  private y = 0
  private z = 0
  stirred = 0
  step(x: number, y: number, z: number, dt: number) {
    if (dt <= 0) return this.stirred
    const way = Number.isNaN(this.x) ? 0 : Math.hypot(x - this.x, y - this.y, z - this.z), pace = way > 2 ? 0 : Math.min(1, way / dt); this.x = x; this.y = y; this.z = z
    this.stirred = Math.max(pace, this.stirred * Math.exp(-dt * 0.8)); return this.stirred
  }
  write(out: Vector4, x: number, y: number, z: number) { return out.set(x, y, z, this.stirred) }
}
