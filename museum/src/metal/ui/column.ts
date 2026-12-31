'use client'
/**
 * The name of the room, the toolbar, the hints and the map share two edges of the window, and how tall or broad each of them is depends on the language. So they are measured, and the
 * stylesheet reads the numbers (stone-ui.css): --bar-w and --bar-h, the toolbar with the account beside it; --under, where the name's box ends; --hint-h, the hints with the gap below them.
 */
import { useLayoutEffect, type RefObject } from 'react'

/** Taller than this beside the toolbar of a phone, or with a word broken inside, the box has too narrow a column: it goes below the toolbar, where it has the whole width; and a word too long for that is written smaller. */
const BESIDE = 120, GAP = 8
const put = (st: HTMLElement, k: string, n: number) => { const v = `${Math.ceil(n)}px`; if (st.style.getPropertyValue(k) !== v) st.style.setProperty(k, v) }

/** Whether a word is wider than the box, so that it would be broken inside. */
const broken = (el: HTMLElement) => ([...el.children] as HTMLElement[]).some((c) => { c.style.overflowWrap = 'normal'; const wide = c.scrollWidth > c.clientWidth; c.style.overflowWrap = ''; return wide })

/** The box with the room's name keeps clear of the toolbar, and says where it ends. */
export function useNameBox(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current, st = el?.closest<HTMLElement>('.st'), bar = el?.parentElement?.querySelector<HTMLElement>('.ui-hud__right'); if (!el || !st || !bar) return
    const place = () => {
      put(st, '--bar-w', bar.offsetWidth); put(st, '--bar-h', bar.offsetHeight); delete el.dataset.low
      if (innerWidth <= 600 && (el.offsetHeight > BESIDE || broken(el))) { el.dataset.low = ''; if (broken(el)) el.dataset.low = 'small' }
      put(st, '--under', el.offsetTop + el.offsetHeight + GAP)
    }
    const seen = new ResizeObserver(place); seen.observe(el); seen.observe(bar); addEventListener('resize', place); place()
    return () => { seen.disconnect(); removeEventListener('resize', place); for (const k of ['--bar-w', '--bar-h', '--under']) st.style.removeProperty(k) }
  }, [ref])
}
/** How broad and high the map in the corner is, or its button. */
export function useMapSize(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current, st = el?.closest<HTMLElement>('.st'); if (!el || !st) return
    const place = () => { put(st, '--map-b', el.offsetWidth); put(st, '--map-h', el.offsetHeight) }, seen = new ResizeObserver(place); seen.observe(el); place()
    return () => { seen.disconnect(); for (const k of ['--map-b', '--map-h']) st.style.removeProperty(k) }
  }, [ref])
}
/** How high the card of the tour is: what says that a room is on its way stands beside it. */
export function useTourHeight(ref: RefObject<HTMLElement | null>, shown: boolean) {
  useLayoutEffect(() => {
    const el = ref.current, st = el?.closest<HTMLElement>('.st'); if (!el || !st || !shown) return
    const place = () => put(st, '--tour-h', el.offsetHeight + GAP), seen = new ResizeObserver(place); seen.observe(el); place()
    return () => { seen.disconnect(); st.style.removeProperty('--tour-h') }
  }, [ref, shown])
}
/** What comes below the hints begins where they end. */
export function useHintHeight(ref: RefObject<HTMLElement | null>, shown: boolean) {
  useLayoutEffect(() => {
    const el = ref.current, st = el?.closest<HTMLElement>('.st'); if (!el || !st || !shown) return
    const place = () => put(st, '--hint-h', el.offsetHeight + GAP), seen = new ResizeObserver(place); seen.observe(el); place()
    return () => { seen.disconnect(); st.style.removeProperty('--hint-h') }
  }, [ref, shown])
}
/** On a phone a long title may reach down to the button for the jump: then the label is told to stay beside it. */
export function useClearOfJump(ref: RefObject<HTMLElement | null>, shown: boolean) {
  useLayoutEffect(() => {
    const el = ref.current, st = el?.closest<HTMLElement>('.st'); if (!el || !st || !shown) return
    const place = () => {
      delete el.dataset.tight; const hop = innerWidth <= 640 ? st.querySelector('.st-hop')?.getBoundingClientRect() : null; if (!hop?.width) return
      const r = el.getBoundingClientRect(); if (r.bottom > hop.top - GAP && r.top < hop.bottom && r.right > hop.left - GAP && r.left < hop.right + GAP) el.dataset.tight = ''
    }
    // it moves when the name or the hints above it change (their numbers stand in the style of .st), and grows with its own words
    const seen = new ResizeObserver(place), moved = new MutationObserver(place); seen.observe(el); moved.observe(st, { attributes: true, attributeFilter: ['style'] }); addEventListener('resize', place); place()
    return () => { seen.disconnect(); moved.disconnect(); removeEventListener('resize', place) }
  }, [ref, shown])
}
/** Whether what a press does stands in a line below the name, and not beside it. */
export const below = (name: { offsetTop: number; offsetHeight: number }, act: { offsetTop: number }) => act.offsetTop >= name.offsetTop + name.offsetHeight
/** The dot between a name and what a press does belongs between the two in one line: where the label needs two, it would hang at the edge of one of them. */
export function useDotBetween(ref: RefObject<HTMLElement | null>, shown: boolean) {
  useLayoutEffect(() => {
    const el = ref.current; if (!el || !shown) return
    const place = () => { delete el.dataset.lines; const name = el.querySelector<HTMLElement>('.ui-prompt__title'), act = el.querySelector<HTMLElement>('.ui-prompt__action'); if (name && act?.offsetHeight && below(name, act)) el.dataset.lines = '' }
    // it goes on from one work to the next without being made anew: its words are watched as well as its size
    const seen = new ResizeObserver(place), said = new MutationObserver(place); seen.observe(el); said.observe(el, { childList: true, characterData: true, subtree: true }); place()
    return () => { seen.disconnect(); said.disconnect() }
  }, [ref, shown])
}
