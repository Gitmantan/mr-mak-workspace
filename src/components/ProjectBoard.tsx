import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import type { WorkspaceEntity } from '../types'
import { cardSourceUrl, type BoardImage, type BoardImageKind, type CardDocument, type CardItem } from '../../desktop/service/card-schema.mjs'
import { sectionOf } from '../../desktop/service/project-sections.mjs'
import { api, contentUrl, isDesktop, onServiceEvent, uploadCardImage } from '../desktop/client'
import { entityHash } from '../lib/route'
import { MarkdownView } from './MarkdownDocument'
import { ZoomImage } from './ImagePreview'

interface Snapshot { document: CardDocument; revision: string }
const KINDS: { kind: BoardImageKind; name: string; hint: string }[] = [
  { kind: 'design', name: 'Návrhy', hint: 'Obrázky, které jsi vytvořil, i s promptem.' },
  { kind: 'reference', name: 'Reference', hint: 'Předlohy a fotky, ze kterých se vychází.' },
  { kind: 'game', name: 'Ve hře', hint: 'Jak to teď vypadá ve hře.' },
]
const message = (error: unknown) => error instanceof Error ? error.message : String(error)
const newId = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}-${crypto.randomUUID().slice(0, 8)}` }
const openedId = () => decodeURIComponent(window.location.hash.split('/')[3] || '') || null
const coverOf = (item: CardItem) => item.image || item.images?.[0]?.image
const plain = (text = '') => text.replace(/[*_`#>]/g, '').split('\n').find(line => line.trim()) || ''

/** Saves when you leave the field, so nothing has to be confirmed. */
function Field({ label, value = '', rows, placeholder, onSave }: { label: string; value?: string; rows?: number; placeholder?: string; onSave: (value: string) => void }) {
  const [text, setText] = useState(value)
  const commit = () => { if (text !== value) onSave(text) }
  return <label className="pb-field">{label}{rows
    ? <textarea rows={rows} value={text} placeholder={placeholder} maxLength={20000} onChange={event => setText(event.target.value)} onBlur={commit} />
    : <input value={text} placeholder={placeholder} maxLength={200} onChange={event => setText(event.target.value)} onBlur={commit} />}</label>
}

function Tile({ image, base, chosen, editing, onEdit, onChange, onChoose, onRemove }: { image: BoardImage; base: string; chosen: boolean; editing: boolean; onEdit: (open: boolean) => void; onChange: (patch: Partial<BoardImage>) => void; onChoose: () => void; onRemove: () => void }) {
  const [copied, setCopied] = useState(false)
  const [asking, setAsking] = useState(false)
  const [badUrl, setBadUrl] = useState(false)
  const copy = () => void navigator.clipboard.writeText(image.prompt || '').then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1600) })
  const link = cardSourceUrl(image.url)
  return <article className={`pb-tile${chosen ? ' chosen' : ''}`}>
    <div className="pb-picture"><ZoomImage src={new URL(image.image, base).href} alt={image.title || 'Obrázek'} /></div>
    <div className="pb-copy">
      {editing ? <>
        <Field label="Název" value={image.title} onSave={title => onChange({ title })} />
        <Field label="Čím nebo kde vznikl" value={image.tool} placeholder="Třeba GPT Image, Midjourney, vlastní fotka" onSave={tool => onChange({ tool })} />
        <Field label="Prompt" rows={5} value={image.prompt} onSave={prompt => onChange({ prompt })} />
        <Field label="Poznámka" rows={2} value={image.note} onSave={note => onChange({ note })} />
        <Field label="Odkaz" value={image.url} placeholder="https://" onSave={url => { const ok = !url || !!cardSourceUrl(url); setBadUrl(!ok); if (ok) onChange({ url }) }} />
        {badUrl && <p className="pb-error">Odkaz musí začínat https:// nebo http://.</p>}
        <label className="pb-field">Patří do<select value={image.kind} onChange={event => onChange({ kind: event.target.value as BoardImageKind })}>{KINDS.map(entry => <option key={entry.kind} value={entry.kind}>{entry.name}</option>)}</select></label>
        <div className="pb-actions"><button className="pb-primary" onClick={() => onEdit(false)}>Hotovo</button>{asking ? <><button className="danger" onClick={onRemove}>Opravdu odebrat</button><button onClick={() => setAsking(false)}>Nechat</button></> : <button onClick={() => setAsking(true)}>Odebrat obrázek</button>}</div>
      </> : <>
        {chosen && <span className="pb-chosen">Vybraná podoba</span>}
        {image.title && <h3>{image.title}</h3>}
        {image.tool && <p className="pb-tool">{image.tool}</p>}
        {image.note && <p>{image.note}</p>}
        {link && <a href={link} target="_blank" rel="noopener noreferrer">Otevřít zdroj</a>}
        {image.prompt && <details><summary>Prompt</summary><pre>{image.prompt}</pre><button onClick={copy}>{copied ? 'Zkopírováno' : 'Kopírovat prompt'}</button></details>}
        {isDesktop && <div className="pb-actions"><button onClick={() => onEdit(true)}>{image.prompt || image.tool || image.note ? 'Upravit' : 'Doplnit prompt a původ'}</button>{!chosen && <button onClick={onChoose}>Vybrat jako hlavní</button>}</div>}
      </>}
    </div>
  </article>
}

export default function ProjectBoard({ entity, stepIndex }: { entity: WorkspaceEntity; stepIndex: number }) {
  const step = entity.steps[stepIndex], section = sectionOf(step)
  const [card, setCard] = useState<CardDocument | null>(null)
  const [opened, setOpened] = useState(openedId)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [writing, setWriting] = useState(false)
  const [asking, setAsking] = useState(false)
  const [over, setOver] = useState<BoardImageKind | null>(null)
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const route = `/workspace/cards/${encodeURIComponent(entity.id)}/${stepIndex}`
  const file = contentUrl(`/workspace/${entity.folder}/${step.path}`)
  const base = new URL('.', new URL(file, window.location.href)).href

  const folder = entity.folder, path = step.path
  const load = useCallback(async () => {
    if (isDesktop) return (await api<Snapshot>(route)).document
    const response = await fetch(contentUrl(`/workspace/${folder}/${path}`), { cache: 'no-store' })
    if (!response.ok) throw new Error(`Stránku se nepodařilo načíst (${response.status}).`)
    return await response.json() as CardDocument
  }, [route, folder, path])
  useEffect(() => {
    let current = true
    const refresh = () => { load().then(value => { if (current) setCard(value) }, reason => { if (current) setError(message(reason)) }) }
    const navigate = () => { setOpened(openedId()); setEditing(null); setWriting(false); setAsking(false) }
    refresh()
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') refresh() }, 10000)
    window.addEventListener('focus', refresh); window.addEventListener('hashchange', navigate)
    const off = onServiceEvent(event => { if (event.type === 'workspace-changed') refresh() })
    return () => { current = false; clearInterval(timer); window.removeEventListener('focus', refresh); window.removeEventListener('hashchange', navigate); off() }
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
          catch (reason) { if (attempt === 3 || !/changed on disk/.test(message(reason))) throw reason }
        }
        setStatus(done); return true
      } catch (reason) { setStatus(''); setError(message(reason)); return false }
    }
    const result = queue.current.then(run)
    queue.current = result
    return result
  }, [route])
  const patchItem = useCallback((id: string, update: (item: CardItem) => CardItem, done?: string) => change(items => items.map(item => item.id === id ? update(item) : item), done), [change])
  const patchImage = (id: string, imageId: string, patch: Partial<BoardImage>) => patchItem(id, item => ({ ...item, images: item.images?.map(image => image.id === imageId ? { ...image, ...patch } : image) }))

  const upload = useCallback(async (id: string, kind: BoardImageKind, files: File[]) => {
    const pictures = files.filter(entry => entry.type.startsWith('image/'))
    if (!pictures.length) { if (files.length) setError('Tohle není obrázek. Použij PNG, JPG, WebP nebo GIF.'); return }
    const added: BoardImage[] = []
    try {
      for (const [index, picture] of pictures.entries()) {
        setStatus(`Přidávám obrázek ${index + 1} z ${pictures.length}…`)
        added.push({ id: newId(), kind, image: (await uploadCardImage(entity.id, stepIndex, picture)).image })
      }
    } catch (reason) { setStatus(''); setError(message(reason)) }
    if (!added.length) return
    if (await patchItem(id, item => ({ ...item, image: item.image || added[0].image, images: [...(item.images || []), ...added] }), 'Obrázek je přidaný') && added.length === 1) setEditing(added[0].id)
  }, [entity.id, stepIndex, patchItem])
  useEffect(() => {
    if (!opened || !isDesktop) return
    const paste = (event: ClipboardEvent) => { const files = [...(event.clipboardData?.files || [])]; if (files.some(entry => entry.type.startsWith('image/'))) { event.preventDefault(); void upload(opened, 'design', files) } }
    window.addEventListener('paste', paste)
    return () => window.removeEventListener('paste', paste)
  }, [opened, upload])

  const list = entityHash(entity.id, stepIndex), hashOf = (id: string) => `${list}/${encodeURIComponent(id)}`
  async function create(event: FormEvent) {
    event.preventDefault()
    const title = name.trim(), id = newId()
    if (title && await change(items => [...items, { id, title, images: [] }])) { setName(''); setAdding(false); window.location.hash = hashOf(id) }
  }
  if (!section) return null
  if (!card) return error ? <p className="pb-error" role="alert">{error}</p> : <div className="report-loading" role="status">Otevírám…</div>
  const item = card.items.find(entry => entry.id === opened)
  const feedback = <><span className="pb-status" role="status">{status}</span>{error && <p className="pb-error" role="alert">{error}</p>}</>

  if (!item) return <section className="pb" aria-label={section.name}><div className="pb-inner">
    <header className="pb-head"><h1>{section.name}</h1>{feedback}{isDesktop && !adding && <button className="pb-primary" onClick={() => setAdding(true)}>{section.add}</button>}</header>
    {adding && <form className="pb-new" onSubmit={event => void create(event)}><input autoFocus aria-label="Název" placeholder="Název" maxLength={200} value={name} onChange={event => setName(event.target.value)} /><button className="pb-primary" disabled={!name.trim()}>Založit</button><button type="button" onClick={() => setAdding(false)}>Zrušit</button></form>}
    {card.items.length ? <div className="pb-grid">{card.items.map(entry => { const cover = coverOf(entry), count = entry.images?.length || 0; return <a key={entry.id} className="pb-card" href={hashOf(entry.id)}>
      <div className="pb-cover">{cover ? <img src={new URL(cover, base).href} alt="" loading="lazy" /> : <span>Zatím bez obrázku</span>}</div>
      <div className="pb-copy"><h2>{entry.title}</h2>{entry.body && <p className="pb-short">{plain(entry.body)}</p>}{count > 1 && <p className="pb-tool">Obrázků: {count}</p>}</div>
    </a> })}</div> : <p className="pb-empty">Zatím tu nic není. Začni tlačítkem {section.add}.</p>}
  </div></section>

  const cover = coverOf(item)
  return <section className="pb" aria-label={item.title}><div className="pb-inner">
    <a className="pb-back" href={list}>← {section.name}</a>
    <header className="pb-head">{writing ? <Field label="Název" value={item.title} onSave={title => { if (title.trim()) void patchItem(item.id, entry => ({ ...entry, title: title.trim() })) }} /> : <h1>{item.title}</h1>}{feedback}</header>
    <div className="pb-hero">
      <div className="pb-hero-picture">{cover ? <ZoomImage src={new URL(cover, base).href} alt={item.title} /> : <span>Vybraná podoba se ukáže tady</span>}</div>
      <div className="pb-hero-copy">
        <h2>Návrh</h2>
        {writing ? <Field label="Popis, vzhled, rozměry, co je důležité" rows={12} value={item.body} onSave={body => void patchItem(item.id, entry => ({ ...entry, body }))} />
          : item.body ? <div className="pb-prose"><MarkdownView text={item.body} baseUrl={base} /></div> : <p className="pb-empty">Napiš, jak to má vypadat a co je důležité.</p>}
        {isDesktop && <div className="pb-actions"><button onClick={() => { setWriting(!writing); setAsking(false) }}>{writing ? 'Hotovo' : 'Upravit návrh'}</button>{writing && (asking ? <><button className="danger" onClick={() => { void change(items => items.filter(entry => entry.id !== item.id)).then(ok => { if (ok) window.location.hash = list }) }}>Opravdu odebrat</button><button onClick={() => setAsking(false)}>Nechat</button></> : <button onClick={() => setAsking(true)}>Odebrat celou položku</button>)}</div>}
      </div>
    </div>
    {KINDS.map(({ kind, name: heading, hint }) => {
      const images = (item.images || []).filter(image => image.kind === kind)
      return <section key={kind} className={`pb-group${over === kind ? ' over' : ''}`} onDragOver={event => { if (isDesktop && event.dataTransfer.types.includes('Files')) { event.preventDefault(); setOver(kind) } }} onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setOver(null) }} onDrop={event => { event.preventDefault(); setOver(null); void upload(item.id, kind, [...event.dataTransfer.files]) }}>
        <header><h2>{heading}</h2><p>{hint}</p>{isDesktop && <label className="pb-add">Přidat obrázky<input type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif" onChange={event => { const files = [...(event.target.files || [])]; event.target.value = ''; void upload(item.id, kind, files) }} /></label>}</header>
        {images.length ? <div className="pb-tiles">{images.map(image => <Tile key={image.id} image={image} base={base} chosen={image.image === cover} editing={editing === image.id} onEdit={open => setEditing(open ? image.id : null)} onChange={patch => void patchImage(item.id, image.id, patch)} onChoose={() => void patchItem(item.id, entry => ({ ...entry, image: image.image }))} onRemove={() => { setEditing(null); void patchItem(item.id, entry => { const images = entry.images?.filter(other => other.id !== image.id) || []; return { ...entry, images, image: entry.image === image.image ? images[0]?.image || '' : entry.image } }) }} />)}</div>
          : isDesktop && <p className="pb-drop">{kind === 'design' ? 'Přetáhni sem obrázky, nebo je vlož přes Ctrl+V.' : 'Přetáhni sem obrázky.'}</p>}
      </section>
    })}
  </div></section>
}
