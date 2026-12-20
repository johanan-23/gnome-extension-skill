# Testing in a real GNOME Shell

Parent: [SKILL.md](../SKILL.md). The kit is in [`templates/`](../templates/),
and [`examples/hello-indicator/`](../examples/hello-indicator/) is a small
extension tested with it.

An extension runs inside `gnome-shell`, with an API too big and too
undocumented to mock. So test it where users run it. Start a real GNOME
Shell headless, install the upload zip into it, drive it with virtual
mouse and keyboard events, and read its log. The same machinery serves
two jobs:

- **The UI suite** (`npm run test:ui`): repeatable tests that gate every
  change.
- **Exploration by an agent** (`tools/headless-shell.sh`): an agent pokes
  at the running extension, takes screenshots, reads them, and finds the
  bugs nobody wrote a test for yet.

## How it fits together

```text
tests/ui/*.test.js (Node)            tools/headless-shell.sh (CLI)
        │  sh.run('…body…')                  │  run '…body…'
        └──────────────┬─────────────────────┘
                       ▼
     gdbus → org.gnome.Shell.Eval → __run(body, resultFile)
                       ▼
   headless GNOME Shell ── headless-helper@test.local ── T  (+ tests/ui/adapter.js)
                       │                                 │ virtual pointer + keyboard
                       ▼                                 ▼
            your extension, installed from dist/<uuid>.shell-extension.zip
```

- `tools/headless-shell.sh start` builds the zip with `tools/pack.sh`,
  unpacks it into a throwaway `XDG_DATA_HOME` and compiles its schemas,
  as extensions.gnome.org does. Then it starts `gnome-shell --headless
  --wayland --virtual-monitor 1280x800` in its own D-Bus session, with
  keyfile settings and its own XDG folders. Your desktop is not touched.
- A test-only helper extension turns on unsafe mode so `Eval` answers, and
  installs `T`. A test body is an async function run inside the Shell, with
  `T` in scope. It returns JSON to Node through a result file.
- The input is real. `T.click`, `T.drag`, `T.type` and `T.key` go through
  Clutter virtual devices, so a button that is covered, off screen, too
  small or not reactive fails the way it would for a person.
- The log works as a judge. After every test, any `JS ERROR`, `JS WARNING`,
  `*-CRITICAL` or line naming the uuid fails that test. That catches
  signals left connected and objects used after `destroy()`, even when no
  assertion looks for them.

## Put it in an extension

The extension lives in `extension/` (with `metadata.json` there). Then,
from the skill folder:

```sh
bash templates/install.sh /path/to/repo   # copies the kit, never overwrites
cd /path/to/repo && npm install
```

Edit two files. Nothing else in the kit is specific to one extension:

| File | What to put there |
| --- | --- |
| `tests/ui/config.js` | the folders the extension writes (emptied before each test), and the preferences row title for every GSettings key |
| `tests/ui/adapter.js` | runs inside the Shell: `indicatorRole` (the role passed to `Main.panel.addToStatusArea`), `extend(T)` for getters, `ready(T)` (when it has finished starting), `quiet(T)` (close its own popups) |

Match the matrix in `.github/workflows/ci.yml` to `shell-version`;
`tools/check-matrix.py` fails until they agree. Then `bash
tools/preflight.sh`.

The kit ships two generic test files that need no edits:

| File | Checks |
| --- | --- |
| `lifecycle.test.js` | enables without an error; after an enable/disable cycle the Shell is back to what it was (actors, top-bar buttons, keybindings, Quick Settings items, notification sources, windows); changing every setting while disabled runs no extension code; ten fast enable/disable cycles; locking the screen disables it (or keeps it, with `unlock-dialog`) and unlocking brings it back |
| `prefs.test.js` | `prefs.js` opens from the installed zip with no GTK or GJS errors; every GSettings key has a row, so a setting cannot ship without a control |

Write the rest per feature, one file per area (`indicator.test.js`,
`popup.test.js`, …).

## Exploring as an agent

Use this loop before writing tests for an extension you did not write,
after a change a user can see, and whenever asked to "find UI bugs".

```sh
tools/headless-shell.sh start          # pack, install, start, enable
tools/headless-shell.sh shot /tmp/s.png   # then Read the PNG
tools/headless-shell.sh tree           # what is showing: type, names, label, box
tools/headless-shell.sh run 'return T.panelRoles();'
tools/headless-shell.sh click 1110 15  # or: run 'await T.openMenu();'
tools/headless-shell.sh shot /tmp/s.png
tools/headless-shell.sh log | grep -E 'JS ERROR|JS WARNING|CRITICAL'
tools/headless-shell.sh state          # active? error?
tools/headless-shell.sh reload         # after editing extension/
tools/headless-shell.sh stop           # always, when done
```

1. **Look.** Take a screenshot and Read it. `tree` lists every showing actor
   with its screen box, so you can click by position or find it by label.
2. **Act like a person.** Click, drag, type and use the keyboard. Prefer
   `T.clickLabel(root, 'Text')` and `T.clickActor(actor)` over calling
   methods. A method call proves the code works. A click proves the UI
   does.
3. **Look again, then read the log.** Every action is followed by a
   screenshot and a log check. A bug is often a `JS ERROR` with nothing
   visible.
4. **Push the edges.** Check each of these that applies:
   - Disable while a menu, popup or drag is open, then enable again.
   - Lock and unlock (`lock`, `unlock`) with the extension's UI open.
   - Change every setting while running, including to minimum, maximum
     and empty values.
   - Very long text, no text, text that isn't ASCII (paste it through the
     clipboard).
   - Many items, zero items, a damaged or missing data file.
   - Keyboard only: Tab, arrows, Escape, Enter in every popup.
   - The overview opening and closing over the extension's UI, and a
     workspace switch.
   - A small monitor (`MONITOR=1024x600 tools/headless-shell.sh start`):
     clipping, and popups running off screen.
   - Fast repeated clicks, and clicking while something is still animating.
5. **Turn each bug into a test** that fails, then fix it. A bug that is
   confirmed but not fixed yet gets `{todo: 'known bug: …'}`, so it shows
   in every report without failing the gate. Never use `todo` or `skip` to
   hide a failure.

The kit's own trial run did this. Its first run of
`examples/hello-indicator` failed "adds the step chosen in the
preferences". The extension listened to `changed::show-count` only, so
the menu kept saying "Add 1" after the step changed. The test was right
and the extension was wrong.

## Writing a test

```js
import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {useShell} from './harness.js';

const ctx = useShell();      // reset() before each test, log check after

describe('indicator', () => {
    it('counts clicks on Add', async () => {
        const {sh} = ctx;
        await sh.reset({settings: {step: 2}});
        const count = await sh.run(`
            const menu = await T.openMenu();
            await T.clickLabel(menu.actor, 'Add 2');
            return T.count;               // a getter from adapter.js
        `);
        assert.equal(count, 2);
        await sh.shot('indicator-after-add');
    });
});
```

Rules:

- **Wait for a condition, never a guessed time.** Use `T.waitFor(fn,
  {what})`. A fixed `T.wait(500)` passes on your machine and fails on a
  slow CI runner.
- **Use real input for anything a user does**, and assert what a user
  would see (a label shows, the actor is on screen) as well as the state
  behind it.
- **Take a screenshot of every visual state**, and Read the PNGs in
  `tests/ui/output/` after the run. Tests prove behaviour; screenshots are
  how layout, clipping, colour and spacing get reviewed. A failing test
  leaves `FAILED-<name>.png`.
- **Reach the extension through public handles**: the status-area role,
  labels, accessible names, a getter in `adapter.js`. Reading `_private`
  fields ties tests to the implementation.
- **Test behaviour that differs by GNOME version inside the test.**
  Check `await sh.shellVersion()` and call `t.todo(...)` only on the
  version that is broken.

### `T` inside the Shell

| Group | Members |
| --- | --- |
| State | `T.uuid`, `T.extension` (state, error, metadata), `T.active`, `T.ext` (the Extension instance), `T.settings`, `T.ready()`, `T.shellVersion`, `T.Main`, `T.Clutter`, `T.St`, `T.GLib`, `T.Gio`, `T.Meta`, `T.Shell` |
| Finding | `T.box(actor)` → x, y, w, h, cx, cy; `T.showing(actor)`; `T.find`, `T.findAll(root, pred)`; `T.byName(root, name)`; `T.byLabel(root, text)`; `T.clickable(actor)`; `T.tree(root)`; `T.panelRoles()`; `T.indicator(role)`; `T.menuLabels(menu)` |
| Input | `T.move(x, y)`; `T.click(x, y, button, count)`; `T.clickActor(actor)` (waits until it stops moving); `T.rightClickActor`; `T.clickLabel(root, text)`; `T.openMenu(button)`; `T.openQuickSettings()`; `T.drag(x1, y1, x2, y2, {steps, hold})`; `T.scroll(x, y, down)`; `T.key(name, mods)` such as `T.key('z', ['Control_L'])`; `T.type(text)` |
| Timing | `T.wait(ms)`, `T.waitFor(fn, {timeout, what})`, `T.settle(actor)` |
| Session | `T.lock()`, `T.unlock()`, `T.locked`, `T.quiet()` |
| Checks | `T.snapshot()` (what a disabled extension must not leave behind), `T.shot(path)` |

### `ctx.sh` in Node

`run(body)`, `reset({files, settings})`, `setting(key, value)`,
`enable()`, `disable()`, `shot(name)`, `shellVersion()`, `path(home,
relative)` (a file in the test session's `data`, `config` or `cache`),
`extensionDir`, `logProblems()`, and `openPrefs()`. `openPrefs()` returns
a `Prefs` with `state()`, `row(title)`, `reveal(title)`, `page(name)`,
`click(title, part)` (part: `control`, `plus`, `minus`, `entry`,
`picker`, `rect`, `button:<name>`), `typeInto(title, text)`,
`clickGroupButton(group, name)`, `problems()` and `close()`. Preferences
clicks are real input too. The host reports where each widget is, and
the Shell clicks there.

## Traps already found

Each of these cost real debugging time:

- Virtual input must use `Clutter.CURRENT_TIME`. Real timestamps put the
  pointer in the wrong place.
- The headless shell starts in the overview. Nothing of yours shows until
  it closes; `T.quiet()` and `reset()` wait for that.
- Extensions enabled before startup can stay INITIALIZED in headless mode,
  so the start script enables them over D-Bus.
- The helper must list `unlock-dialog` in its own `session-modes`, or
  locking the screen removes `T` and nothing can unlock.
- A freshly locked screen is a black curtain until the user moves.
  `T.lock()` wakes it. Locally, the password prompt behind it shows your
  real account (AccountsService on the real system bus), so take
  screenshots before any keypress.
- `gdbus call` parses its arguments as GVariant text. Pass code as a JSON
  string literal, or quotes break it.
- Under `gjs`, `print()` is block-buffered on a pipe: write to a
  `GioUnix.OutputStream` and flush. Code that runs inside `app.run()`
  reached from a module's top-level `await` cannot itself `await`, because
  promise jobs do not run in that nested loop.
- dconf writes are lost in some sandboxes, so the test shell uses
  `GSETTINGS_BACKEND=keyfile`.
- GNOME Shell will not start without a system D-Bus. Containers have none,
  so the start script runs a private, empty one when
  `/run/dbus/system_bus_socket` is missing. A container without systemd
  can also lack logind; one GNOME 50 container needed a small fake
  `org.freedesktop.login1` before the Shell would start.
- D-Bus-activated services (the preferences window, portals) must get the
  test session's environment through `dbus-update-activation-environment`,
  or they read the real desktop's settings.
- Wayland socket paths must fit in 108 bytes. Keep the test folder short
  (`/tmp/gx.XXXX`).
- Without a GPU, Shell turns animations off, which skips every slide and
  fade a test checks. Start it with `--force-animations`.
- Screenshots are PNG-encoded by glycin, which sandboxes its loaders with
  bubblewrap. In a default container that fails and the PNG is empty, so
  CI runs the container `--privileged`, and `sh.shot()` fails on an empty
  file.
- The preferences base class imports `gi://Shew` from GNOME Shell's
  private typelib folder (`/usr/lib64/gnome-shell/girepository-1.0` on
  Fedora). `tests/ui/shell.js` finds it.
- Node 24 or later is needed for `--test-global-setup`. Fedora's packaged
  Node can be older, so CI uses `actions/setup-node`.
- Never stop processes with `pkill -f <pattern>` when the pattern is also
  in your own command line: it kills the shell running the command. Use
  saved process ids (`headless-shell.sh stop` does).
- Talk to network services through a local mock server started by the
  test, never the real service: CI has no keys, and a test must not
  depend on someone else's uptime.

## Limits

State these when reporting results. Passing tests do not cover them:

- One virtual monitor at scale 1. HiDPI, fractional scaling, multiple
  monitors and monitors changing while running are not covered.
- The virtual keyboard has a US keymap. Input methods and other layouts
  are not covered. Type ASCII, and paste other text through
  `St.Clipboard`.
- Software rendering. Timing and drawing differ from real GPUs, in both
  directions.
- Locally the system bus is the real one, so NetworkManager, UPower and
  AccountsService state from your machine shows in the top bar and the
  lock screen. CI containers have none of it.
- Only the GNOME Shell installed locally is tested. CI covers each version
  in the matrix; for another one locally, run the CI container with
  `podman run --privileged`.
- Screenshots are reviewed by eye. Nothing compares them with a saved
  image.
- The suite cannot judge taste. Spacing, wording and whether a feature is
  worth having are still a person's call.
