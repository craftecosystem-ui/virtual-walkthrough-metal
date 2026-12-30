import { useEffect, useRef, type MouseEvent, type RefObject } from 'react'
import { within, type Round } from './aimed'

/** A card grows under the mouse and its round button moves: a press where the button stood when it was aimed at still means it. Gives the card's own `onClick`; `form` tells one form of the card from another. */
export function useAimed(card: RefObject<HTMLElement | null>, press: () => void, form = '') {
  const stood = useRef<Round | null>(null)
  useEffect(() => {
    const look = () => { const c = card.current; if (!c || c.matches(':hover, :focus-within')) return; const b = c.querySelector('.gc-strike')?.getBoundingClientRect(); stood.current = b ? { x: b.left + b.width / 2, y: b.top + b.height / 2, r: b.width / 2 } : null }
    const k = setInterval(look, 250); return () => clearInterval(k)
  }, [card, form])
  return (e: MouseEvent<HTMLElement>) => { if (!(e.target as HTMLElement).closest('button, label, input, a') && within(stood.current, e.clientX, e.clientY)) press() }
}
