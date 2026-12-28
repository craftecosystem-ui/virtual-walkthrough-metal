import type { Page } from 'puppeteer-core'
/** Works whose files come from the laptop, by their numbers. */
export const LAPTOP: string[]
export const MISSING: string[]
export function unknown(list: [string, string][], known?: string[]): [string, string][]
export function leftOut(page: Page): Promise<[string, string][]>
export function told(page: Page, where: string, say?: (s: string) => void): Promise<number>
