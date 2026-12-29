import type { ZoneId } from '../world/plan'

/** The two halves of the Body, a closed ring round the shaft: nobody in it sees the open air. */
const CLOSED: readonly ZoneId[] = ['necklace', 'mirror']
/** Whether walls stand between an eye in this zone and all of the open air: then the sea of clouds under the bell need not be drawn. Where it is not told what is in sight, as in a flight or outside every room, it is drawn. */
export const walledIn = (zone: ZoneId, sight: { zones: readonly ZoneId[] } | null, open: readonly ZoneId[]) => !!sight && CLOSED.includes(zone) && sight.zones.includes(zone) && !sight.zones.some((z) => open.includes(z))
