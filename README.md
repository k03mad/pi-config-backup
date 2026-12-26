[cmd-btw](https://github.com/k03mad/pi-cmd-btw/blob/master/README.md) · [cmd-context](https://github.com/k03mad/pi-cmd-context/blob/master/README.md)\
[prompt-code-audit](https://github.com/k03mad/pi-prompt-code-audit/blob/master/README.md) · [prompt-codex-image](https://github.com/k03mad/pi-prompt-codex-image/blob/master/README.md) · [prompt-deps-rollout](https://github.com/k03mad/pi-prompt-deps-rollout/blob/master/README.md)\
[tool-background](https://github.com/k03mad/pi-tool-background/blob/master/README.md) · [tool-reload](https://github.com/k03mad/pi-tool-reload/blob/master/README.md) · [tool-subagent](https://github.com/k03mad/pi-tool-subagent/blob/master/README.md) · [tool-todo](https://github.com/k03mad/pi-tool-todo/blob/master/README.md) · [tool-web](https://github.com/k03mad/pi-tool-web/blob/master/README.md)\
[ui-bell](https://github.com/k03mad/pi-ui-bell/blob/master/README.md) · [ui-clean-copy](https://github.com/k03mad/pi-ui-clean-copy/blob/master/README.md) · [ui-edit](https://github.com/k03mad/pi-ui-edit/blob/master/README.md) · [ui-editor](https://github.com/k03mad/pi-ui-editor/blob/master/README.md) · [ui-footer](https://github.com/k03mad/pi-ui-footer/blob/master/README.md) · [ui-rounded](https://github.com/k03mad/pi-ui-rounded/blob/master/README.md) · [ui-shell](https://github.com/k03mad/pi-ui-shell/blob/master/README.md) · [ui-sidebar](https://github.com/k03mad/pi-ui-sidebar/blob/master/README.md)\
[session-memory](https://github.com/k03mad/pi-session-memory/blob/master/README.md) · [session-name](https://github.com/k03mad/pi-session-name/blob/master/README.md) · [session-temp](https://github.com/k03mad/pi-session-temp/blob/master/README.md)\
[agents-md](https://github.com/k03mad/pi-agents-md/blob/master/README.md) · **`config-backup`** · [openai-fast](https://github.com/k03mad/pi-openai-fast/blob/master/README.md)

# [Pi Config Backup](https://pi.dev/packages/@k03mad/pi-config-backup)

Back up your [Pi](https://pi.dev) configuration to a ZIP file at session start or on demand with `/backup`.

![Pi confirms the ZIP backup and unzip lists the saved settings, prompt and skill](https://raw.githubusercontent.com/k03mad/pi-config-backup/master/screenshot.svg)

## Install

```bash
pi install npm:@k03mad/pi-config-backup
```

## Configuration

Set a destination in `~/.pi/agent/ext-config.json` to enable backups. Only `directory` is required. The other fields below show their defaults.

```json
{
  "config-backup": {
    "directory": "~/Backups/pi",
    "includePaths": [],
    "excludePaths": [],
    "keepCount": 30,
    "intervalHours": 6
  }
}
```

- `directory` accepts an absolute path or a path starting with `~/`. Pi creates it on the first backup.
- `includePaths` adds files or directories inside your home directory, for example `["~/.agents/skills", "~/.toolrc"]`. Use absolute or `~/` paths, not globs. Pi warns about missing paths and saves the rest.
- `excludePaths` adds glob patterns to the built-in exclusions. For example, `["*.log", ".pi/agent/custom/*"]` skips log files anywhere and the contents of the `custom` directory. Patterns match archive paths with `/` separators, including hidden files.
- `keepCount` limits the number of archives in the destination. Set it to `0` to keep them all. Old backups are removed only after a new archive is saved.
- `intervalHours` sets the minimum time between automatic backups. Pi checks at session start, not on a background timer. Set it to `0` for manual backups only.

## Usage

Run `/backup` to create an archive immediately, even if the latest backup is recent. Pi reads the settings again on every backup attempt and shows the path when it succeeds.

Archives preserve paths relative to your home directory. To restore, extract the ZIP into `~/`. If you use a custom Pi agent directory, restore it from `.pi/agent/` in the archive. Symbolic links are stored as links, not followed. Paths with a symlink in a parent component are rejected.

The following exclusions always apply:

- `.pi/agent/auth.json`, `.pi/agent/models.json` and `.pi/agent/models-store.json`
- `bin`, `git`, `install`, `npm` and `sessions` under `.pi/agent/`
- `.pi/temp/` and the backup destination itself
- `*.pyc`, `.DS_Store`, `__pycache__` and `pi-backup-*.zip` anywhere
