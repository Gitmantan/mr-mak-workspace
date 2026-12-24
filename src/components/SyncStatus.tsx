import { useEffect, useState } from 'react'
import { api } from '../desktop/client'

interface State { enabled: boolean; ok?: boolean; at?: string; error?: string }

/** Whether the records reached GitHub. Shown only when syncing is set up. */
export default function SyncStatus() {
  const [state, setState] = useState<State | null>(null)
  useEffect(() => {
    let current = true
    const load = () => { api<State>('/records-sync').then(value => { if (current) setState(value) }, () => {}) }
    load(); const timer = window.setInterval(load, 20000)
    return () => { current = false; clearInterval(timer) }
  }, [])
  if (!state?.enabled || !state.at) return null
  const time = new Date(state.at).toLocaleTimeString('cs-CZ', { hour: 'numeric', minute: '2-digit' })
  return <span className={`sync-status${state.ok ? '' : ' failed'}`} title={state.error}>{state.ok ? `Na GitHubu v ${time}` : 'Nejde se spojit s GitHubem, záznamy jsou v počítači'}</span>
}
