/**
 * The first thing a worker of ours asks for, before three.js. The build takes the question `typeof window` out of every script, also out of those of a worker, where there is no window: three.js then read it all the same, and the worker stopped before its first word.
 * The build runs a worker's scripts inside a promise, too: what breaks while they load is no error for the page. So the worker says it itself.
 */
const all = globalThis as { window?: unknown; postMessage?: (m: { down: string }) => void; addEventListener?: (on: string, f: (e: { reason?: unknown }) => void) => void }
all.window ??= globalThis
all.addEventListener?.('unhandledrejection', (e) => all.postMessage?.({ down: String(e.reason) }))
export {}
