export function pause(r: { status: number; headers: { get(name: string): string | null } }, body: string, now: number, spread: number): number
export function patient(url: string, init?: RequestInit, how?: { ask?: typeof fetch; wait?: (ms: number) => Promise<unknown>; most?: number }): Promise<Response>
