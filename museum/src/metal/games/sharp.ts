/** Drawn pixels for one of the page: the most a game takes, by the screen and the quality chosen. */
export const sharpest = (screen: number, low: boolean, most = 1.75) => Math.min(screen || 1, low ? 1.25 : most)
/** One small step fewer for a card that cannot keep up, but never less than one for one: under that the picture grows soft. The same floor as the museum's own (engine.ts, `least`). */
export const fewer = (now: number, top: number) => Math.max(Math.min(1, top), now * 0.86)
