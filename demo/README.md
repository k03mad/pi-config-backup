# Demo

With project dependencies installed, run:

```bash
./demo/run.sh
```

Press `Enter` to run `/backup` on a temporary Pi profile. To check that `debug.log` was excluded, run `!unzip -Z1 ~/Backups/pi/*.zip` in Pi.

Press `Ctrl+D` to exit and remove the temporary profile and archive.

## Screenshot

```bash
./demo/screenshot.sh
```

Requires ImageMagick 7. Rebuilds `screenshot.png` from `demo/original.png`.
