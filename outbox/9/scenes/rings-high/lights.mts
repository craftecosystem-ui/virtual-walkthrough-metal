// What every lamp gives to every work, reckoned by the program itself: node lights.mts <beams.ts of the program> <list of lamps> <stands.json> <floor, m> <light.json>
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
const [code, lamps, stands, floor, to] = process.argv.slice(2)
const m = await import(pathToFileURL(code).href), read = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8')), list = read(lamps), out: any = {}
for (const [id, v] of Object.entries(read(stands)) as any) for (const w of ['small', 'large', 'second']) if (v[w]) {
  const p = v[w].at, x = p[0], z = p[2], y = p[1] + (w === 'large' ? 0 : Number(floor)) + 0.05
  out[`${id} ${w}`] = { file: v[w].file, at: [x, y, z], turn: v[w].turn, each: list.map((q: any, i: number) => [i, m.beamsAt([q], x, y, z)]).filter((q: any) => q[1].all > 0).map((q: any) => [q[0], q[1].all, ...q[1].v]) }
}
fs.writeFileSync(to, JSON.stringify(out))
