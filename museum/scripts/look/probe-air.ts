import { beforeWork } from '../../src/metal/world/before'
import { SLOT_BY_ID } from '../../src/metal/world/plan'
for (const [id, h] of [['lip-7', 0.91], ['brass-11', 1.21]] as const) { const s = (SLOT_BY_ID as any)[id]; console.log(id, JSON.stringify(s), JSON.stringify(beforeWork([] as never, s, h))) }
