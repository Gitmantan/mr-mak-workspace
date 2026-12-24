export const CATEGORY_ICONS: Record<string, string> = {
  'image-gen': '\u{1F3A8}',
  'analytics': '\u{1F4CA}',
  'research': '\u{1F50D}',
  'lead-magnet': '\u{1F9F2}',
  'game': '\u{1F3AE}',
  'dev': '\u{1F6E0}\u{FE0F}',
}

export function categoryIcon(category: string): string {
  return CATEGORY_ICONS[category] ?? '\u{1F4C1}'
}

const CATEGORY_LABELS: Record<string, string> = { game: 'Hry', project: 'Projekty', research: 'Poznámky', 'image-gen': 'Obrázky', dev: 'Vývoj', tools: 'Nástroje', analytics: 'Přehledy', 'lead-magnet': 'Ostatní', other: 'Ostatní' }
export const categoryLabel = (category: string): string => CATEGORY_LABELS[category] ?? category.replace(/-/g, ' ')
