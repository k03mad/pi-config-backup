import {constants, createWriteStream} from 'node:fs';
import {lstat, open, readdir, readlink, realpath} from 'node:fs/promises';
import {homedir} from 'node:os';
import path from 'node:path';
import type {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';

import {getAgentDir} from '@earendil-works/pi-coding-agent';
import picomatch from 'picomatch';
import {ZipFile} from 'yazl';

import type {Settings} from './config.ts';

const EXCLUDE_PATHS = [
  '*.pyc',
  '.DS_Store',
  '__pycache__',
  'pi-backup-*.zip',
  '.pi/agent/auth.json',
  '.pi/agent/bin',
  '.pi/agent/git',
  '.pi/agent/install',
  '.pi/agent/models-store.json',
  '.pi/agent/models.json',
  '.pi/agent/npm',
  '.pi/agent/sessions',
  '.pi/temp',
];

const pattern = (value: string): string => {
  const name = value.trim().replaceAll('\\', '/').replace(/^\.\//u, '').replace(/\/+$/u, '');
  return name.includes('/') ? name : `**/${name}`;
};

export const writeArchive = async (
  target: string,
  {includePaths, excludePaths}: Settings,
): Promise<string[]> => {
  const home = path.join(homedir(), '.pi');
  const agent = path.resolve(getAgentDir());
  const standard = path.relative(path.join(home, 'agent'), agent) === '';
  const root = standard ? '.pi' : '.pi/agent';
  // A custom agent directory can have unrelated siblings. Never archive its parent.
  const source = await realpath(standard ? home : agent);
  const destination = await realpath(path.dirname(target));

  if (path.relative(source, destination) === '') {
    throw new Error('Choose a backup directory different from the source directory.');
  }

  const excluded = picomatch(
    [...EXCLUDE_PATHS, ...excludePaths].map(entry => pattern(entry)),
    {
      dot: true,
      nonegate: true,
      strictBrackets: true,
      nocase: true,
      windows: false,
    },
  );

  // visit parents first and drop explicit paths as the recursive walk reaches them
  const pending = new Set(includePaths.toSorted());
  const missing: string[] = [];
  let files = 0;
  const zip = new ZipFile();
  const output = zip.outputStream as Readable;
  zip.on('error', (err: Error) => output.destroy(err));

  const visit = async (file: string, name: string, remaining?: string[]): Promise<void> => {
    pending.delete(name);

    if (output.destroyed || excluded(name) || path.relative(file, destination) === '') {
      return;
    }

    // reserve the Pi archive root and never copy a custom agent directory under a second name
    if (name === root && file !== source) {
      return;
    }

    if (name !== root && path.relative(file, source) === '') {
      return;
    }

    let info;

    try {
      info = await lstat(file);
    } catch (err) {
      if (remaining && err instanceof Error && 'code' in err && err.code === 'ENOENT') {
        missing.push([name, ...remaining].join('/'));
        return;
      }

      throw err;
    }

    // check every parent without following links or listing unrelated siblings
    const next = remaining?.shift();

    if (next) {
      if (!info.isDirectory()) {
        throw new Error(`Expected a directory, not a file or symbolic link: ~/${name}`);
      }

      await visit(path.join(file, next), `${name}/${next}`, remaining);
      return;
    }

    const {mtime, mode} = info;

    if (info.isDirectory()) {
      zip.addEmptyDirectory(name, {mtime, mode});

      for (const child of await readdir(file)) {
        if (child.includes('\\')) {
          throw new Error('Cannot store a filename containing a backslash in a ZIP.');
        }

        await visit(path.join(file, child), `${name}/${child}`);
      }
    } else if (info.isSymbolicLink()) {
      zip.addBuffer(await readlink(file, {encoding: 'buffer'}), name, {mtime, mode});
      files++;
    } else if (info.isFile()) {
      files++;

      zip.addReadStreamLazy(name, {mtime, mode, size: info.size}, async ready => {
        try {
          const handle = await open(file, constants.O_NOFOLLOW ?? constants.O_RDONLY);
          const stream = handle.createReadStream();
          stream.on('error', err => output.destroy(err));
          ready(null, stream);
        } catch (err) {
          output.destroy(err as Error);
        }
      });
    }
  };

  const collect = async (): Promise<void> => {
    await visit(source, root);

    if (pending.size > 0) {
      const base = await realpath(homedir());

      for (const name of pending) {
        const [first, ...remaining] = name.split('/');

        if (first) {
          await visit(path.join(base, first), first, remaining);
        }
      }
    }

    if (!files) {
      throw new Error('No files to back up. Check excludePaths.');
    }

    zip.end();
  };

  const write = pipeline(output, createWriteStream(target, {flags: 'wx', mode: 0o600}));
  const walk = collect();

  try {
    await Promise.all([walk, write]);
    return missing;
  } catch (err) {
    output.destroy();
    await Promise.allSettled([walk, write]);
    throw err;
  }
};
