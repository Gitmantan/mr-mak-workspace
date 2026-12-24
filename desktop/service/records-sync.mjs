import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { saveJson } from './util.mjs';
import { validateCard } from './card-schema.mjs';

// Keeps a separate records folder in step with its own git remote, so notes
// written elsewhere (for example by Claude in the cloud) arrive here and ours
// get there. Does nothing unless the folder is a git repository with an origin.
const run = promisify(execFile);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const keyed = value => Array.isArray(value) && value.length > 0 && value.every(entry => plain(entry) && typeof entry.id === 'string');

// Three-way merge of the JSON records. Lists are matched by entry ID. When both
// sides changed the same field, this computer wins; git history keeps the other.
export function mergeRecords(base, ours, theirs) {
  if (same(ours, theirs) || same(base, theirs)) return ours;
  if (same(base, ours)) return theirs;
  if (plain(ours) && plain(theirs)) {
    const from = plain(base) ? base : {}, result = {};
    for (const key of new Set([...Object.keys(ours), ...Object.keys(theirs)])) {
      const value = mergeRecords(from[key], ours[key], theirs[key]);
      if (value !== undefined) result[key] = value;
    }
    return result;
  }
  if ([ours, theirs].every(value => keyed(value) || (Array.isArray(value) && !value.length)) && (keyed(ours) || keyed(theirs))) {
    const find = (list, id) => (Array.isArray(list) ? list : []).find(entry => entry?.id === id);
    const result = [], used = new Set();
    const add = id => {
      if (used.has(id)) return; used.add(id);
      const b = find(base, id), o = find(ours, id), t = find(theirs, id);
      // An entry removed on one side stays only if the other side edited it.
      if (o && t) result.push(mergeRecords(b, o, t));
      else if (o && (!b || !same(b, o))) result.push(o);
      else if (t && (!b || !same(b, t))) result.push(t);
    };
    // New entries from the other side keep their place at the start or the end.
    const firstKnown = theirs.findIndex(entry => find(ours, entry.id));
    theirs.slice(0, Math.max(0, firstKnown)).filter(entry => !find(base, entry.id)).forEach(entry => add(entry.id));
    ours.forEach(entry => add(entry.id)); theirs.forEach(entry => add(entry.id));
    return result;
  }
  return ours;
}

export class RecordsSync {
  constructor(folder, { changed = () => {}, delay = 4000 } = {}) { this.folder = folder; this.changed = changed; this.delay = delay; this.running = null; }
  async git(...args) {
    const { stdout } = await run('git', ['-C', this.folder, '-c', 'core.quotepath=off', ...args], { windowsHide: true, timeout: 90000, maxBuffer: 32 * 1024 * 1024, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' } });
    return stdout.trim();
  }
  async enabled() {
    try {
      // Only the folder's own repository, never one that merely contains it.
      if (await this.git('rev-parse', '--show-prefix')) return false;
      return !!(await this.git('remote', 'get-url', 'origin'));
    } catch { return false; }
  }
  // The app and MCP servers may run together; a directory works as their lock.
  async lock() {
    const file = path.join(this.folder, '.mrmak', 'sync-lock');
    await mkdir(path.dirname(file), { recursive: true });
    for (let attempt = 0; attempt < 2; attempt++) {
      try { await mkdir(file); return () => rm(file, { recursive: true, force: true }); }
      catch (error) {
        if (error.code !== 'EEXIST') throw error;
        const info = await stat(file).catch(() => null);
        if (info && Date.now() - info.mtimeMs < 5 * 60 * 1000) return null;
        await rm(file, { recursive: true, force: true });
      }
    }
    return null;
  }
  sync() { return this.running ||= this.once().finally(() => { this.running = null; }); }
  async once() {
    if (!(await this.enabled())) return { enabled: false };
    const release = await this.lock();
    if (!release) return { enabled: true, busy: true };
    let state;
    try {
      await this.git('add', '-A');
      if (await this.git('status', '--porcelain')) await this.git('commit', '-q', '-m', 'Záznamy z počítače');
      await this.git('fetch', '-q', 'origin');
      const branch = await this.git('rev-parse', '--abbrev-ref', 'HEAD'), remote = `origin/${branch}`;
      if (await this.git('rev-parse', '--verify', '-q', remote).catch(() => '')) {
        if (Number(await this.git('rev-list', '--count', `HEAD..${remote}`))) { await this.merge(remote); this.changed(); }
        if (Number(await this.git('rev-list', '--count', `${remote}..HEAD`))) await this.git('push', '-q', 'origin', branch);
      } else await this.git('push', '-q', '-u', 'origin', branch);
      state = { enabled: true, ok: true, at: new Date().toISOString() };
    } catch (error) {
      state = { enabled: true, ok: false, at: new Date().toISOString(), error: String(error.stderr || error.message).trim().slice(0, 400) };
    } finally { await release(); }
    await saveJson(path.join(this.folder, '.mrmak', 'sync.json'), state).catch(() => {});
    return state;
  }
  async merge(remote) {
    try { await this.git('merge', '-q', '--no-edit', remote); return; } catch (error) {
      const files = (await this.git('diff', '--name-only', '--diff-filter=U')).split('\n').filter(Boolean);
      try {
        if (!files.length) throw error;
        for (const file of files) {
          if (!file.endsWith('.json')) throw new Error(`Soubor ${file} se změnil na dvou místech.`, { cause: error });
          const side = async stage => JSON.parse(await this.git('show', `:${stage}:${file}`));
          const merged = mergeRecords(await side(1).catch(() => undefined), await side(2), await side(3));
          if (file.endsWith('.card.json')) validateCard(merged);
          await writeFile(path.join(this.folder, file), JSON.stringify(merged, null, 2) + '\n');
          await this.git('add', '--', file);
        }
        await this.git('commit', '-q', '--no-edit');
      } catch (reason) { await this.git('merge', '--abort').catch(() => {}); throw reason; }
    }
  }
  soon() { clearTimeout(this.timer); this.timer = setTimeout(() => void this.sync(), this.delay); }
  start(interval = 60000) { void this.sync(); this.repeat = setInterval(() => void this.sync(), interval); this.repeat.unref(); }
  async stop() { clearInterval(this.repeat); clearTimeout(this.timer); await this.running; }
}
