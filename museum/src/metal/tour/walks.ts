/** Walks the curators have put together, beside the museum's own. Each is offered once it has a name and at least one stop. */
import { setting } from '../sutradhar/lines'

/** `lines`: ids of rooms, of the museum's own stops or of works, in their order; tour/stops.ts makes stops of them. */
export interface Walk { id: 'first' | 'second' | 'third'; name: string; lines: readonly string[] }
const walk = (id: Walk['id'], name: string, said: readonly string[]): Walk[] => { const lines = said.map((l) => l.trim()).filter(Boolean); return name.trim() && lines.length ? [{ id, name: name.trim(), lines }] : [] }
export const walksOffered = (lang: string): Walk[] => [
  ...walk('first', setting('walks', 'firstName', { lang }), setting('walks', 'first')),
  ...walk('second', setting('walks', 'secondName', { lang }), setting('walks', 'second')),
  ...walk('third', setting('walks', 'thirdName', { lang }), setting('walks', 'third')),
]
