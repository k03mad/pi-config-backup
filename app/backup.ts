import {randomUUID} from 'node:crypto';
import {mkdir, readdir, rename, rm, unlink} from 'node:fs/promises';
import path from 'node:path';

import {lock} from 'proper-lockfile';

import {writeArchive} from './archive.ts';
import type {Settings} from './config.ts';

const stamp = (date: Date): string => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 19).replaceAll(/[-:]/gu, '');
};

interface Archive {
  name: string;
  time: number;
}

const listArchives = async (directory: string): Promise<Archive[]> => {
  const archives: Archive[] = [];

  for (const file of await readdir(directory, {withFileTypes: true})) {
    const match = /^pi-backup-(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(?:-(\d{3}))?\.zip$/u.exec(
      file.name,
    );

    if (!match || !file.isFile()) {
      continue;
    }

    const [, year, month, day, hour, minute, second, ms = '000'] = match;
    const date = new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}.${ms}`);

    if (
      Number.isFinite(date.getTime()) &&
      stamp(date) === `${year}${month}${day}T${hour}${minute}${second}`
    ) {
      archives.push({name: file.name, time: date.getTime()});
    }
  }

  return archives.toSorted((a, b) => b.time - a.time);
};

interface BackupResult {
  archive: string;
  missing: string[];
}

export const backup = async (
  settings: Settings,
  force: boolean,
): Promise<BackupResult | undefined> => {
  const {directory, intervalHours, keepCount} = settings;

  if (!force && intervalHours === 0) {
    return undefined;
  }

  await mkdir(directory, {recursive: true, mode: 0o700});
  let lockError: Error | undefined;

  const release = await lock(directory, {
    lockfilePath: path.join(directory, '.pi-backup.lock'),
    retries: {retries: 5, minTimeout: 100, maxTimeout: 1000},
    onCompromised: err => {
      lockError = err;
    },
  });

  try {
    const previous = await listArchives(directory);
    const latest = previous[0];
    const now = new Date();

    if (!force && latest && now.getTime() - latest.time < intervalHours * 3_600_000) {
      return undefined;
    }

    const prefix = `pi-backup-${stamp(now)}`;
    const existing = new Set(previous.map(item => item.name));

    const suffix = existing.has(`${prefix}.zip`)
      ? `-${String(now.getMilliseconds()).padStart(3, '0')}`
      : '';

    const name = `${prefix}${suffix}.zip`;
    const archive = path.join(directory, name);
    const temp = path.join(directory, `.pi-backup-${randomUUID()}.tmp`);

    if (existing.has(name)) {
      throw new Error('Backup already exists. Try again.');
    }

    let missing;

    try {
      missing = await writeArchive(temp, settings);

      if (lockError) {
        throw lockError;
      }

      await rename(temp, archive);
    } finally {
      await rm(temp, {force: true});
    }

    if (keepCount > 0) {
      for (const item of previous.slice(keepCount - 1)) {
        await unlink(path.join(directory, item.name));
      }
    }

    return {archive, missing};
  } finally {
    await release();
  }
};
