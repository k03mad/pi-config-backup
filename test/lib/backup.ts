import assert from 'node:assert/strict';
import {mkdir, readdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {test} from 'node:test';

import {backup} from '../../app/lib/backup.ts';
import {setup} from '../helpers.ts';

test('throttles scheduled archives within the configured interval', async t => {
  const {settings, configure} = await setup(t);

  await configure(settings);
  t.mock.timers.enable({apis: ['Date'], now: new Date(2026, 1, 1, 12, 30, 0, 9)});

  const first = await backup(settings, false);

  assert.ok(first);
  assert.ok(first.archive.endsWith('20260201T123000.zip'));
  assert.equal(await backup(settings, false), undefined);
});

test('never overwrites colliding archive names', async t => {
  const {settings, configure} = await setup(t);

  await configure(settings);
  t.mock.timers.enable({apis: ['Date'], now: new Date(2026, 1, 1, 12, 30, 0, 9)});

  const first = await backup(settings, false);

  assert.ok(first);
  assert.ok(first.archive.endsWith('20260201T123000.zip'));

  const second = await backup(settings, true);

  assert.ok(second?.archive.endsWith('-009.zip'));
  await assert.rejects(backup(settings, true), /already exists/u);
});

test('prunes only archives with valid timestamps', async t => {
  const {settings, configure} = await setup(t);

  await configure(settings);
  const {directory} = settings;
  await mkdir(directory);
  const unrelated = ['notes', 'pi-backup-20250230T000000.zip', 'pi-backup-20259999T999999.zip'];

  for (const f of [
    ...unrelated,
    'pi-backup-20240101T000000.zip',
    'pi-backup-20230101T000000.zip',
  ]) {
    await writeFile(path.join(directory, f), 'old');
  }

  t.mock.timers.enable({apis: ['Date'], now: new Date(2026, 1, 1, 12, 30, 0, 9)});

  const first = await backup(settings, false);

  assert.ok(first);
  assert.ok(first.archive.endsWith('20260201T123000.zip'));

  const second = await backup(settings, true);

  assert.ok(second?.archive.endsWith('-009.zip'));

  const files = await readdir(directory);

  assert.deepEqual(
    files.toSorted(),
    [...unrelated, 'pi-backup-20260201T123000.zip', 'pi-backup-20260201T123000-009.zip'].toSorted(),
  );
});

test('keeps all archives with zero retention limit', async t => {
  const {settings, configure} = await setup(t);

  await configure(settings);
  const {directory} = settings;
  await mkdir(directory);
  t.mock.timers.enable({apis: ['Date'], now: new Date(2026, 1, 1, 12, 30, 0, 9)});
  await backup(settings, false);
  const files = await readdir(directory);
  t.mock.timers.tick(21_600_001);
  settings.keepCount = 0;

  const third = await backup(settings, false);

  assert.ok(third);

  const retained = await readdir(directory);

  assert.deepEqual(retained.toSorted(), [...files, path.basename(third.archive)].toSorted());
});

test('disables automatic backups with a zero interval', async t => {
  const {settings, configure} = await setup(t);

  await configure(settings);

  settings.intervalHours = 0;

  assert.equal(await backup(settings, false), undefined);
});

test('cleans up the temporary archive and lock when collection fails', async t => {
  const {settings} = await setup(t);

  settings.keepCount = 1;
  const previous = 'pi-backup-20240101T000000.zip';
  await mkdir(settings.directory);
  const file = path.join(settings.directory, previous);

  await writeFile(file, 'previous backup');

  await assert.rejects(backup(settings, true), /No files/u);
  assert.deepEqual(await readdir(settings.directory), [previous]);
  assert.equal(await readFile(file, 'utf8'), 'previous backup');
});
