// Raiz de composição do processo principal: cria a janela e conecta
// os adaptadores do Electron aos casos de uso de cada feature.
import { app, BrowserWindow, Menu, dialog, ipcMain, shell } from 'electron';
import { execFile, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  ExportPrintDocument, OpenExportedDocument, ExportedDocuments,
  ListPrinters, CheckPrinterPaper, PrintDocument, OpenPrinterPreferences,
} from '../../features/print-export/index.js';
import { PdfLibDocumentRenderer } from '../../features/print-export/adapters/driven/PdfLibDocumentRenderer.js';
import { ElectronSaveDialog } from '../../features/print-export/adapters/driven/ElectronSaveDialog.js';
import { NodeFileDocumentWriter } from '../../features/print-export/adapters/driven/NodeFileDocumentWriter.js';
import { ElectronShellDocumentViewer } from '../../features/print-export/adapters/driven/ElectronShellDocumentViewer.js';
import { ElectronPrinterCatalog } from '../../features/print-export/adapters/driven/ElectronPrinterCatalog.js';
import { ElectronWebContentsPrinter } from '../../features/print-export/adapters/driven/ElectronWebContentsPrinter.js';
import { WindowsPrinterQuery } from '../../features/print-export/adapters/driven/WindowsPrinterQuery.js';
import { WindowsPrinterPreferences } from '../../features/print-export/adapters/driven/WindowsPrinterPreferences.js';
import { registerPrintExportIpc } from '../../features/print-export/adapters/driving/ipc/registerPrintExportIpc.js';
import { ElectronImageFileDialog } from '../../features/source-image/adapters/driven/ElectronImageFileDialog.js';
import { registerSourceImageIpc } from '../../features/source-image/adapters/driving/ipc/registerSourceImageIpc.js';
import { createMainWindow } from './createMainWindow.js';

// raiz do projeto (ou do app.asar empacotado), independente de como o Electron foi iniciado
const APP_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

let mainWindow = null;
const getWindow = () => mainWindow;

function compose() {
  const exportedDocuments = new ExportedDocuments();
  const printerCatalog = new ElectronPrinterCatalog({
    getWebContents: () => mainWindow?.webContents,
    query: new WindowsPrinterQuery({ execFile }),
  });

  registerSourceImageIpc(ipcMain, {
    picker: new ElectronImageFileDialog({ dialog, getWindow }),
  });

  registerPrintExportIpc(ipcMain, {
    exportPrintDocument: new ExportPrintDocument({
      renderer: new PdfLibDocumentRenderer(),
      destinationPicker: new ElectronSaveDialog({ dialog, getWindow }),
      writer: new NodeFileDocumentWriter(),
      exportedDocuments,
    }),
    openExportedDocument: new OpenExportedDocument({
      viewer: new ElectronShellDocumentViewer({ shell }),
      exportedDocuments,
    }),
    listPrinters: new ListPrinters({ catalog: printerCatalog }),
    checkPrinterPaper: new CheckPrinterPaper({ catalog: printerCatalog }),
    printDocument: new PrintDocument({
      catalog: printerCatalog,
      printer: new ElectronWebContentsPrinter({ BrowserWindow }),
    }),
    openPrinterPreferences: new OpenPrinterPreferences({
      catalog: printerCatalog,
      preferences: new WindowsPrinterPreferences({ spawn }),
    }),
  });
}

Menu.setApplicationMenu(null);

app.whenReady().then(() => {
  compose();
  mainWindow = createMainWindow(APP_ROOT);
  mainWindow.on('closed', () => { mainWindow = null; });
});

app.on('window-all-closed', () => app.quit());
