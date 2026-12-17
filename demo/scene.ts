import {mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';

const setup = async ({agent}: {agent: string}): Promise<void> => {
  const settings = {
    'config-backup': {directory: '~/Backups/pi', intervalHours: 0, excludePaths: ['*.log']},
  };

  await writeFile(path.join(agent, 'ext-config.json'), JSON.stringify(settings));
  await mkdir(path.join(agent, 'prompts'));
  await mkdir(path.join(agent, 'skills/review'), {recursive: true});
  await writeFile(path.join(agent, 'prompts/summary.md'), 'Summarize the changes.\n');
  await writeFile(path.join(agent, 'skills/review/SKILL.md'), 'Review the current diff.\n');
  await writeFile(path.join(agent, 'debug.log'), 'Excluded\n');
};

export default [
  {
    cols: 69,
    rows: 24,
    marker: 'SKILL.md',
    project: 'project',
    steps: [
      ['/backup', '\r'],
      ['Backup created', '!unzip -Z1 ~/Backups/pi/*.zip\r'],
    ],
    setup,
    normalize: (text: string): string =>
      text.replace(/pi-backup-\d{8}T\d{6}/u, 'pi-backup-20260101T120000'),
  },
];
