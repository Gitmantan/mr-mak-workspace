import { useCallback, useEffect, useRef, useState } from 'react'
import type { WorkspaceEntity } from '../types'
import type { CardDocument, CardItem } from '../../desktop/service/card-schema.mjs'
import { api, contentUrl, isDesktop, onServiceEvent } from '../desktop/client'

interface Snapshot { document: CardDocument; revision: string }
export const errorText = (error: unknown) => error instanceof Error ? error.message : String(error)
export const newId = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}-${crypto.randomUUID().slice(0, 8)}` }

/** One project page: keeps it fresh and saves every change on the latest version. */
export function useBoard(entity: WorkspaceEntity, stepIndex: number) {
  const [card, setCard] = useState<CardDocument | null>(null)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const route = `/workspace/cards/${encodeURIComponent(entity.id)}/${stepIndex}`
  const folder = entity.folder, path = entity.steps[stepIndex].path
  const base = new URL('.', new URL(contentUrl(`/workspace/${folder}/${path}`), window.location.href)).href

  const load = useCallback(async () => {
    if (isDesktop) return (await api<Snapshot>(route)).document
    const response = await fetch(contentUrl(`/workspace/${folder}/${path}`), { cache: 'no-store' })
    if (!response.ok) throw new Error(`Stránku se nepodařilo načíst (${response.status}).`)
    return await response.json() as CardDocument
  }, [route, folder, path])
  useEffect(() => {
    let current = true
    const refresh = () => { load().then(value => { if (current) setCard(value) }, reason => { if (current) setError(errorText(reason)) }) }
    refresh()
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') refresh() }, 10000)
    window.addEventListener('focus', refresh)
    const off = onServiceEvent(event => { if (event.type === 'workspace-changed') refresh() })
    return () => { current = false; clearInterval(timer); window.removeEventListener('focus', refresh); off() }
  }, [load])

  // Changes run one after another, each on the latest saved version, so a note
  // Claude writes at the same moment is kept.
  const change = useCallback((update: (items: CardItem[]) => CardItem[], done = 'Uloženo') => {
    const run = async () => {
      setError(''); setStatus('Ukládám…')
      try {
        for (let attempt = 0; ; attempt++) {
          const latest = await api<Snapshot>(route)
          const document = { ...latest.document, items: update(latest.document.items) }
          try { await api(route, { document, revision: latest.revision }, 'PUT'); setCard(document); break }
          catch (reason) { if (attempt === 3 || !/changed on disk/.test(errorText(reason))) throw reason }
        }
        setStatus(done); return true
      } catch (reason) { setStatus(''); setError(errorText(reason)); return false }
    }
    const result = queue.current.then(run)
    queue.current = result
    return result
  }, [route])
  const patchItem = useCallback((id: string, update: (item: CardItem) => CardItem, done?: string) => change(items => items.map(item => item.id === id ? update(item) : item), done), [change])
  return { card, base, error, setError, status, setStatus, change, patchItem }
}
