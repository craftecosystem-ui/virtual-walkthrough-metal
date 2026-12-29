/** A tap that has done its work already, as folding the row of buttons: until the finger is lifted it closes nothing else. A drag that began with it still turns the work. */
let spent = false
export const tapSpent = () => spent
export function spendTap(on: EventTarget = window) {
  spent = true
  const free = () => { spent = false; on.removeEventListener('pointerup', free); on.removeEventListener('pointercancel', free) }
  on.addEventListener('pointerup', free); on.addEventListener('pointercancel', free)
}
