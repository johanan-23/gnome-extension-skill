// Hello Indicator's part of the test kit: where its button is.
// Main.panel.addToStatusArea(this.uuid, ...) registered it under the uuid.
export const indicatorRole = 'hello-indicator@johanan-23.github.io';

export function extend(T) {
    // The indicator's public count, for assertions.
    Object.defineProperty(T, 'count', {get: () => T.indicator()?.count ?? null});
}

export function ready(T) {
    return T.indicator() !== null;
}
