import { lazy, Suspense, useEffect } from 'react'
import App from '../App'
import { dismissError, sendEvent, startDesktop, surface, useDesktop, windowAction } from './client'
import FilesRail, { FilePreview } from './FilesRail'
import VoiceDock from './VoiceDock'
import { Icon, Nose } from './Icons'
import './desktop.css'

const Chats = lazy(() => import('./Chats'))

export default function DesktopApp() {
  const state = useDesktop()
  useEffect(() => { startDesktop() }, [])
  useEffect(() => {
    if (surface !== 'workspace') return
    const route = () => sendEvent({ type: 'workspace-route', route: location.hash })
    window.addEventListener('hashchange', route)
    return () => window.removeEventListener('hashchange', route)
  }, [])
  // This edition is used from the Claude app: the terminal chats start hidden and
  // open from the rail. Once per window, so opening them again keeps them open.
  useEffect(() => {
    if (surface !== 'chats' || !state.ready || sessionStorage.getItem('mrmak.chats-hidden')) return
    sessionStorage.setItem('mrmak.chats-hidden', '1')
    void windowAction('chats', 'hide')
  }, [state.ready])
  if (!state.ready) return <div className="desktop-boot"><Nose size={70} /><h1>Mr. Mak</h1><p>{state.error || 'Otevírám pracovní místo…'}</p>{state.error && <button className="desk-secondary" onClick={() => startDesktop()}>Připojit znovu</button>}</div>
  return <div className={`desktop-root ${surface}-root`}>
    {surface === 'chats' ? <Suspense fallback={<div className="desktop-boot"><Nose size={50} /></div>}><Chats /></Suspense> : <><div className="workspace-surface"><App />{state.preview && <FilePreview file={state.preview} />}</div><FilesRail /></>}
    {state.error && <div className="desktop-error" role="alert"><span>{state.error}</span><button onClick={dismissError} aria-label="Dismiss error"><Icon name="close" size={16} /></button></div>}
    {!state.connected && <div className="desktop-offline">Připojuji se znovu…</div>}
    {surface === 'chats' && <VoiceDock />}
  </div>
}
