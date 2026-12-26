import {homedir} from 'node:os';
import path from 'node:path';

import type {ExtensionAPI, ExtensionContext} from '@earendil-works/pi-coding-agent';

import {backup} from './lib/backup.ts';
import {readSettings} from './lib/config.ts';

const run = async (ctx: ExtensionContext, force: boolean): Promise<void> => {
  let settings;

  try {
    settings = await readSettings();
  } catch {
    if (ctx.hasUI) {
      ctx.ui.notify('Backup skipped. Check config-backup settings in ext-config.json.', 'error');
    }

    return;
  }

  if (!settings) {
    if (force && ctx.hasUI) {
      ctx.ui.notify('Set config-backup.directory in ext-config.json to enable backups.', 'warning');
    }

    return;
  }

  try {
    const result = await backup(settings, force);

    if (result && ctx.hasUI) {
      const {archive, missing} = result;
      const home = homedir();

      const display = archive.startsWith(`${home}${path.sep}`)
        ? `~${archive.slice(home.length)}`
        : archive;

      if (missing.length > 0) {
        ctx.ui.notify(`Backup created: ${display}. Missing: ~/${missing.join(', ~/')}`, 'warning');
      } else {
        ctx.ui.notify(`Backup created: ${display}`, 'info');
      }
    }
  } catch (err) {
    if (ctx.hasUI) {
      const message = err instanceof Error ? err.message : String(err);
      ctx.ui.notify(`Backup failed: ${message}`, 'error');
    }
  }
};

export default function configBackup(pi: ExtensionAPI): void {
  pi.on('session_start', (_event, ctx) => run(ctx, false));

  pi.registerCommand('backup', {
    description: 'Back up Pi configuration now, ignoring the automatic backup interval',
    handler: (_args, ctx) => run(ctx, true),
  });
}
