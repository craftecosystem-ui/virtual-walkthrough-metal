import type { Page } from 'puppeteer-core'
export function unknown(list: [string, string][], known?: string[]): [string, string][]
export function leftOut(page: Page): Promise<[string, string][]>
export function told(page: Page, where: string, say?: (s: string) => void): Promise<number>
