# Preflight: the gate before merge, release and upload

Parent: [SKILL.md](../SKILL.md). Scripts: [`templates/tools/`](../templates/tools/).
How the UI step works: [testing.md](testing.md).

```sh
bash tools/preflight.sh            # every check
bash tools/preflight.sh --no-ui    # on a machine without GNOME Shell; CI still runs it
```

One command, the same locally and in CI. Every step runs even after one
fails, then a summary lists each result, and the exit status is non-zero
if anything failed. Do not call a change finished, open a pull request or
upload while it fails.

| Step | What it checks | Catches |
| --- | --- | --- |
| ESLint | every `.js`, with GJS globals for code that runs in the Shell and `max-len` 200 | syntax errors, unused code, lines review rejects |
| Unit tests | `tests/*.test.js` in plain Node | logic in pure modules (no `gi://` imports), fast |
| ShellCheck | every tracked `*.sh` | quoting and portability bugs in the scripts themselves |
| GSettings schema | `glib-compile-schemas --strict --dry-run extension/schemas` | schemas the site cannot compile on install |
| Build upload zip | `tools/pack.sh` → `dist/<uuid>.shell-extension.zip` | bundled binaries; leaves out compiled schemas, `.po`, dotfiles |
| extensions.gnome.org rules | `tools/check-ego.py` on that zip, then shexli | zip layout, metadata, `?version=` imports, GTK in the Shell or Shell libraries in prefs, spawning processes, deprecated modules, `getPreferencesWidget`, the personal-use AI notice, every shexli finding |
| CI matrix | `tools/check-matrix.py` | a `shell-version` CI never tests, or a CI version you do not claim |
| UI tests | `npm run test:ui`, on the **zip**, in a headless GNOME Shell | behaviour, cleanup on disable, the lock screen, preferences, log errors |

The UI step installs the zip, not the working tree. A file that
`pack.sh` leaves out (a module, a stylesheet, an icon) breaks the tests
the same way it would break the upload.

`check-ego.py` ignores shexli's `EGO-M-004` only while every listed major
is at or below `NEWEST_STABLE` (51 on 2026-12-20; see
[shexli.md](shexli.md)). Bump that constant from <https://release.gnome.org/>
when a series ships. A clipboard finding (`EGO-A-005`) passes only while
the description says "clipboard". Any other shexli finding fails the step.

Local needs: Node 24+, `npm ci`, ShellCheck, `pip install shexli==0.2.1`
(Python 3.12+), `glib-compile-schemas`, `zip`/`unzip`, and GNOME Shell for
the UI step. Without ShellCheck installed, `podman run --rm -v
"$PWD:/mnt:ro,Z" docker.io/koalaman/shellcheck:stable --severity=warning
/mnt/tools/*.sh` runs the same check.

## CI

`.github/workflows/ci.yml` runs `tools/preflight.sh` once per GNOME
version in `shell-version`, each in the Fedora release that ships it
(GNOME 50: Fedora 44, GNOME 51: Fedora 45). It runs `--privileged`
(screenshots need bubblewrap) and uploads `tests/ui/output/` and the zip
as artifacts. A release workflow should `uses:` this workflow
(`workflow_call`) before it publishes, so nothing ships that the gate did
not pass. When `shell-version` changes, change the matrix in the same
commit. `check-matrix.py` fails until both agree.

## Review the screenshots

Passing tests prove behaviour, not looks. After the UI step, Read the
PNGs in `tests/ui/output/` (or download the CI artifact). Look at
clipping, overflow, alignment, contrast, light and dark styles, and
anything drawn over the top bar. Say in the pull request what you looked
at.

## Does the suite catch bugs? `tools/mutation-check.py`

`tests/mutants.json` lists known bugs, each one an exact text
replacement. The script plants them one at a time in a scratch copy and
runs the test files named for each.

```json
[{"name": "indicator not removed on disable",
  "file": "extension/extension.js",
  "old": "        this._indicator.destroy();\n", "new": "",
  "tests": ["lifecycle"]}]
```

| Result | Meaning |
| --- | --- |
| CAUGHT | a test failed, as it should |
| MISSED | no test noticed: a blind spot, so add or tighten a test |
| STALE | the code moved and the text no longer matches; update the entry |

It starts a Shell per bug, so it is slow and is not part of preflight.
Run it after changing tests, and add an entry whenever you add behaviour
worth guarding. Good entries delete a `disconnect` or `destroy` in
`disable()`, ignore a setting, skip a save, or drop a bounds check. The
kit's example run, 2026-12-20, GNOME 51.1: 4 of 4 caught on
`examples/hello-indicator`.

## Known bugs

A test for a confirmed bug that is not fixed yet is marked `{todo: 'known
bug: …'}`. It still runs and shows in every report, but does not fail the
gate. When you fix the bug, remove the `todo`. A bug on one GNOME version
only calls `t.todo(...)` inside the test after checking
`await ctx.sh.shellVersion()`, so the other versions keep guarding it.
