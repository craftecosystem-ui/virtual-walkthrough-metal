import fs from 'node:fs'
const c = JSON.parse(fs.readFileSync(new URL('./out/cost.json', import.meta.url), 'utf8')), get = (w) => c.rows.find((r) => r.where === w), n = (x) => Math.round(x / 1000).toString()
const NAMES = { Lamp: ['7 Lamp', 'the ring of flames through both gates'], Sky: ['6 Sky', 'the blue dome of the sky and the dial'], Body: ['5 Body', 'the first dark bead rooms'], Voice: ['4 Voice', 'the horn vault rising outwards'], Field: ['3 Field', 'cold light on the points of the star'], Market: ['2 Market', 'the low cogged ring, daylight in slits'], House: ['1 House', 'hearth light and hanging bowls'] }
const row = (id) => { const g = get(`On the gong at ring ${id}`), r = get(`In ring ${id}, gong at its stop`), s = get(`In ring ${id}, gong elsewhere`), [a, b] = NAMES[id]; return `| ${a} | ${b} | ${n(g.usual)} | ${n(g.worst)} | ${n(Math.max(r.usual, s.usual))} | ${n(Math.max(r.worst, s.worst))} |` }
const one = (w, name, note) => { const q = get(w); return `| ${name} | ${note} | ${n(q.usual)} | ${n(q.worst)} |` }
const text = `# What is seen from each place, and what it costs

Counted from the plan itself (\`cost.mjs\`): eyes along the whole walk and on the gong, 24 directions each, 78° wide; rays end at walls and shut gates. Triangles in thousands. Counted anew on 26 December 2026 with the list of works of that day. The parts' figures are budgets (\`ROOMS.md\`); the works' figures are measured on the first files made for the web: ${Math.round(c.FAR / 100) / 10} thousand each from afar, ${Math.round(c.NEAR / 1000)} within 6 m, ${Math.round(c.FULL / 1000)} for the one work the visitor stands right in front of.

## The stops of the gong

The two gates of a ring open only when the gong stands there. The gong shuts the shaft below, the pierced wall above has light behind it and no room. So from a stop one sees that one ring and the shaft going up, never two rings.

| Stop | What opens | On the gong, usual | worst | In the ring, usual | worst |
|---|---|---:|---:|---:|---:|
${['Lamp', 'Sky', 'Body', 'Voice', 'Field', 'Market', 'House'].map(row).join('\n')}

On the last 7.7 m to the dancer the gong goes alone, and nobody sees the crown from the shaft.

## The other places

| Place | What is seen | Usual | Worst |
|---|---|---:|---:|
${one('On the chain and at the gate', 'Chain and gate', 'the great bell, its seven rings, the bells under its lip, clouds')}
${one('On a bridge between the bells', 'Between the bells', 'bells left and right, the hollow of the great bell above')}
${one('In a bell', 'In a bell', 'its own works; the neighbours only under the lip')}
${one('In the Round', 'The Round', 'the shaft upwards with the gong like a sun')}
${one('At the fire', 'The fire', 'casting floor; the machines count as works')}
${one('In the crown', 'The crown', 'the dancer; leaves shut')}
${one('In the crown, leaves open', 'The crown at night', 'leaves open, the ring of fire behind the dancer')}

The worst views are nearly always the same case: the visitor stands right in front of one work, which is then drawn with all its triangles.

With the works of 26 December two places go over the limit of 650 thousand in their worst view: in a bell (739), with one work close, and at the chain and gate (685), where 66 works are counted from afar. The works are heavier than the first ones were; this is still to be mended.

## Against the small chip

Measured in the stone museum on a notebook's small Radeon: about 26 ms for each million triangles as Chrome on Windows draws \`flat\` values by itself, and about 5 to 6 ms with the first corner chosen or without \`flat\`; the metal museum is built the second way from its first day. The points of the picture cost about 20 ms there. Taken as it is, that means about 21 to 22 ms for the usual views here and about 23 to 24 ms for the very worst; the target is 33 ms. These are estimates until measured in the walking museum.
`
fs.writeFileSync(new URL('./COST.md', import.meta.url), text); console.log(text)
