import assert from 'node:assert/strict';
import {mkdir, readdir, readFile, writeFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';
import path from 'node:path';
import {test} from 'node:test';

import {setup} from './helpers.ts';

// signal loss of ownership without waiting for the filesystem heartbeat
export const lock = (
  _directory: string,
  options: {onCompromised: (error: Error) => void},
): Promise<() => boolean> => {
  options.onCompromised(new Error('lock lost'));
  return Promise.resolve(() => true);
};

test('discards the completed archive if another process took the lock', async t => {
  const {settings, configure} = await setup(t);

  settings.keepCount = 1;
  await configure(settings);
  await mkdir(settings.directory);
  const previous = 'pi-backup-20240101T000000.zip';
  const file = path.join(settings.directory, previous);
  await writeFile(file, 'previous backup');

  const hooks = registerHooks({
    resolve(name, context, next) {
      return name === 'proper-lockfile' &&
        context.parentURL === new URL('../app/lib/backup.ts', import.meta.url).href
        ? {url: import.meta.url, shortCircuit: true}
        : next(name, context);
    },
  });

  t.after(() => hooks.deregister());

  const {backup} = await import('../app/lib/backup.ts');

  await assert.rejects(backup(settings, true), /lock lost/u);
  assert.deepEqual(await readdir(settings.directory), [previous]);
  assert.equal(await readFile(file, 'utf8'), 'previous backup');
});
