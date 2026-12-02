// Adaptador (processo renderer): cliente IPC dos casos de uso de exportação,
// que rodam no processo principal.
export class IpcPrintExporter {
  /** @param {{export:Function, open:Function, reveal:Function}} bridge  window.api.printExport */
  constructor(bridge) {
    this.bridge = bridge;
  }

  /** @returns {Promise<{status:'saved',path:string}|{status:'cancelled'}|{status:'error',message:string}>} */
  export(request) {
    return this.bridge.export(request);
  }

  open(path) {
    return this.bridge.open(path);
  }

  reveal(path) {
    return this.bridge.reveal(path);
  }
}
