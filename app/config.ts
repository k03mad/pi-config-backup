import {readFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import path from 'node:path';

import {getAgentDir} from '@earendil-works/pi-coding-agent';

export interface Settings {
  directory: string;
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

const resolveDirectory = (directory: unknown): string => {
  if (typeof directory === 'string' && !directory.includes('\u0000')) {
    if (path.isAbsolute(directory)) {
      return path.resolve(directory);
    }

    if (directory.startsWith('~/') || directory.startsWith(`~${path.sep}`)) {
      return path.resolve(homedir(), `.${directory.slice(1)}`);
    }
  }

  throw new TypeError('Expected an absolute path or a path starting with ~/');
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

  const section = record(JSON.parse(raw))['config-backup'];

  if (section === undefined) {
    return undefined;
  }

  const {directory, excludePaths = [], keepCount = 30, intervalHours = 6} = record(section);

  if (directory === undefined) {
    return undefined;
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

  return {directory: resolveDirectory(directory), excludePaths, keepCount, intervalHours};
};
