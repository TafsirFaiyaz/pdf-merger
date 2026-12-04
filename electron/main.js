import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isDev = !app.isPackaged;
const devServerUrl = process.env.ELECTRON_START_URL || 'http://localhost:5173';

let mainWindow = null;
let serverStarted = false;

function resolveAppPath(...segments) {
  const base = app.isPackaged ? app.getAppPath() : path.resolve(__dirname, '..');
  return path.join(base, ...segments);
}

async function startServer() {
  if (serverStarted) return;
  const dataDir = path.join(app.getPath('userData'), 'data');
  process.env.PDF_MERGER_DATA_DIR = dataDir;
  process.env.PDF_MERGER_DESKTOP = '1';
  process.env.PORT = process.env.PORT || '3210';

  const serverEntry = resolveAppPath('server', 'index.js');
  const serverUrl = pathToFileURL(serverEntry).href;
  await import(serverUrl);
  serverStarted = true;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 920,
    minWidth: 980,
    minHeight: 700,
    backgroundColor: '#09090f',
    title: 'PDF Merger',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow?.show());

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  if (isDev) {
    mainWindow.loadURL(devServerUrl);
  } else {
    const port = process.env.PORT || '3210';
    mainWindow.loadURL(`http://127.0.0.1:${port}`);
  }
}

ipcMain.handle('app:version', () => app.getVersion());
ipcMain.handle('app:openDataDir', async () => {
  const dir = path.join(app.getPath('userData'), 'data');
  await fs.mkdir(dir, { recursive: true });
  await shell.openPath(dir);
  return dir;
});
ipcMain.handle('app:pickSavePath', async (_event, suggestedName) => {
  if (!mainWindow) return null;
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: suggestedName || 'merged.pdf',
    filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
  });
  return result.canceled ? null : result.filePath;
});

async function bootstrap() {
  await app.whenReady();
  try {
    await startServer();
  } catch (error) {
    dialog.showErrorBox('PDF Merger failed to start', String(error?.stack || error));
    app.quit();
    return;
  }
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

bootstrap();
