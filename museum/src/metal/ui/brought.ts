export async function brought<T>(get: () => Promise<T>, over: () => boolean = () => false, pauses: readonly number[] = [400, 1200, 3000]): Promise<T> {
  for (let k = 0; ; k++) try { return await get() } catch (e) { if (k >= pauses.length || over()) throw e; await new Promise((r) => setTimeout(r, pauses[k])); if (over()) throw e }
}
