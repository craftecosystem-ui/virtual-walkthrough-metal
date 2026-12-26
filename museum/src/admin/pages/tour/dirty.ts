export function tourIsDirty({
  stops,
  saved,
  view,
  jsonText,
}: {
  stops: readonly unknown[] | null
  saved: string
  view: 'stops' | 'json'
  jsonText: string
}): boolean {
  if (!stops) return false
  const current = JSON.stringify(stops)
  if (current !== saved) return true
  if (view !== 'json') return false
  try {
    return JSON.stringify(JSON.parse(jsonText || '[]')) !== current
  } catch {
    return true
  }
}
