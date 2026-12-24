import path from 'node:path';
import { readFile, stat } from 'node:fs/promises';

// .mrmak/records-folder.txt (never committed) names the folder that holds
// workspace/. Without it the program keeps records next to itself, as upstream.
// A named folder that is missing is an error: silently falling back would write
// private notes into the program's repository.
export async function recordsFolder(program) {
  const text = await readFile(path.join(program, '.mrmak', 'records-folder.txt'), 'utf8').catch(error => { if (error.code === 'ENOENT') return ''; throw error; });
  const folder = text.replace(/^\uFEFF/, '').trim();
  if (!folder) return program;
  if (!path.isAbsolute(folder)) throw new Error('records-folder.txt must contain a full path.');
  if (!(await stat(path.join(folder, 'workspace', 'workspace.json')).catch(() => null))?.isFile()) throw new Error(`The records folder has no workspace/workspace.json: ${folder}`);
  return folder;
}
