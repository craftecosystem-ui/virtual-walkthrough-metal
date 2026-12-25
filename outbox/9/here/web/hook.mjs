const METAL_ = process.env.METAL ??= decodeURIComponent(new URL('../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, '')
import { registerHooks } from 'node:module'
import os from 'node:os'
try { os.setPriority(os.constants.priority.PRIORITY_LOW) } catch {}
const at = `file:///${METAL_}/tools/sketch/package.json`
registerHooks({
  resolve(name, context, next) {
    if (!/^[@a-z]/i.test(name) || /^(node|file|data):/.test(name) || /^[a-z]:/i.test(name)) return next(name, context)
    try { return next(name, context) } catch { return next(name, { ...context, parentURL: at }) }
  },
})
