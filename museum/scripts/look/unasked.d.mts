import type { Page } from 'puppeteer-core'
export function listen(): void
export function unasked(page: Pick<Page, 'exposeFunction' | 'evaluateOnNewDocument'>, name: string, wrong: () => void, say?: (s: string) => void): Promise<void>
