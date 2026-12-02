// Raiz de composição do processo principal: cria a janela e conecta
// os adaptadores do Electron aos casos de uso de cada feature.
import { app, Menu, dialog, ipcMain, shell } from 'electron';
import { fileURLToPath } from 'node:url';

import { ExportPrintDocument, OpenExportedDocument, ExportedDocuments } from '../../features/print-export/index.js';
import { PdfLibDocumentRenderer } from '../../features/print-export/adapters/driven/PdfLibDocumentRenderer.js';
import { ElectronSaveDialog } from '../../features/print-export/adapters/driven/ElectronSaveDialog.js';
import { NodeFileDocumentWriter } from '../../features/print-export/adapters/driven/NodeFileDocumentWriter.js';
import { ElectronShellDocumentViewer } from '../../features/print-export/adapters/driven/ElectronShellDocumentViewer.js';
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
  });
}

Menu.setApplicationMenu(null);

app.whenReady().then(() => {
  compose();
  mainWindow = createMainWindow(APP_ROOT);
  mainWindow.on('closed', () => { mainWindow = null; });
});

app.on('window-all-closed', () => app.quit());
