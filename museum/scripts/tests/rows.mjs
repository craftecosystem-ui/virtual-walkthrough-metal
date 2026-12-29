/** A reporter for node's test runner: one line for every test file that has run to its end, with what it counted. See parts.mjs. */
import path from 'node:path'

export default async function* rows(source) {
  for await (const { type, data } of source) {
    if (type !== 'test:summary' || !data.file) continue
    const { tests, passed, failed, cancelled, skipped } = data.counts
    yield `${JSON.stringify({ file: path.basename(data.file), tests, passed, failed, cancelled, skipped, seconds: data.duration_ms / 1000 })}\n`
  }
}
