# Hello Indicator: the test kit, worked

A top-bar button with a counter, one switch and one number setting, and
a preferences page. It is small on purpose: it shows how the kit in
[`../../templates/`](../../templates/) is set up for a real extension.

Files written for this extension (everything else comes from the kit):

- `tests/ui/adapter.js`: the status-area role, a `T.count` getter, and
  "ready" meaning the button exists.
- `tests/ui/config.js`: the preferences row for each setting.
- `tests/ui/indicator.test.js`: clicks the menu and the preferences with
  real input.
- `tests/mutants.json`: four bugs the suite must catch.

Run it from a copy, so the kit's files do not land in this folder:

```sh
cp -r examples/hello-indicator /tmp/hello && cd /tmp/hello && git init -q
bash ~/path/to/gnome-extension-skill/templates/install.sh .
git add -A && npm install
bash tools/preflight.sh
python3 tools/mutation-check.py
```

Its first run failed "adds the step chosen in the preferences". The
extension only listened to `changed::show-count`, so the menu kept saying
"Add 1" after the step changed. `extension.js` now listens to every key.
