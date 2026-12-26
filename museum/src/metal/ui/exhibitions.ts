import { useEffect, useState } from 'react'
import { readExhibitions, type Exhibition } from '../content/exhibitions'

let asked: Promise<Exhibition[]> | null = null
const load = () => (asked ??= fetch('/api/exhibitions').then((r) => (r.ok ? r.json() : [])).then(readExhibitions).catch(() => []))
export function useExhibitions(): Exhibition[] { const [list, setList] = useState<Exhibition[]>([]); useEffect(() => { let on = true; void load().then((l) => { if (on) setList(l) }); return () => { on = false } }, []); return list }
