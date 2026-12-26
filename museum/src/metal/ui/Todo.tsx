'use client'
import { useSyncExternalStore } from 'react'
import { useT } from '../i18n'
import { stationsShown } from '../sutradhar/shown'
import type { Station } from '../world/plan'
import { Drawer } from './Drawer'
import { noStamps, stamps, subscribe } from './passport'
import { Seal } from './Seal'
import { visitStation } from './session'

export const useStamps = () => useSyncExternalStore(subscribe, stamps, noStamps)
const KINDS: { kind: Station['kind']; title: 'todo.making' | 'todo.game' | 'todo.market' }[] = [{ kind: 'making', title: 'todo.making' }, { kind: 'game', title: 'todo.game' }, { kind: 'market', title: 'todo.market' }]
export function TodoSheet() {
  const { t, room, station } = useT(), have = useStamps()
  return (
    <Drawer title={t('todo.title')}>
      <p className="st-hint">{t('todo.lead')}</p>
      {KINDS.map((k) => ({ ...k, list: stationsShown().filter((s) => s.kind === k.kind) })).filter((k) => k.list.length).map((k) => (
        <section key={k.kind} className="st-todo" aria-labelledby={`st-t-${k.kind}`}>
          <h3 className="ui-kicker" id={`st-t-${k.kind}`}>{t(k.title)}</h3>
          <ul>{k.list.map((s) => { const w = station(s.id), done = s.id in have; return (
            <li key={s.id}>
              <Seal id={s.id} on={done} />
              <div><b id={`st-do-${s.id}`}>{w.name}</b><p>{w.line}</p><small>{room(s.zone).name}{done && `. ${t('todo.done')}`}</small></div>
              <button type="button" className="st-btn" id={`st-go-${s.id}`} aria-labelledby={`st-go-${s.id} st-do-${s.id}`} onClick={() => visitStation(s.id)}>{t('todo.go')}</button>
            </li>) })}</ul>
        </section>
      ))}
    </Drawer>
  )
}
