// The top-bar button, driven with real clicks.
import assert from 'node:assert/strict';
import {afterEach, describe, it} from 'node:test';

import {useShell} from './harness.js';

const ctx = useShell();
let prefs = null;

afterEach(async () => {
    await prefs?.close();
    prefs = null;
});

describe('indicator', () => {
    it('counts clicks on Add and clears on Reset', async () => {
        const {sh} = ctx;
        const r = await sh.run(`
            const menu = await T.openMenu();
            const labels = T.menuLabels(menu);
            await T.clickLabel(menu.actor, 'Add 1');
            await T.openMenu();
            await T.clickLabel(menu.actor, 'Add 1');
            const two = T.count;
            const shown = T.byLabel(T.indicator(), '2') !== null;
            await T.openMenu();
            await T.clickLabel(menu.actor, 'Reset');
            return {labels, two, shown, after: T.count};
        `);
        assert.deepEqual(r, {labels: ['Add 1', 'Reset'], two: 2, shown: true, after: 0});
        await sh.run('await T.openMenu();');
        await sh.shot('indicator-menu');
    });

    it('hides the count when show-count is off', async () => {
        const {sh} = ctx;
        await sh.setting('show-count', false);
        const visible = await sh.run(`return T.byLabel(T.indicator(), '0') !== null;`);
        assert.equal(visible, false);
    });

    it('adds the step chosen in the preferences, clicked with real input', async () => {
        const {sh} = ctx;
        prefs = await sh.openPrefs();
        let row = await prefs.row('Step');
        assert.equal(row.value, 1);
        await prefs.click('Step', 'plus');
        row = await prefs.click('Step', 'plus');
        assert.equal(row.value, 3);
        await sh.shot('prefs-step');
        await prefs.close();
        prefs = null;
        const r = await sh.run(`
            const menu = await T.openMenu();
            await T.clickLabel(menu.actor, 'Add 3');
            return T.count;
        `);
        assert.equal(r, 3);
    });
});
