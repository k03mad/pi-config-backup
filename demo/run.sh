#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
repo=$PWD

home=$(mktemp -d "${TMPDIR:-/tmp}/pi-demo.XXXXXXXX")
trap 'rm -rf -- "$home"' EXIT
# Use the same physical path for HOME and the working directory on macOS.
home=$(cd "$home" && pwd -P)
export HOME="$home"
export PI_CODING_AGENT_DIR="$home/.pi/agent"
unset PI_SESSION_TEMP PI_SESSION_DIR
agent=$PI_CODING_AGENT_DIR
mkdir -p "$agent/prompts" "$agent/skills/review" "$home/project"
printf '%s\n' '{"theme":"dark","quietStartup":true,"tuiMode":"fullscreen"}' > "$agent/settings.json"
printf '%s\n' '{"config-backup":{"directory":"~/Backups/pi","intervalHours":0,"excludePaths":["*.log"]}}' > "$agent/ext-config.json"
printf '%s\n' 'Summarize the changes.' > "$agent/prompts/summary.md"
printf '%s\n' 'Review the current diff.' > "$agent/skills/review/SKILL.md"
printf '%s\n' 'Excluded by *.log' > "$agent/debug.log"
cd "$home/project"
pi --offline --model openai/gpt-5 --no-session --no-extensions --no-mcp --no-approve \
  --no-skills --no-context-files --no-prompt-templates -e "$repo/index.ts" -e "$repo/demo/preview.ts"
