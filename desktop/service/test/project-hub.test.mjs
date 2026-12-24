import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { Workspace } from '../workspace.mjs';
import { CardDocuments } from '../card-documents.mjs';
import { isProject, sectionStep } from '../project-sections.mjs';
import { recordsFolder } from '../records-folder.mjs';

async function fixture(t) {
  const repo = await mkdtemp(path.join(tmpdir(), 'mrmak-hub-'));
  t.after(() => rm(repo, { recursive: true, force: true }));
  await mkdir(path.join(repo, 'workspace'));
  await writeFile(path.join(repo, 'workspace', 'workspace.json'), '{"entities":[]}');
  return repo;
}
test('a project gets its boards and they keep pictures with prompts', async t => {
  const workspace = new Workspace(await fixture(t)), cards = new CardDocuments(workspace);
  const { entity } = await cards.create({ title: 'Příliš žluťoučká hra', template: 'project' });
  assert.equal(entity.id, 'prilis-zlutoucka-hra'); assert.ok(isProject(entity)); assert.equal(entity.steps.length, 7);
  const step = sectionStep(entity, 'postavy'), { document, revision } = await cards.read(entity.id, step);
  document.items.push({ id: 'a', title: 'Hrdina', image: 'media/a.webp', images: [{ id: 'i', image: 'media/a.webp', kind: 'design', prompt: 'Zadání', tool: 'GPT Image' }] });
  await cards.save(entity.id, step, { document, revision });
  assert.equal((await cards.read(entity.id, step)).document.items[0].images[0].prompt, 'Zadání');
  for (const bad of [{ kind: 'jiny' }, { image: '../a.webp' }, { url: 'javascript:alert(1)' }]) {
    const latest = await cards.read(entity.id, step); Object.assign(latest.document.items[0].images[0], bad);
    assert.throws(() => cards.save(entity.id, step, latest));
  }
  assert.notEqual((await cards.createProject('Příliš žluťoučká hra')).entity.id, entity.id);
});
test('sources keep their licence and only complete links', async t => {
  const workspace = new Workspace(await fixture(t)), cards = new CardDocuments(workspace);
  const { entity } = await cards.createProject('Hra'), step = sectionStep(entity, 'zdroje'), { document, revision } = await cards.read(entity.id, step);
  document.items.push({ id: 'a', title: 'Mapa', body: 'Ulice', license: 'ODbL', url: 'https://example.org/' });
  await cards.save(entity.id, step, { document, revision });
  const saved = await cards.read(entity.id, step); assert.equal(saved.document.items[0].license, 'ODbL');
  saved.document.items[0].url = 'javascript:alert(1)'; assert.throws(() => cards.save(entity.id, step, saved));
});
test('a named records folder is used, and a missing one is never replaced by the program folder', async t => {
  const program = await fixture(t), records = await fixture(t), setting = path.join(program, '.mrmak', 'records-folder.txt');
  assert.equal(await recordsFolder(program), program);
  await mkdir(path.dirname(setting)); await writeFile(setting, `${records}\r\n`);
  assert.equal(await recordsFolder(program), records);
  await writeFile(setting, path.join(records, 'missing'));
  await assert.rejects(recordsFolder(program));
  assert.ok(await readFile(setting));
});
