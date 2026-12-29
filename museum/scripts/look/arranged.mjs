/** `span`: for so many seconds from that moment on. For one picture: `clear`, nobody stands nearer than so many metres; `free`, corners in the window (0 to 1) between which no ring passes before the bell, or as little as can be, and `bare`, none passes at all, near or far (the moon): of the rings' own timetable the best moment of a day is taken, and held; `when` names the moment itself. What it gives back puts both right again. */
export const arranging = ({ wait, whole, frames }) => async (p, { clear = 0, free = null, bare = null, when = null, span = 0 }) => {
  if (!clear && !free && !bare && !when) return async () => {}
  console.log('      arranged', await p.evaluate((far, shape, moon, named, long) => {
    const e = window.__museum.engine, c = e.camera, v = c.position.clone(), back = [], places = e.house.suites.flatMap((q) => q.places); let gone = 0, best = null
    if (far) for (const { folk, turn } of places) { if (!folk) continue; const was = folk.crowd, people = was.people.filter((q) => { v.fromArray(q.at).applyMatrix4(turn); return Math.hypot(v.x - c.position.x, v.z - c.position.z) >= far }); gone += was.people.length - people.length; const put = (n) => { folk.crowd = n; folk.was = []; folk.word = '?' }; put({ ...was, people }); back.push(() => put(was)) }
    if (shape || moon || named) {
      const inside = (l, x, y) => !!l && l.reduce((t, [ax, ay], i) => { const [bx, by] = l[(i + 1) % l.length]; return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !t : t }, false), rings = places.flatMap((q) => q.rings), now = Date.now, start = now(), way = c.matrix.clone()
      const passes = (t) => rings.reduce((n, r) => {
        const own = r.ring, a = new r.swing.constructor(own).step(t / 1000, 0, false), l = r.along, every = 3 * Math.max(1, Math.floor(l.length / 1200)); way.makeRotationAxis(v.fromArray(own.axis).normalize(), ((a - own.start) * Math.PI) / 180)
        for (let i = 0; i < l.length; i += every) { v.set(l[i] - own.at[0], l[i + 1] - own.at[1], l[i + 2] - own.at[2]).applyMatrix4(way); v.x += own.at[0]; v.y += own.at[1]; v.z += own.at[2]; const d = v.distanceTo(c.position); v.applyMatrix4(c.matrixWorldInverse); if (v.z >= 0) continue; v.applyMatrix4(c.projectionMatrix); const x = (v.x + 1) / 2, y = (1 - v.y) / 2; /* a band is about a metre and a half to either side of its middle, and near the eye that is much */ const up = 1.6 / d / (2 * Math.tan((c.fov * Math.PI) / 360)), on = (o) => [[0, 0], [up / c.aspect, 0], [-up / c.aspect, 0], [0, up], [0, -up]].some(([i2, j]) => inside(o, x + i2, y + j)); if (on(moon) || (d < Math.hypot(c.position.x, c.position.z) && on(shape))) n += 1 / d } return n }, 0)
      if (named) best = { n: passes(Date.parse(named)), t: Date.parse(named) }; else for (let k = 0; k < 5760; k++) { const t = start + k * 15000; let n = passes(t); if (!best || n < best.n) for (let j = 1; j <= 6 && long; j++) n += passes(t + (long * 1000 * j) / 6); if (!best || n < best.n - 1e-6) best = { n, t } }
      Date.now = () => best.t; back.push(() => { Date.now = now })
    }
    window.__back = () => back.forEach((f) => f()); return JSON.stringify({ gone, ...(best && { crossing: +best.n.toFixed(3), at: new Date(best.t).toISOString() }) })
  }, clear, free, bare, when, span))
  await wait(1500); await whole(p); await frames(p); return () => p.evaluate(() => window.__back())
}
