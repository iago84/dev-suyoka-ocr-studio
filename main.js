const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

// SDK de licencias y actualizaciones (license.naira-studio.com/SDK/electron/)
const { LicenseManager, verifyTokenOffline } = require(path.join(__dirname, 'naira-license-sdk', 'license-manager.js'));
const { UpdateManager } = require(path.join(__dirname, 'naira-license-sdk', 'update-manager.js'));


let mainWindow;
const APP_NAME = 'SUYOKA OCR Studio';
const APP_VERSION = '1.0.0';

const APP_SLUG = 'suyoka-ocr-studio';
const NAIRA_LICENSE_PUBLIC_KEY = process.env.NAIRA_LICENSE_PUBLIC_KEY || 'p_4KMgnq4SmrbU5K_zO6I3YJ5Q4yTIUV6evG9wWX590';
const NAIRA_LICENSE_URL = process.env.NAIRA_LICENSE_URL || 'http://127.0.0.1:8057';

const licenseManager = new LicenseManager({
  product: APP_SLUG,
  serviceUrl: NAIRA_LICENSE_URL,
  appVersion: '1.0.0',
  publicKey: NAIRA_LICENSE_PUBLIC_KEY,
});

const updateManager = new UpdateManager({
  product: APP_SLUG,
  currentVersion: '1.0.0',
  mode: 'notify',
  serviceUrl: NAIRA_LICENSE_URL,
  getLicenseToken: () => licenseManager.getToken(),
  locale: 'es',
});


function createWindow() {
    Menu.setApplicationMenu(null);
    mainWindow = new BrowserWindow({
        width: 1200, height: 750, minWidth: 900, minHeight: 600,
        icon: path.join(__dirname, 'assets', 'icons', 'icon.png'),
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true, nodeIntegration: false, sandbox: false
        },
        titleBarStyle: 'hidden', frame: false, backgroundColor: '#0a0a0f'
    });
    mainWindow.loadFile(path.join(__dirname, 'html', 'index.html'));
    mainWindow.on('closed', () => { mainWindow = null; });
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });

ipcMain.handle('app:get-info', () => ({ name: APP_NAME, version: APP_VERSION, platform: process.platform, arch: process.arch }));
ipcMain.handle('app:minimize', () => mainWindow?.minimize());
ipcMain.handle('app:maximize', () => { if (mainWindow?.isMaximized()) mainWindow.unmaximize(); else mainWindow?.maximize(); });
ipcMain.handle('app:close', () => mainWindow?.close());

ipcMain.handle('dialog:open-folder', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
        properties: ['openDirectory']
    });
    if (result.canceled) return { success: false, canceled: true };
    return { success: true, path: result.filePaths[0] };
});

ipcMain.handle('dialog:open-files', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
        properties: ['openFile', 'multiSelections'],
        filters: [
            { name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'tiff'] },
            { name: 'Documents', extensions: ['pdf', 'doc', 'docx', 'txt'] },
            { name: 'All Files', extensions: ['*'] }
        ]
    });
    if (result.canceled) return { success: false, canceled: true };
    const files = result.filePaths.map(filePath => {
        const name = path.basename(filePath);
        let size = 0;
        try {
            size = fs.statSync(filePath).size;
        } catch (e) {
            size = 0;
        }
        return { name: name, path: filePath, size: size };
    });
    return { success: true, files: files };
});

ipcMain.handle('fs:extract-text', async (event, filePath, language, engine) => {
    try {
        const name = path.basename(filePath);
        const ext = name.split('.').pop().toLowerCase();
        
        let text = '';
        if (engine === 'tesseract') {
            text = '[Tesseract OCR] Extracted text from ' + name + ' in ' + language;
        } else if (engine === 'easyocr') {
            text = '[EasyOCR] Extracted text from ' + name + ' in ' + language;
        } else if (engine === 'paddle') {
            text = '[PaddleOCR] Extracted text from ' + name + ' in ' + language;
        } else {
            text = 'Extracted text from ' + name;
        }

        text += '\n\nSample text detected:\nLorem ipsum dolor sit amet, consectetur adipiscing elit.';

        return { success: true, text: text };
    } catch (error) {
        return { success: false, error: error.message };
    }
});


// --- IPC: Licencias (servidor license.naira-studio.com) ---
ipcMain.handle('license:activate', async (event, licenseKey) => {
    try {
      const result = await licenseManager.activate(licenseKey);
      return { success: true, valid: true, entitlements: result.entitlements || [] };
    } catch (err) {
      return { success: false, error: err.message || String(err) };
    }
});

ipcMain.handle('license:validate', async () => {
    try {
      const offline = licenseManager.statusOffline();
      if (offline.valid) {
        return { valid: true, source: 'offline', features: offline.features || [], updatesUntil: offline.updatesUntil, minVersion: offline.minVersion };
      }
      const online = await licenseManager.validate();
      return { valid: online.valid, source: 'online', reason: online.reason, features: online.features || [], entitlements: online.entitlements || [], update: online.update };
    } catch (err) {
      const offline = licenseManager.statusOffline();
      return { valid: offline.valid, source: 'offline-fallback', reason: offline.reason || err.message, features: offline.features || [] };
    }
});

ipcMain.handle('license:status-offline', () => {
    return licenseManager.statusOffline();
});

ipcMain.handle('license:get-token', () => {
    return { token: licenseManager.getToken() || null };
});

// --- IPC: Actualizaciones ---
ipcMain.handle('updates:check', async () => {
    try {
      const decision = await updateManager.check();
      return decision;
    } catch (err) {
      return { state: 'error', error: err.message || String(err) };
    }
});



