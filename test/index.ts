import assert from 'node:assert/strict';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';

import type {ExtensionAPI} from '@earendil-works/pi-coding-agent';

import extension from '../app/index.ts';

import {setup} from './helpers.ts';

test('automatic and explicit backups respect settings and show actionable notifications', async t => {
  const {file, configure, settings, home} = await setup(t);
  const on = t.mock.fn();
  const registerCommand = t.mock.fn();
  const notify = t.mock.fn();
  const ctx = {hasUI: true, ui: {notify}};
  extension({on, registerCommand} as unknown as ExtensionAPI);
  const start = on.mock.calls[0]?.arguments[1];
  const command = registerCommand.mock.calls[0]?.arguments[1];
  await start({}, ctx);
  assert.equal(notify.mock.callCount(), 0);
  await command.handler('', ctx);
  assert.match(notify.mock.calls.at(-1)?.arguments[0], /enable backups/u);
  await writeFile(file, '{');
  await start({}, ctx);
  await start({}, {hasUI: false});
  assert.equal(notify.mock.calls.at(-1)?.arguments[1], 'error');
  await configure({directory: `${home}/.pi`});
  await command.handler('', ctx);
  assert.match(notify.mock.calls.at(-1)?.arguments[0], /Backup failed/u);
  await configure({...settings, includePaths: ['~/missing']});
  await start({}, ctx);
  assert.match(notify.mock.calls.at(-1)?.arguments[0], /~\/backups.*Missing/u);
  await configure({...settings, directory: '~/second'});
  await command.handler('', ctx);
  assert.equal(notify.mock.calls.at(-1)?.arguments[1], 'info');
  const outside = await mkdtemp(path.join(tmpdir(), 'external-'));
  t.after(() => rm(outside, {recursive: true, force: true}));
  await configure({...settings, directory: outside});
  await command.handler('', ctx);
  assert.ok(notify.mock.calls.at(-1)?.arguments[0].includes(outside));
});
