import type { WorkspaceEntity } from '../types'
import { categoryIcon, categoryLabel } from '../lib/categories'
import MakCard from './MakCard'
import MakLogo from './MakLogo'

interface HomeGridProps {
  pinned: WorkspaceEntity[]
  grouped: Map<string, WorkspaceEntity[]>
  offline: boolean
  searching: boolean
  query: string
}

function greeting(): string {
  const h = new Date().getHours()
  if (h < 5) return 'Ještě vzhůru?'
  if (h < 12) return 'Dobré ráno'
  if (h < 18) return 'Dobrý den'
  return 'Dobrý večer'
}

export default function HomeGrid({
  pinned,
  grouped,
  offline,
  searching,
  query,
}: HomeGridProps) {
  const shown = pinned.length + [...grouped.values()].reduce((n, list) => n + list.length, 0)

  return (
    <div className="home">
      <header className="home-hero">
        <MakLogo size={84} />
        <div>
          <h1 className="home-title">{greeting()}</h1>
          <p className="home-sub">
            Vyber projekt, na kterém chceš pokračovat.
            {offline && <span className="home-offline"> · seznam projektů se nepodařilo načíst</span>}
          </p>
        </div>
      </header>

      {searching && (
        <p className="home-filter">
          {shown === 0 ? 'Nic nenalezeno pro' : `Nalezeno ${shown} pro`}{' '}
          „{query.trim()}“, hledá se i v archivu
        </p>
      )}

      {pinned.length > 0 && (
        <section className="home-section">
          <div className="section-head">
            <span className="section-title">{'\u{1F4CC}'} Připnuté</span>
            <span className="section-count">{pinned.length}</span>
          </div>
          <div className="card-grid">
            {pinned.map(e => (
              <MakCard key={e.id} entity={e} />
            ))}
          </div>
        </section>
      )}

      {[...grouped.entries()].map(([cat, list]) => (
        <section key={cat} className="home-section">
          <div className="section-head">
            <span className="section-title">
              {categoryIcon(cat)} {categoryLabel(cat)}
            </span>
            <span className="section-count">{list.length}</span>
          </div>
          <div className="card-grid">
            {list.map(e => (
              <MakCard key={e.id} entity={e} />
            ))}
          </div>
        </section>
      ))}

      {shown === 0 && !searching && (
        <div className="home-empty">
          {offline
            ? 'Seznam projektů se nepodařilo načíst.'
            : 'Zatím tu nic není. Založ první projekt tlačítkem nahoře.'}
        </div>
      )}
    </div>
  )
}
