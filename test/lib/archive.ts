import assert from 'node:assert/strict';
import fs, {mkdir, readFile, symlink, writeFile} from 'node:fs/promises';
import {syncBuiltinESMExports} from 'node:module';
import path from 'node:path';
import {Readable} from 'node:stream';
import {test, type TestContext, type Mock} from 'node:test';

import {writeArchive} from '../../app/lib/archive.ts';
import {setup} from '../helpers.ts';

const secrets = ['auth.json', 'models.json', 'models-store.json'];

test('archives configuration but excludes credentials, generated files, destination and unrelated siblings', async t => {
  const {home, agent, settings} = await setup(t);

  settings.directory = path.join(agent, 'copies');
  await mkdir(settings.directory);

  for (const name of ['config.json', ...secrets, 'ignore.log', 'pi-backup-1.zip']) {
    await writeFile(path.join(agent, name), 'fixture');
  }

  await mkdir(path.join(home, 'extra'));
  await writeFile(path.join(home, 'extra/readme'), 'ok');
  await writeFile(path.join(home, 'private'), 'hidden');
  await symlink('../private', path.join(home, 'extra/link'));

  settings.includePaths = [
    'extra',
    'extra/readme',
    'missing/deep/file',
    '.pi/agent/config.json',
    ...secrets.map(name => `.pi/agent/${name}`),
  ];

  settings.excludePaths = ['*.LOG'];

  const target = path.join(settings.directory, 'file.zip');

  assert.deepEqual(await writeArchive(target, settings), ['missing/deep/file']);

  const zip = await readFile(target);

  assert.equal(zip.toString('hex', 0, 4), '504b0304');

  const names = zip.toString('latin1');

  for (const name of ['.pi/agent/config.json', 'extra/readme', 'extra/link']) {
    assert.ok(names.includes(name));
  }

  assert.doesNotMatch(names, /ignore\.log|pi-backup-1|copies\/|private/u);

  for (const name of secrets) {
    assert.ok(!names.includes(name), name);
  }
});

test('rejects a destination inside the custom agent directory', async t => {
  const {agent, settings} = await setup(t, true);

  await assert.rejects(writeArchive(path.join(agent, 'file.zip'), settings), /different/u);
});

test('refuses to publish an empty archive', async t => {
  const {home, settings} = await setup(t, true);

  const target = path.join(home, 'a.zip');

  await assert.rejects(writeArchive(target, settings), /No files/u);
});

test('maps the custom agent directory without including sibling files', async t => {
  const {home, agent, settings} = await setup(t, true);

  for (const name of secrets) {
    await writeFile(path.join(agent, name), 'fixture');
  }

  await writeFile(path.join(agent, 'one'), 'ok');
  await writeFile(path.join(home, 'sibling'), 'not included');
  settings.includePaths = ['custom', '.pi', ...secrets.map(name => `custom/${name}`)];
  await mkdir(path.join(home, '.pi/agent'), {recursive: true});
  const dest = path.join(home, 'b.zip');
  await writeArchive(dest, settings);

  const names = await readFile(dest, 'latin1');

  assert.ok(names.includes('.pi/agent/one'));
  assert.doesNotMatch(names, /custom\/|sibling/u);

  for (const name of secrets) {
    assert.ok(!names.includes(name), name);
  }
});

const mockSource = async (
  t: TestContext,
): Promise<
  Pick<Awaited<ReturnType<typeof setup>>, 'home' | 'settings'> & {open: Mock<typeof fs.open>}
> => {
  const {home, agent, settings} = await setup(t);

  await writeFile(path.join(agent, 'config.json'), 'ok');
  const open = t.mock.method(fs, 'open', () => Promise.reject(new Error('removed')));
  syncBuiltinESMExports();

  t.after(() => {
    open.mock.restore();
    syncBuiltinESMExports();
  });

  return {home, settings, open};
};

test('reports a file removed before opening', async t => {
  const {home, settings} = await mockSource(t);

  await assert.rejects(writeArchive(path.join(home, 'removed.zip'), settings), /removed/u);
});

test('propagates a stream failure', async t => {
  const {home, settings, open} = await mockSource(t);

  open.mock.mockImplementation(() =>
    Promise.resolve({
      createReadStream: (): Readable =>
        new Readable({
          read(): void {
            this.destroy(new Error('read failed'));
          },
        }),
    } as unknown as fs.FileHandle),
  );

  await assert.rejects(writeArchive(path.join(home, 'failed.zip'), settings), /read failed/u);
});

test('rejects a file that changes size while archiving', async t => {
  const {home, settings, open} = await mockSource(t);

  open.mock.mockImplementation(() =>
    Promise.resolve({
      createReadStream: (): Readable => Readable.from(['changed length']),
    } as unknown as fs.FileHandle),
  );

  await assert.rejects(
    writeArchive(path.join(home, 'changed.zip'), settings),
    /unexpected number of bytes/u,
  );
});

test('refuses intermediate symlinks', async t => {
  const {home, settings} = await setup(t);

  await symlink('.pi/agent', path.join(home, 'alias'));

  settings.includePaths = ['alias/file'];

  await assert.rejects(writeArchive(path.join(home, 'a.zip'), settings), /Expected a directory/u);
});

test('rejects ambiguous ZIP names with backslashes', async t => {
  const {home, agent, settings} = await setup(t);

  await writeFile(path.join(agent, String.raw`a\b`), 'x');

  await assert.rejects(writeArchive(path.join(home, 'b.zip'), settings), /backslash/u);
});
