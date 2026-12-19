<p align="center">
  <a href="https://github.com/k03mad/pi-cmd-btw">cmd-btw</a> · <a href="https://github.com/k03mad/pi-cmd-context">cmd-context</a><br>
  <a href="https://github.com/k03mad/pi-prompt-code-audit">prompt-code-audit</a> · <a href="https://github.com/k03mad/pi-prompt-codex-image">prompt-codex-image</a> · <a href="https://github.com/k03mad/pi-prompt-deps-rollout">prompt-deps-rollout</a><br>
  <a href="https://github.com/k03mad/pi-tool-background">tool-background</a> · <a href="https://github.com/k03mad/pi-tool-recall">tool-recall</a> · <a href="https://github.com/k03mad/pi-tool-reload">tool-reload</a> · <a href="https://github.com/k03mad/pi-tool-todo">tool-todo</a> · <a href="https://github.com/k03mad/pi-tool-web">tool-web</a><br>
  <a href="https://github.com/k03mad/pi-ui-bell">ui-bell</a> · <a href="https://github.com/k03mad/pi-ui-clean-copy">ui-clean-copy</a> · <a href="https://github.com/k03mad/pi-ui-edit">ui-edit</a> · <a href="https://github.com/k03mad/pi-ui-footer">ui-footer</a> · <a href="https://github.com/k03mad/pi-ui-rounded">ui-rounded</a> · <a href="https://github.com/k03mad/pi-ui-shell">ui-shell</a> · <a href="https://github.com/k03mad/pi-ui-sidebar">ui-sidebar</a> · <a href="https://github.com/k03mad/pi-ui-timer">ui-timer</a><br>
  <a href="https://github.com/k03mad/pi-session-name">session-name</a> · <a href="https://github.com/k03mad/pi-session-temp">session-temp</a><br>
  <a href="https://github.com/k03mad/pi-agents-md">agents-md</a> · <strong><code>config-backup</code></strong> · <a href="https://github.com/k03mad/pi-openai-fast">openai-fast</a>
</p>

# Pi Config Backup

Back up your [Pi](https://pi.dev) configuration to a ZIP file at session start or on demand with `/backup`.

![Pi confirms the ZIP backup and unzip lists the saved settings, prompt and skill](./screenshot.svg)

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
    "excludePaths": [],
    "keepCount": 30,
    "intervalHours": 6
  }
}
```

- `directory` accepts an absolute path or a path starting with `~/`. Pi creates it on the first backup. Without a destination, startup is silent and `/backup` shows a setup hint.
- `excludePaths` adds glob patterns to the built-in exclusions. For example, `["*.log", ".pi/agent/custom/*"]` skips log files anywhere and the contents of the `custom` directory. Patterns match archive paths with `/` separators, including hidden files.
- `keepCount` limits the number of archives in the destination. Set it to `0` to keep them all. Old backups are removed only after a new archive is saved.
- `intervalHours` sets the minimum time between automatic backups. Pi checks at session start, not on a background timer. Set it to `0` for manual backups only.

## Usage

Run `/backup` to create an archive immediately, even if the latest backup is recent. Pi reads the settings again on every backup attempt and shows the path when it succeeds.

Archives such as `pi-backup-20260101T120000.zip` preserve the `.pi/` directory layout. If you use a custom Pi agent directory, only that directory is backed up, under `.pi/agent/`. Symbolic links are stored as links, not followed.

The following exclusions always apply:

- `.pi/agent/auth.json`, `.pi/agent/models.json` and `.pi/agent/models-store.json`
- `bin`, `git`, `install`, `npm` and `sessions` under `.pi/agent/`
- `.pi/temp/` and the backup destination itself
- `*.pyc`, `.DS_Store`, `__pycache__` and `pi-backup-*.zip` anywhere
