// The one file of the test kit that knows about this extension. It runs
// inside the test GNOME Shell, next to tools/headless-helper/extension.js,
// which imports it. Everything is optional: an empty file works, and the
// generic tests (lifecycle, prefs) need nothing from it.
//
// Prefer public handles (the role you passed to Main.panel.addToStatusArea,
// accessible names, labels) over private fields. Tests that reach into
// `_private` state break on every refactor.

// The role the extension registers its top-bar button under, so that
// T.indicator() and T.openMenu() find it. null when it has none.
export const indicatorRole = null;

// Adds getters to T for the extension's own objects, for example:
//
//     Object.defineProperty(T, 'popup', {get: () => T.ext?._popup ?? null});
export function extend(_T) {
}

// Whether the extension has finished starting: its files loaded, its
// widgets built. T.quiet() and sh.enable() wait for this.
export function ready(_T) {
    return true;
}

// Closes anything of the extension's own that T.quiet() cannot know about
// (its popups, dialogs, edit modes), so each test starts clean.
export async function quiet(_T) {
}
