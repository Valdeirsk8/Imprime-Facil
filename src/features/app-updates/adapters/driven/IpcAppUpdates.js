// Adaptador (processo renderer): cliente IPC da atualização automática, que roda no processo principal.
export class IpcAppUpdates {
  /** @param {{status:Function, installNow:Function, onStatusChanged:Function}} bridge  window.api.appUpdates */
  constructor(bridge) {
    this.bridge = bridge;
  }

  /** @returns {Promise<{currentVersion:string, state:string, version?:string}|{status:'error', message:string}>} */
  status() {
    return this.bridge.status();
  }

  /** @returns {Promise<{status:'installing'|'not-ready'|'busy'|'error', message?:string}>} */
  installNow() {
    return this.bridge.installNow();
  }

  /** @returns {() => void} cancela a inscrição */
  onStatusChanged(listener) {
    return this.bridge.onStatusChanged(listener);
  }
}
