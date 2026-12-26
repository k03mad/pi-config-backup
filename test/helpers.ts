import assert from 'node:assert/strict';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {homedir, tmpdir} from 'node:os';
import path from 'node:path';
import type {TestContext} from 'node:test';

import {getAgentDir} from '@earendil-works/pi-coding-agent';

import type {Settings} from '../app/lib/config.ts';

export const setup = async (
  t: TestContext,
  custom = false,
): Promise<{
  home: string;
  agent: string;
  file: string;
  settings: Settings;
  configure: (data: unknown) => Promise<void>;
}> => {
  const home = await mkdtemp(path.join(tmpdir(), 'backup-'));
  t.after(() => rm(home, {recursive: true, force: true}));
  const agent = path.join(home, custom ? 'custom' : '.pi/agent');
  await mkdir(agent, {recursive: true});
  t.mock.property(process, 'env', {...process.env, PI_CODING_AGENT_DIR: agent});
  const os = await import('node:os');
  const {syncBuiltinESMExports} = await import('node:module');
  const mock = t.mock.method(os.default, 'homedir', () => home);
  syncBuiltinESMExports();

  t.after(() => {
    mock.mock.restore();
    syncBuiltinESMExports();
  });

  assert.equal(homedir(), home);
  assert.equal(getAgentDir(), agent);
  const file = path.join(agent, 'ext-config.json');

  return {
    home,
    agent,
    file,
    settings: {
      directory: path.join(home, 'backups'),
      intervalHours: 6,
      keepCount: 2,
      includePaths: [],
      excludePaths: [],
    },
    configure: (data: unknown) => writeFile(file, JSON.stringify({'config-backup': data})),
  };
};
