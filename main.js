import { app, BrowserWindow } from 'electron/main';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Recreate __dirname for ES Modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const createWindow = () => {
  const win = new BrowserWindow({
    width: 800,
    height: 600,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
        color: '#0E0F11',
        symbolColor: '#ffffff',
    },
  });

  // Load a local HTML file (or use win.loadURL('http://localhost:3000') for a dev server)
  win.loadURL('http://localhost:4747');
};

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
