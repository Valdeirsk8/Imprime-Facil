// Adaptador (processo renderer): implementa ImageFilePicker pedindo ao processo
// principal que abra o diálogo nativo (via ponte exposta no preload).

/** @implements {import('../../application/ports.js').ImageFilePicker} */
export class IpcImageFilePicker {
  /** @param {{pick: () => Promise<any>, read: (token:string) => Promise<Uint8Array>}} bridge  window.api.sourceImage */
  constructor(bridge) {
    this.bridge = bridge;
  }

  pick() {
    return this.bridge.pick();
  }

  read(token) {
    return this.bridge.read(token);
  }
}
