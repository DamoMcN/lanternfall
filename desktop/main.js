// Lanternfall desktop shell: one window that plays the same single-file build as the browser version.
const { app, BrowserWindow, Menu } = require('electron');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1600, height: 900, minWidth: 1024, minHeight: 640,
    backgroundColor: '#05050c', title: 'Lanternfall', autoHideMenuBar: true, fullscreen: true,
    webPreferences: { contextIsolation: true, sandbox: true, autoplayPolicy: 'no-user-gesture-required', backgroundThrottling: false },
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, 'game', 'index.html'));
  // F11 toggles fullscreen (it starts fullscreen, like a game), F12 opens dev tools for bug reports
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    if (input.key === 'F12') { win.webContents.toggleDevTools(); e.preventDefault(); }
  });
}
app.commandLine.appendSwitch('ignore-gpu-blocklist'); // use the graphics card even on older drivers
app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
