/**
 * All workflows of the repository share about 1,000 questions to GitHub in an hour. Who is told that they are used up waits until they are given anew and asks again.
 * In a shell the same is done by scripts/deploy/patient.sh <command>.
 */
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms))
/** How many milliseconds to wait after this answer; 0: it is no matter of patience. `now` in milliseconds, `spread` between 0 and 1: not all come back in the same second. */
export function pause({ status, headers }, body, now, spread) {
  if (status !== 403 && status !== 429) return 0
  const after = Number(headers.get('retry-after')), none = headers.get('x-ratelimit-remaining') === '0', reset = Number(headers.get('x-ratelimit-reset')) * 1000
  if (!after && !none && !/rate limit/i.test(body)) return 0
  return Math.min(3_700_000, Math.max(after ? after * 1000 : none && reset ? reset - now : 60_000, 1000) + 5000 + spread * 60_000)
}
export async function patient(url, init, { ask = fetch, wait = sleep, most = 8 } = {}) {
  for (let k = 0; ; k++) { const r = await ask(url, init); if (r.ok || k >= most) return r; const ms = pause(r, await r.clone().text(), Date.now(), Math.random()); if (!ms) return r; console.error(`GitHub's questions of this hour are used up; again in ${Math.ceil(ms / 1000)} s`); await wait(ms) }
}
