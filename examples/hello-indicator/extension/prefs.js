import Adw from 'gi://Adw';
import Gio from 'gi://Gio';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class HelloIndicatorPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const page = new Adw.PreferencesPage({name: 'general', title: 'General'});
        const group = new Adw.PreferencesGroup({title: 'Counter'});
        page.add(group);

        const show = new Adw.SwitchRow({title: 'Show the count'});
        settings.bind('show-count', show, 'active', Gio.SettingsBindFlags.DEFAULT);
        group.add(show);

        const step = Adw.SpinRow.new_with_range(1, 10, 1);
        step.title = 'Step';
        settings.bind('step', step, 'value', Gio.SettingsBindFlags.DEFAULT);
        group.add(step);

        window.add(page);
    }
}
