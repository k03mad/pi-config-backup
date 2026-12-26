import assert from 'node:assert/strict';
import {mkdir, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {test} from 'node:test';

import {readSettings} from '../../app/lib/config.ts';
import {setup} from '../helpers.ts';

test('defaults to disabled and normalizes home-relative paths', async t => {
  const {home, configure, file} = await setup(t);
  assert.equal(await readSettings(), undefined);
  await writeFile(file, '{}');
  assert.equal(await readSettings(), undefined);
  await configure({directory: '~/backup', includePaths: [path.join(home, 'a'), '~/b/c']});

  assert.deepEqual(await readSettings(), {
    directory: path.join(home, 'backup'),
    includePaths: ['a', 'b/c'],
    excludePaths: [],
    keepCount: 30,
    intervalHours: 6,
  });
});

test('refuses traversal, malformed settings and unreadable files', async t => {
  const {file, configure} = await setup(t);

  for (const section of [
    null,
    [],
    {directory: 'relative'},
    {directory: 123},
    {directory: '~/a\0b'},
    ...['~/', '~/..', '~/../other', String.raw`~/a\b`].map(p => ({includePaths: [p]})),
    {includePaths: 1},
    {excludePaths: 1},
    {excludePaths: ['*.log', 'a\0b']},
    {excludePaths: [true]},
    {excludePaths: [' ']},
    {keepCount: '1'},
    {keepCount: 0.1},
    {keepCount: -1},
    {intervalHours: '1'},
    {intervalHours: -1},
  ]) {
    await configure(
      section && !Array.isArray(section) ? {directory: '~/backup', ...section} : section,
    );

    await assert.rejects(readSettings(), TypeError);
  }

  await rm(file);
  await mkdir(file);
  await assert.rejects(readSettings(), {code: 'EISDIR'});
});
