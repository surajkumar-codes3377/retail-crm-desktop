/*
 * electron/main.js — Electron main process for Samsung Store CRM
 * --------------------------------------------------------------
 * On launch this:
 *   1. Starts the combined Express server (server/server.js) IN-PROCESS.
 *   2. Waits until it is listening, then opens a native window pointed at it.
 *   3. If MySQL is not reachable, loads a friendly in-app error page instead
 *      of crashing.
 *
 * No terminal, no external browser, no manual `npm start`.
 */
'use strict';

const path = require('path');
const { app, BrowserWindow, dialog } = require('electron');
// In dev, server/ sits next to electron/. In a packaged app, server/ is
// copied to resources/server via extraResources (not inside app.asar).
const serverDir = app.isPackaged
    ? path.join(process.resourcesPath, 'server')
    : path.join(__dirname, '..', 'server');
const { startServer } = require(path.join(serverDir, 'server.js'));

let mainWindow = null;
let serverInfo = null;

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1400,
        height: 900,
        resizable: true,
        title: 'Samsung Store CRM',
        show: false,
        webPreferences: {
            // The frontend is a plain static site talking to a local HTTP API;
            // it needs no Node integration in the renderer.
            contextIsolation: true,
            nodeIntegration: false,
            preload: path.join(__dirname, 'preload.js')
        }
    });

    // Keep the fixed title even if the page tries to set its own.
    mainWindow.on('page-title-updated', (e) => {
        e.preventDefault();
        mainWindow.setTitle('Samsung Store CRM');
    });

    if (serverInfo && serverInfo.dbOk) {
        mainWindow.loadURL(serverInfo.url);
    } else {
        // MySQL unreachable — show a friendly, in-app error page.
        const dbMessage = (serverInfo && serverInfo.dbError) || 'Unknown database error.';
        mainWindow.loadFile(path.join(__dirname, 'error.html'), {
            query: { reason: dbMessage, port: String(serverInfo ? serverInfo.port : 3000) }
        });
    }

    mainWindow.once('ready-to-show', () => {
        mainWindow.setTitle('Samsung Store CRM');
        mainWindow.show();
    });

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

app.whenReady().then(async () => {
    try {
        serverInfo = await startServer({
    frontendDir: app.isPackaged
        ? app.getAppPath()
        : path.join(__dirname, '..')
});
    } catch (err) {
        // The server itself failed to start (e.g. port in use). Surface it.
        dialog.showErrorBox(
            'Samsung Store CRM — Startup Error',
            'The application could not start its internal server.\n\n' + (err && err.message ? err.message : String(err))
        );
        app.quit();
        return;
    }

    createWindow();

    app.on('activate', () => {
        // macOS convention; harmless on Windows.
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('window-all-closed', () => {
    // Quit fully on Windows/Linux when the window is closed.
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
