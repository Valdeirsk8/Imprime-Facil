// Raiz de composição do processo principal: cria a janela e conecta
// os adaptadores do Electron aos casos de uso de cada feature.
import { app, BrowserWindow, Menu, dialog, ipcMain, shell } from 'electron';
import { execFile, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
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
import { KeepAppUpdated } from '../../features/app-updates/index.js';
import { ElectronAutoUpdater } from '../../features/app-updates/adapters/driven/ElectronAutoUpdater.js';
import { ElectronUpdateStatusPublisher } from '../../features/app-updates/adapters/driven/ElectronUpdateStatusPublisher.js';
import { FileUpdateLog } from '../../features/app-updates/adapters/driven/FileUpdateLog.js';
import { TimerScheduler } from '../../features/app-updates/adapters/driven/TimerScheduler.js';
import { registerAppUpdatesIpc } from '../../features/app-updates/adapters/driving/ipc/registerAppUpdatesIpc.js';
import { createActiveWork } from './activeWork.js';
import { createMainWindow } from './createMainWindow.js';

// raiz do projeto (ou do app.asar empacotado), independente de como o Electron foi iniciado
const APP_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

// versão do app (não app.getVersion(): iniciado por um script, como no E2E, ele devolve a do Electron)
const APP_VERSION = JSON.parse(readFileSync(join(APP_ROOT, 'package.json'), 'utf8')).version;

let mainWindow = null;
const getWindow = () => mainWindow;

function compose() {
  // gerar PDF, imprimir e diálogos do Windows: "Atualizar agora" espera terminarem
  const work = createActiveWork();
  const exportedDocuments = new ExportedDocuments();
  const printerCatalog = new ElectronPrinterCatalog({
    getWebContents: () => mainWindow?.webContents,
    query: new WindowsPrinterQuery({ execFile }),
  });

  registerSourceImageIpc(ipcMain, {
    // ler os arquivos escolhidos também conta: "Atualizar agora" não fecha no meio de um lote
    picker: work.track(new ElectronImageFileDialog({ dialog, getWindow }), ['pick', 'read']),
  });

  registerPrintExportIpc(ipcMain, {
    exportPrintDocument: work.track(new ExportPrintDocument({
      renderer: new PdfLibDocumentRenderer(),
      destinationPicker: new ElectronSaveDialog({ dialog, getWindow }),
      writer: new NodeFileDocumentWriter(),
      exportedDocuments,
    }), ['execute']),
    openExportedDocument: new OpenExportedDocument({
      viewer: new ElectronShellDocumentViewer({ shell }),
      exportedDocuments,
    }),
    listPrinters: new ListPrinters({ catalog: printerCatalog }),
    checkPrinterPaper: new CheckPrinterPaper({ catalog: printerCatalog }),
    printDocument: work.track(new PrintDocument({
      catalog: printerCatalog,
      printer: new ElectronWebContentsPrinter({ BrowserWindow }),
    }), ['execute']),
    openPrinterPreferences: work.track(new OpenPrinterPreferences({
      catalog: printerCatalog,
      preferences: new WindowsPrinterPreferences({ spawn }),
    }), ['execute']),
  });

  const updateLog = new FileUpdateLog({ file: join(app.getPath('userData'), 'logs', 'updates.log') });
  const keepAppUpdated = new KeepAppUpdated({
    updater: new ElectronAutoUpdater({ isPackaged: app.isPackaged, log: updateLog }),
    publisher: new ElectronUpdateStatusPublisher({ getWindow }),
    scheduler: new TimerScheduler(),
    log: updateLog,
    isSafeToRestart: work.isIdle,
  });
  registerAppUpdatesIpc(ipcMain, { keepAppUpdated, currentVersion: APP_VERSION });
  return { keepAppUpdated };
}

// Uma única instância: abrir o app de novo traz a janela que já está aberta.
// Duas instâncias disputariam as preferências e travariam o instalador da atualização.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  Menu.setApplicationMenu(null);

  app.whenReady().then(() => {
    const { keepAppUpdated } = compose();
    mainWindow = createMainWindow(APP_ROOT);
    mainWindow.on('closed', () => { mainWindow = null; });
    keepAppUpdated.start();
  });

  app.on('window-all-closed', () => app.quit());
}
