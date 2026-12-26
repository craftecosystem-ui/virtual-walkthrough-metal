/// <reference lib="webworker" />
import { optimizeScan, type ScanFile, type ScanOptions } from './scanOptimize'

declare const self: DedicatedWorkerGlobalScope

self.onmessage = async (e: MessageEvent<{ files: ScanFile[]; options: ScanOptions }>) => {
  try {
    const result = await optimizeScan(e.data.files, e.data.options, (msg) => self.postMessage({ type: 'log', msg }))
    self.postMessage({ type: 'done', result }, [result.glb.buffer as ArrayBuffer])
  } catch (err) {
    self.postMessage({ type: 'error', message: err instanceof Error ? err.message : String(err) })
  }
}
