import {readFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import path from 'node:path';

import {getAgentDir} from '@earendil-works/pi-coding-agent';

export interface Settings {
  directory: string;
  includePaths: string[];
  excludePaths: string[];
  keepCount: number;
  intervalHours: number;
}

const record = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError('Expected a JSON object');
  }

  return value as Record<string, unknown>;
};

const resolvePath = (value: unknown): string => {
  if (typeof value === 'string' && !value.includes('\u0000')) {
    if (path.isAbsolute(value)) {
      return path.resolve(value);
    }

    if (value.startsWith('~/') || value.startsWith(`~${path.sep}`)) {
      return path.resolve(homedir(), `.${value.slice(1)}`);
    }
  }

  throw new TypeError('Expected an absolute path or a path starting with ~/');
};

const includeName = (value: unknown): string => {
  const relative = path.relative(homedir(), resolvePath(value));
  const name = relative.split(path.sep).join('/');

  if (
    !name ||
    path.isAbsolute(relative) ||
    name === '..' ||
    name.startsWith('../') ||
    name.includes('\\')
  ) {
    throw new TypeError('Expected a path inside the home directory');
  }

  return name;
};

export const readSettings = async (): Promise<Settings | undefined> => {
  let raw: string;

  try {
    raw = await readFile(path.join(getAgentDir(), 'ext-config.json'), 'utf8');
  } catch (err) {
    if (err instanceof Error && 'code' in err && err.code === 'ENOENT') {
      return undefined;
    }

    throw err;
  }

  const {'config-backup': section = {}} = record(JSON.parse(raw));

  const {
    directory,
    includePaths = [],
    excludePaths = [],
    keepCount = 30,
    intervalHours = 6,
  } = record(section);

  if (directory === undefined) {
    return undefined;
  }

  if (!Array.isArray(includePaths)) {
    throw new TypeError('Invalid includePaths');
  }

  if (
    !Array.isArray(excludePaths) ||
    !excludePaths.every(
      entry => typeof entry === 'string' && entry.trim() && !entry.includes('\u0000'),
    )
  ) {
    throw new TypeError('Invalid excludePaths');
  }

  if (typeof keepCount !== 'number' || !Number.isSafeInteger(keepCount) || keepCount < 0) {
    throw new TypeError('Invalid keepCount');
  }

  if (typeof intervalHours !== 'number' || !Number.isFinite(intervalHours) || intervalHours < 0) {
    throw new TypeError('Invalid intervalHours');
  }

  return {
    directory: resolvePath(directory),
    includePaths: includePaths.map(entry => includeName(entry)),
    excludePaths,
    keepCount,
    intervalHours,
  };
};
