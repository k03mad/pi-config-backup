import assert from 'node:assert/strict';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test, type TestContext} from 'node:test';

import type {ExtensionAPI} from '@earendil-works/pi-coding-agent';

import extension from '../app/index.ts';

import {setup} from './helpers.ts';

const register = async (
  t: TestContext,
  notify = t.mock.fn(),
): Promise<
  Awaited<ReturnType<typeof setup>> & {
    notify: typeof notify;
    ctx: object;
    start: (event: object, ctx: object) => Promise<void>;
    command: {handler: (args: string, ctx: object) => Promise<void>};
  }
> => {
  const environment = await setup(t);
  const on = t.mock.fn();
  const registerCommand = t.mock.fn();

  const ctx = {hasUI: true, ui: {notify}};
  extension({on, registerCommand} as unknown as ExtensionAPI);
  const start = on.mock.calls[0]?.arguments[1];
  const command = registerCommand.mock.calls[0]?.arguments[1];

  return {...environment, notify, ctx, start, command};
};

test('does not notify on startup when backups are disabled', async t => {
  const {notify, ctx, start} = await register(t);

  await start({}, ctx);

  assert.equal(notify.mock.callCount(), 0);
});

test('explains how to enable manual backups', async t => {
  const {notify, ctx, command} = await register(t);

  await command.handler('', ctx);

  assert.match(notify.mock.calls.at(-1)?.arguments[0], /enable backups/u);
});

test('reports invalid settings only in interactive sessions', async t => {
  const {file, notify, ctx, start} = await register(t);
  await writeFile(file, '{');
  await start({}, ctx);

  await start({}, {hasUI: false});

  assert.equal(notify.mock.calls.at(-1)?.arguments[1], 'error');
});

test('reports a failed manual backup', async t => {
  const {configure, home, notify, ctx, command} = await register(t);
  await configure({directory: `${home}/.pi`});

  await command.handler('', ctx);

  assert.match(notify.mock.calls.at(-1)?.arguments[0], /Backup failed/u);
});

test('identifies the missing path in a scheduled backup', async t => {
  const {configure, settings, notify, ctx, start} = await register(t);
  await configure({...settings, includePaths: ['~/missing']});

  await start({}, ctx);

  assert.match(notify.mock.calls.at(-1)?.arguments[0], /~\/backups.*Missing/u);
});

test('confirms a successful manual backup', async t => {
  const {configure, settings, notify, ctx, command} = await register(t);
  await configure({...settings, directory: '~/second'});

  await command.handler('', ctx);

  assert.equal(notify.mock.calls.at(-1)?.arguments[1], 'info');
});

test('shows the full destination outside the home directory', async t => {
  const {configure, settings, notify, ctx, command} = await register(t);
  const outside = await mkdtemp(path.join(tmpdir(), 'external-'));
  t.after(() => rm(outside, {recursive: true, force: true}));
  await configure({...settings, directory: outside});

  await command.handler('', ctx);

  assert.ok(notify.mock.calls.at(-1)?.arguments[0].includes(outside));
});
