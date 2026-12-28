/** Skins whose roughness is drawn together where all lamps share one highlight: round the first number, to the second's part of its spread. That highlight is wide on rough metal and narrow on smooth, so on a skin with both side by side the smooth spots miss it and stand there as dark patches. Where every lamp has its own (High) nothing changes. */
const EVENED: Record<string, readonly [number, number]> = { 'fire/castgold': [0.38, 0.25] }
export const evenOf = (room: string, skin: string) => EVENED[`${room}/${skin.split('@')[0]}`]
