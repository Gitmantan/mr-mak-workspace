// Vite must not copy public/ (it links to workspace/), so take only the icons.
import { cp } from 'node:fs/promises';
await cp(new URL('../public/assets', import.meta.url), new URL('../dist/assets', import.meta.url), { recursive: true });
