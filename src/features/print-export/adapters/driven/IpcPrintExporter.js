// Adaptador (processo renderer): cliente IPC dos casos de uso de exportação e de
// impressão direta, que rodam no processo principal.
export class IpcPrintExporter {
  /** @param {{export:Function, open:Function, reveal:Function, listPrinters:Function, checkPaper:Function, print:Function, openPrinterPreferences:Function}} bridge  window.api.printExport */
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

  /** @returns {Promise<{status:'ok', printers:{name:string, displayName:string, isDefault:boolean}[]}|{status:'error',message:string}>} */
  listPrinters() {
    return this.bridge.listPrinters();
  }

  /** @returns {Promise<{status:'ok', supported:boolean|null, paperName:string|null}|{status:'error',message:string}>} */
  checkPaper(request) {
    return this.bridge.checkPaper(request);
  }

  /** @returns {Promise<{status:'printed', printerName:string, sheets:number}|{status:'error',message:string}>} */
  print(request) {
    return this.bridge.print(request);
  }

  openPrinterPreferences(printerName) {
    return this.bridge.openPrinterPreferences(printerName);
  }
}
