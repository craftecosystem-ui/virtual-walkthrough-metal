self.onmessage = async (e: MessageEvent<{ id: number; url: string; w: number; h: number }>) => {
  const { id, url, w, h } = e.data
  try {
    const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status)
    const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' }), x = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })!
    x.drawImage(b, 0, 0, w, h); b.close(); const data = x.getImageData(0, 0, w, h).data
    ;(self as unknown as Worker).postMessage({ id, data }, [data.buffer])
  } catch { (self as unknown as Worker).postMessage({ id }) }
}
