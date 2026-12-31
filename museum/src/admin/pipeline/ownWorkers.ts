/**
 * The build starts every worker by one and the same small file; which worker it is to be stands only behind the “#” of its address. Chrome gives the
 * second kind asked for in a page the first one's file and address again: it becomes a copy of the first, understands nothing it is told and never
 * answers. Whoever cut a picture into tiles and then optimised a scan waited for ever. So each kind gets an address of its own.
 * To be imported by whatever starts a worker of the build here; the museum itself starts only one kind.
 */
export function ownAddress(address: string | URL): string | URL {
  const [file, what] = String(address).split('#params='); if (!what) return address
  let sum = 0; for (let k = 0; k < what.length; k++) sum = (Math.imul(sum, 31) + what.charCodeAt(k)) >>> 0
  return `${file}${file.includes('?') ? '&' : '?'}w=${sum.toString(36)}#params=${what}`
}

if (typeof window !== 'undefined' && typeof Worker !== 'undefined') {
  const Plain = window.Worker
  window.Worker = class extends Plain { constructor(address: string | URL, options?: WorkerOptions) { super(ownAddress(address), options) } }
}
