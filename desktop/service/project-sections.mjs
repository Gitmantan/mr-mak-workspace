// A project is one Workspace entity whose tabs are plain .card.json files.
// Boards (viewer "board") hold things such as characters, each with its own
// pictures. Notes (viewer "notes") are written pages: the basics of the game,
// answered questions and used sources. The diary is an ordinary card.
export const PROJECT_SECTIONS = [
  { key: 'zaklad', name: 'Základ hry', viewer: 'notes', template: 'board', one: 'část', add: 'Přidat část' },
  { key: 'postavy', name: 'Postavy', viewer: 'board', template: 'board', one: 'postava', add: 'Nová postava' },
  { key: 'lokace', name: 'Lokace', viewer: 'board', template: 'board', one: 'lokace', add: 'Nová lokace' },
  { key: 'assety', name: 'Assety', viewer: 'board', template: 'board', one: 'asset', add: 'Nový asset' },
  { key: 'dotazy', name: 'Dotazy', viewer: 'notes', template: 'board', one: 'dotaz', add: 'Nový dotaz' },
  { key: 'zdroje', name: 'Zdroje', viewer: 'notes', template: 'board', one: 'zdroj', add: 'Nový zdroj' },
  { key: 'denik', name: 'Deník', viewer: 'card', template: 'gallery', one: 'zápis', add: 'Nový zápis' },
];
export const BOARD_KEYS = PROJECT_SECTIONS.filter(section => section.viewer === 'board').map(section => section.key);
export const sectionFile = key => `${key}.card.json`;
export const sectionOf = step => PROJECT_SECTIONS.find(section => step?.path === sectionFile(section.key));
export const sectionStep = (entity, key) => (entity?.steps || []).findIndex(step => step.path === sectionFile(key));
export const isProject = entity => !!entity?.steps?.some(step => step.viewer === 'board');
export const projectSteps = () => PROJECT_SECTIONS.map(section => ({ name: section.name, path: sectionFile(section.key), viewer: section.viewer }));
// The date lives at the start of the entry ID.
export const itemDate = id => /^(\d{4}-\d{2}-\d{2})-/.exec(id || '')?.[1] || null;
