import assert from 'node:assert/strict';
import {readdir} from 'node:fs/promises';
import {registerHooks} from 'node:module';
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
  await configure(settings);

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
  assert.deepEqual(await readdir(settings.directory), []);
});
