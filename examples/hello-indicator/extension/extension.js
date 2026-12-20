import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import St from 'gi://St';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

const Indicator = GObject.registerClass(
class Indicator extends PanelMenu.Button {
    _init(settings) {
        super._init(0.5, 'Hello Indicator');
        this._settings = settings;
        this._count = 0;

        const box = new St.BoxLayout();
        box.add_child(new St.Icon({icon_name: 'face-smile-symbolic', style_class: 'system-status-icon'}));
        this._label = new St.Label({y_align: Clutter.ActorAlign.CENTER});
        box.add_child(this._label);
        this.add_child(box);

        this._addItem = new PopupMenu.PopupMenuItem('Add');
        this._addItem.connect('activate', () => {
            this._count += this._settings.get_int('step');
            this._sync();
        });
        this.menu.addMenuItem(this._addItem);
        const reset = new PopupMenu.PopupMenuItem('Reset');
        reset.connect('activate', () => {
            this._count = 0;
            this._sync();
        });
        this.menu.addMenuItem(reset);

        // Every key changes what the button shows, so listen to all of them.
        this._settingsId = this._settings.connect('changed', () => this._sync());
        this._sync();
    }

    get count() {
        return this._count;
    }

    _sync() {
        this._label.text = String(this._count);
        this._label.visible = this._settings.get_boolean('show-count');
        this._addItem.label.text = `Add ${this._settings.get_int('step')}`;
    }

    destroy() {
        this._settings.disconnect(this._settingsId);
        this._settings = null;
        super.destroy();
    }
});

export default class HelloIndicatorExtension extends Extension {
    enable() {
        this._settings = this.getSettings();
        this._indicator = new Indicator(this._settings);
        Main.panel.addToStatusArea(this.uuid, this._indicator);
    }

    disable() {
        this._indicator.destroy();
        this._indicator = null;
        this._settings = null;
    }
}
