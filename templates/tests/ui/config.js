// Node-side settings of the UI kit for this extension. tests/ui/shell.js
// reads this file; nothing else in the kit needs editing.

export default {
    // Folders the extension writes, relative to the test session's XDG
    // homes. sh.reset() deletes them so every test starts from nothing.
    // Example: {data: ['my-extension'], config: [], cache: ['my-extension']}
    dataDirs: {data: [], config: [], cache: []},

    // The preferences row title for each GSettings key. The "has a control
    // for every setting" test fails for any key missing here, so a new
    // setting cannot ship without a way to change it. Use null for a key
    // with no row on purpose (internal state), with a comment saying why.
    prefsRows: {
        // 'show-indicator': 'Show top-bar icon',
    },

    // Extra Shell log lines that are not the extension's fault on this
    // machine (regular expressions). Keep this short.
    ignoredLog: [],
};
