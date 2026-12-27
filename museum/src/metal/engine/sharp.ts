import { ClampToEdgeWrapping, RepeatWrapping } from 'three'

/** The coordinates of a skin are metres and leave 0 to 1, so its picture repeats. The light and the panoramas end at their edge. */
export const wrapOf = (kind: 'skin' | 'light' | 'cap') => (kind === 'skin' ? RepeatWrapping : ClampToEdgeWrapping)
/** A skin whose surfaces are each exactly one picture high (`once`, such as cards of grain) does not repeat upwards: its topmost points would mix with the lowest ones and draw a dotted line along the upper edge. */
export const upwards = (kind: 'skin' | 'light' | 'cap', once: boolean) => (once ? ClampToEdgeWrapping : wrapOf(kind))
/** Steps by which the skins are smaller than the eye asks: one on Low and Medium where the machine cannot take the small files and needs over twice the way for the same picture. */
export const smaller = (tier: string, small: boolean) => (!small && (tier === 'low' || tier === 'medium') ? 1 : 0)
