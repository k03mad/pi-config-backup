# Demo

Run `./demo/run.sh` from the repository root with [Pi](https://pi.dev) on your PATH and dependencies installed. Press `Enter` to run the prefilled `/backup` command. It creates a real ZIP file from a temporary Pi profile with sample settings, a prompt and a skill.

If `unzip` is available, run `!unzip -Z1 ~/Backups/pi/*.zip` in Pi to see the archive contents. The sample `debug.log` is excluded by the `*.log` pattern.

Press `Ctrl+D` in the empty editor to exit. The temporary home directory and its backups are removed automatically.

## Screenshot

Run `./demo/screenshot.sh` with ImageMagick 7 to rebuild `screenshot.png` from `demo/original.png`. The source capture uses `~` in place of the temporary home path. The script trims unused space and highlights the backup notification. The blue outline and dimming are not part of Pi. If you replace the capture, remove private data and metadata first and adjust `region` and `-chop`.
