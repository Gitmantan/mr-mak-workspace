import { useState, type FormEvent } from 'react'
import type { WorkspaceEntity } from '../types'
import { cardSourceUrl, type CardItem } from '../../desktop/service/card-schema.mjs'
import { itemDate, sectionOf } from '../../desktop/service/project-sections.mjs'
import { isDesktop } from '../desktop/client'
import { newId, useBoard } from '../lib/board'
import Field from './BoardField'
import { MarkdownView } from './MarkdownDocument'

const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const day = (id: string) => { const date = itemDate(id); return date && new Date(`${date}T12:00`).toLocaleDateString('cs-CZ') }

/** The written pages of a project: basics to read, questions to look up, sources to check. */
export default function ProjectNotes({ entity, stepIndex }: { entity: WorkspaceEntity; stepIndex: number }) {
  const section = sectionOf(entity.steps[stepIndex])
  const { card, base, error, setError, status, change, patchItem } = useBoard(entity, stepIndex)
  const [name, setName] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [opened, setOpened] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  if (!section) return null
  if (!card) return error ? <p className="pb-error" role="alert">{error}</p> : <div className="report-loading" role="status">Otevírám…</div>
  const kind = section.key

  const edit = (id: string | null) => { setEditing(id); setAsking(false) }
  async function create(event: FormEvent) {
    event.preventDefault()
    const title = name?.trim(), id = newId()
    if (title && await change(items => kind === 'dotazy' ? [{ id, title }, ...items] : [...items, { id, title }])) { setName(null); setQuery(''); setOpened(id); edit(id) }
  }
  const save = (id: string, patch: Partial<CardItem>) => void patchItem(id, item => ({ ...item, ...patch }))
  const saveUrl = (id: string, url: string) => { if (url && !cardSourceUrl(url)) setError('Odkaz musí začínat https:// nebo http://.'); else save(id, { url }) }
  const editButton = (item: CardItem) => isDesktop && <button className="pn-edit" aria-label={`Upravit: ${item.title}`} onClick={() => edit(item.id)}>Upravit</button>
  const form = (item: CardItem) => <div className="pn-form">
    <Field label={kind === 'dotazy' ? 'Dotaz' : 'Název'} value={item.title} onSave={title => { if (title.trim()) save(item.id, { title: title.trim() }) }} />
    <Field label={kind === 'dotazy' ? 'Odpověď' : kind === 'zdroje' ? 'Na co ho používáme' : 'Text'} rows={kind === 'zdroje' ? 3 : 10} value={item.body} onSave={body => save(item.id, { body })} />
    {kind === 'zdroje' && <><Field label="Licence a co se musí uvést" rows={3} value={item.license} onSave={license => save(item.id, { license })} />
      <Field label="Odkaz" max={2000} value={item.url} placeholder="https://" onSave={url => saveUrl(item.id, url.trim())} /></>}
    <div className="pb-actions"><button className="pb-primary" onClick={() => edit(null)}>Hotovo</button>{asking
      ? <><button className="danger" onClick={() => { edit(null); void change(items => items.filter(entry => entry.id !== item.id), 'Odebráno') }}>Opravdu odebrat</button><button onClick={() => setAsking(false)}>Nechat</button></>
      : <button onClick={() => setAsking(true)}>Odebrat</button>}</div>
  </div>
  const prose = (text: string) => <div className="pb-prose"><MarkdownView text={text} baseUrl={base} /></div>

  const words = fold(query).split(/\s+/).filter(Boolean)
  const found = kind === 'dotazy' ? card.items.filter(item => { const text = fold(`${item.title} ${item.body || ''}`); return words.every(word => text.includes(word)) }) : card.items
  const content = kind === 'zaklad' ? <div className="pn-pages">{found.map(item => <section key={item.id}>{editing === item.id ? form(item) : <>
    <header><h2>{item.title}</h2>{editButton(item)}</header>
    {item.body ? prose(item.body) : <p className="pb-empty">Zatím prázdné.</p>}
  </>}</section>)}</div>
    : kind === 'dotazy' ? <div className="pn-list">{found.map(item => <article key={item.id}>{editing === item.id ? form(item) : <>
      <h2><button className="pn-question" aria-expanded={opened === item.id} onClick={() => setOpened(opened === item.id ? null : item.id)}><span>{item.title}</span>{!item.body && <em>Čeká na odpověď</em>}</button></h2>
      {opened === item.id && <div className="pn-answer">{item.body ? prose(item.body) : <p className="pb-empty">Odpověď tu ještě není.</p>}<footer>{day(item.id)}{editButton(item)}</footer></div>}
    </>}</article>)}</div>
      : <div className="pn-list">{found.map(item => { const link = cardSourceUrl(item.url); return <article key={item.id}>{editing === item.id ? form(item) : <div className="pn-source">
        <h2>{link ? <a href={link} target="_blank" rel="noopener noreferrer">{item.title}</a> : item.title}</h2>
        <div><h3>Na co</h3>{item.body ? prose(item.body) : <p className="pb-empty">Nevyplněno</p>}</div>
        <div><h3>Licence</h3>{item.license ? prose(item.license) : <p className="pb-empty">Nevyplněno</p>}</div>
        {editButton(item)}
      </div>}</article> })}</div>

  return <section className="pb" aria-label={section.name}><div className="pb-inner pn-inner">
    <header className="pb-head"><h1>{section.name}</h1><span className="pb-status" role="status">{status}</span>{isDesktop && name === null && <button className="pb-primary" onClick={() => setName('')}>{section.add}</button>}</header>
    {error && <p className="pb-error" role="alert">{error}</p>}
    {name !== null && <form className="pb-new" onSubmit={event => void create(event)}><input autoFocus aria-label={section.add} placeholder={kind === 'dotazy' ? 'Na co se chceš zeptat?' : 'Název'} maxLength={200} value={name} onChange={event => setName(event.target.value)} /><button className="pb-primary" disabled={!name.trim()}>Přidat</button><button type="button" onClick={() => setName(null)}>Zrušit</button></form>}
    {kind === 'dotazy' && card.items.length > 0 && <div className="pb-new"><input type="search" aria-label="Hledat v dotazech" placeholder="Hledat v dotazech a odpovědích" value={query} onChange={event => setQuery(event.target.value)} /></div>}
    {found.length ? content : <p className="pb-empty">{card.items.length ? 'Nic takového tu není.' : `Zatím tu nic není. Začni tlačítkem ${section.add}.`}</p>}
  </div></section>
}
