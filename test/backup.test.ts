import assert from 'node:assert/strict';
import {mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile} from 'node:fs/promises';
import {homedir, tmpdir} from 'node:os';
import path from 'node:path';
import {afterEach, beforeEach, test} from 'node:test';
import {ZipEntry} from 'node:zlib';

import {backup} from '../app/backup.ts';
import {readSettings, type Settings} from '../app/config.ts';

const {HOME, PI_CODING_AGENT_DIR} = process.env;
let home: string;
let agent: string;

beforeEach(async () => {
  home = await mkdtemp(path.join(tmpdir(), 'pi-backup-'));
  agent = '.pi/agent';
  process.env['HOME'] = home;
  assert.equal(homedir(), home);
});

afterEach(async () => {
  if (HOME === undefined) {
    delete process.env['HOME'];
  } else {
    process.env['HOME'] = HOME;
  }

  if (PI_CODING_AGENT_DIR === undefined) {
    delete process.env['PI_CODING_AGENT_DIR'];
  } else {
    process.env['PI_CODING_AGENT_DIR'] = PI_CODING_AGENT_DIR;
  }

  await rm(home, {recursive: true, force: true});
});

const put = async (name: string, value = name): Promise<void> => {
  const file = path.join(home, name);
  await mkdir(path.dirname(file), {recursive: true});
  await writeFile(file, value);
};

const configure = async (options: Record<string, unknown> = {}): Promise<Settings> => {
  process.env['PI_CODING_AGENT_DIR'] = path.join(home, agent);
  const config = {'config-backup': {directory: '~/backups', ...options}};
  await put(`${agent}/ext-config.json`, JSON.stringify(config));
  const settings = await readSettings();
  assert.ok(settings);
  return settings;
};

interface Archive {
  entries: ZipEntry[];
  names: string[];
  missing: string[];
}

const run = async (options?: Record<string, unknown>): Promise<Archive> => {
  const settings = await configure(options);
  const result = await backup(settings, true);
  assert.ok(result);
  const entries = [...ZipEntry.read(await readFile(result.archive))];
  const names = entries.map(entry => entry.name);
  assert.equal(new Set(names).size, names.length);
  return {missing: result.missing, entries, names};
};

test('backs up only Pi by default and respects the automatic interval', async () => {
  await put('.pi/agent/auth.json');
  await put('.pi/temp/log');
  await put('.agents/skills/example/SKILL.md');
  const {names, missing} = await run();
  assert.deepEqual(names, ['.pi/', '.pi/agent/', '.pi/agent/ext-config.json']);
  assert.deepEqual(missing, []);
  assert.equal(await backup(await configure(), false), undefined);
});

test('includes files and overlapping directories once, with home-relative names', async () => {
  const skill = '.agents/skills/example/SKILL.md';
  await put(skill);
  await put('.agents/private');
  await put('.toolrc');

  const {names, entries, missing} = await run({
    includePaths: [
      `~/${skill}`,
      '~/.agents/skills',
      '~/.agents/skills/',
      '~/.agents/skills/missing',
      path.join(home, '.toolrc'),
      '~/.pi/agent',
      '~/missing/file',
    ],
  });

  assert.deepEqual(missing, ['.agents/skills/missing', 'missing/file']);
  assert.ok(names.includes('.toolrc'));
  assert.ok(!names.includes('.agents/private'));
  const content = await entries.find(entry => entry.name === skill)?.content();
  assert.equal(content?.toString(), skill);
});

test('explicit paths cannot bypass excluded parents or include the destination', async () => {
  await put('data/ignored/item');
  await put('data/__pycache__/item');
  await put('data/logs/debug.log');
  await put('backups/private');

  const {names} = await run({
    includePaths: [
      '~/data/ignored/item',
      '~/data/__pycache__/item',
      '~/data/logs',
      '~/backups/private',
    ],
    excludePaths: ['data/ignored', '*.log'],
  });

  assert.deepEqual(names, ['.pi/', '.pi/agent/', '.pi/agent/ext-config.json', 'data/logs/']);
});

test('stores links without following them and rejects linked ancestors', async () => {
  await put('private/item');
  await symlink('private', path.join(home, 'link'));
  const {entries, names} = await run({includePaths: ['~/link']});
  assert.ok(entries.find(entry => entry.name === 'link')?.isSymlink);
  assert.ok(!names.includes('link/item'));
  await assert.rejects(run({includePaths: ['~/link/item'], keepCount: 1}), /symbolic link/u);
  const files = await readdir(path.join(home, 'backups'));
  assert.equal(files.length, 1);
});

test('keeps a custom agent directory under .pi/agent without exposing excluded files', async () => {
  agent = 'profiles/pi';
  await put('profiles/pi/auth.json');
  await put('profiles/shared');
  const {names} = await run({includePaths: ['~/profiles', '~/profiles/pi/auth.json']});

  assert.deepEqual(names, [
    '.pi/agent/',
    '.pi/agent/ext-config.json',
    'profiles/',
    'profiles/shared',
  ]);
});

test('rejects malformed entries, the entire home and paths outside it', async () => {
  for (const includePaths of [
    '~/one',
    [null],
    ['relative'],
    ['~/'],
    [home],
    ['~/../other'],
    [`${home}-other/file`],
  ]) {
    await assert.rejects(configure({includePaths}), TypeError);
  }
});
