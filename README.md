# GNOME Shell extension skill

An agent skill for building GNOME Shell extensions that pass review on
[extensions.gnome.org](https://extensions.gnome.org/), and for proving
they work, in a real GNOME Shell, before anyone installs them.

It gives a coding agent (Claude Code, or any agent that reads
`SKILL.md`) what usually takes a few rejected uploads to learn: which
process your code runs in, which imports review rejects, how `disable()`
must clean up, what goes in the zip, and how to read shexli. It also
includes a test kit that starts a throwaway headless GNOME Shell,
installs your upload zip, and clicks through it with real mouse and
keyboard input.

Targets GNOME 45 and later (ES modules). Checked against GNOME 51.

## Install

With the [skills CLI](https://skills.sh/):

```sh
npx skills add johanan-23/gnome-extension-skill
```

Or by hand, for Claude Code:

```sh
git clone https://github.com/johanan-23/gnome-extension-skill ~/.claude/skills/gnome-extension-skill
```

The agent loads it when the work calls for it: scaffolding an
extension, writing `extension.js` or `prefs.js`, adding settings,
packaging, running shexli, setting up tests or CI, or "find the UI bugs
in this extension".

## What's inside

| Path | What it is |
| --- | --- |
| [`SKILL.md`](SKILL.md) | The path from an empty folder to an upload, step by step |
| [`reference/packaging.md`](reference/packaging.md) | `metadata.json` field by field, and the zip layout the site accepts |
| [`reference/review.md`](reference/review.md) | What review rejects, with the patterns that failed |
| [`reference/shexli.md`](reference/shexli.md) | Reading the site's static analyzer, and its stale GNOME 51 check |
| [`reference/testing.md`](reference/testing.md) | Testing in a headless Shell: the method, the exploration loop, the `T` API, traps, limits |
| [`reference/preflight.md`](reference/preflight.md) | The one-command gate, CI, screenshots, mutation checks |
| [`templates/`](templates/) | The test kit, copied into your extension with `install.sh` |
| [`examples/hello-indicator/`](examples/hello-indicator/) | A small extension set up with the kit |

## The test kit

Mocks can't stand in for GNOME Shell, so the kit tests your extension
in the real thing.

```sh
bash templates/install.sh /path/to/your-extension   # extension in your-extension/extension/
cd /path/to/your-extension && npm install
bash tools/preflight.sh
```

`tools/preflight.sh` is the gate for every merge, release and upload. It
runs these steps, in order, and reports all of them even after one fails:

```text
PASS  ESLint
PASS  Unit tests
PASS  ShellCheck
PASS  GSettings schema
PASS  Build upload zip
PASS  extensions.gnome.org rules           check-ego.py + shexli, on the zip
PASS  CI tests every claimed GNOME version
PASS  UI tests (headless GNOME Shell)      the zip, real input, the Shell log as judge
```

The UI suite already checks the things review cares about, before you
write a single test of your own:

- it enables without an error, and disabling removes everything that
  enabling added (actors, top-bar buttons, keybindings, Quick Settings
  items, notifications);
- once disabled, changing its settings runs none of its code (no
  forgotten signal handlers);
- it survives ten fast enable/disable cycles;
- locking the screen disables it, or keeps it running if it asks for
  `unlock-dialog`, and unlocking brings it back;
- its preferences open with no errors, and every setting has a control.

Any `JS ERROR` or warning in the Shell log fails the test that caused
it. Each test can take screenshots for review, and a failing test always
leaves one.

### For agents: explore, then test

The same machinery lets an agent use your extension like a person and
look for bugs:

```sh
tools/headless-shell.sh start            # pack, install the zip, start
tools/headless-shell.sh tree             # what's showing, and where
tools/headless-shell.sh click 1110 15
tools/headless-shell.sh shot /tmp/s.png  # the agent reads the screenshot
tools/headless-shell.sh log              # any JS ERROR?
tools/headless-shell.sh stop
```

Look, act, look again, read the log, push the edges: disable while a
menu is open, lock the screen, very long text, a small monitor. Every
confirmed bug becomes a failing test, and then a fix.

### Does it catch bugs?

`tools/mutation-check.py` plants known bugs in a scratch copy and runs
the tests that should notice each one. On the example extension it
caught 4 of 4. The suite's very first run on that example also found a
real bug: the menu ignored one of the two settings.

## Requirements

For the test kit: Linux with GNOME Shell (for the UI tests), Node 24 or
later, Python 3.12 or later with `pip install shexli==0.2.1`, ShellCheck,
`glib-compile-schemas`, and `zip`/`unzip`. CI runs everything in Fedora
containers, once per GNOME version your `metadata.json` claims.

## Limits

The kit has one virtual 1280×800 monitor at scale 1, a US keyboard
layout, and software rendering. HiDPI, multiple monitors, input methods
and real GPU timing are not covered. Locally it tests the GNOME version
you have installed; CI covers the rest. And a passing suite doesn't make
an extension good: spacing, wording and whether a feature is worth
having are still a person's call.

## License

[MIT](LICENSE). The skill is MIT; extensions you build with it need a
GPL-compatible license for extensions.gnome.org (see
[`reference/review.md`](reference/review.md)).
