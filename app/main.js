// Recap Studio — janela do app desktop. Inicia o motor (Python) escondido e abre a interface.
const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const net = require('net');
const http = require('http');
const { spawn, execFile } = require('child_process');
const https = require('https');
const crypto = require('crypto');

// versão dos componentes pesados (Electron, Python, ffmpeg). Se uma atualização pedir uma versão maior, precisa do instalador completo.
const SHELL_VERSION = '2.0.0';
const UPDATE_URL = process.env.RECAP_UPDATE_URL || 'https://raw.githubusercontent.com/wesleyX0/recap-studio/main/updates/manifest.json';
const THEME_FILE = () => path.join(app.getPath('userData'), 'theme.json');

app.setAppUserModelId('studio.recap.app');
if (!app.requestSingleInstanceLock()) { app.quit(); }

const packaged = app.isPackaged;
const RES = packaged ? process.resourcesPath : path.join(__dirname, '..', 'dist-res');
const BACKEND = packaged ? path.join(RES, 'backend') : path.join(__dirname, '..');
const PYTHON = process.env.RECAP_PYTHON || path.join(RES, 'python', process.platform === 'win32' ? 'python.exe' : 'bin/python3');
const FFMPEG = process.env.RECAP_FFMPEG || path.join(RES, 'ffmpeg', process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');
const DATA = process.env.RECAP_DATA || path.join(app.getPath('documents'), 'Recap Studio');
const LOG = path.join(app.getPath('userData'), 'backend.log');

let win = null;
let backend = null;
let port = 0;
let quitting = false;

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.unref();
    s.on('error', reject);
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
  });
}

function ping() {
  return new Promise(resolve => {
    const req = http.get({ host: '127.0.0.1', port, path: '/api/health', timeout: 1500 }, res => { res.resume(); resolve(res.statusCode === 200); });
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
  });
}

function tailLog() {
  try { return fs.readFileSync(LOG, 'utf8').split('\n').slice(-25).join('\n'); } catch { return ''; }
}

function splash(msg, err) {
  if (!win) return;
  const js = `document.getElementById('m').textContent=${JSON.stringify(msg || '')};` +
    (err ? `document.getElementById('e').textContent=${JSON.stringify(err)};document.querySelector('.bar').style.display='none';` : '');
  win.webContents.executeJavaScript(js).catch(() => {});
}

async function startBackend() {
  port = await freePort();
  fs.mkdirSync(path.dirname(LOG), { recursive: true });
  fs.mkdirSync(DATA, { recursive: true });
  const out = fs.openSync(LOG, 'w');
  const env = {
    ...process.env,
    PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8', PYTHONDONTWRITEBYTECODE: '1',
    RECAP_DATA: DATA,
    RECAP_CONFIG: path.join(app.getPath('userData'), 'config.json'),
    RECAP_FFMPEG: FFMPEG,
  };
  backend = spawn(PYTHON, ['-u', path.join(BACKEND, 'app.py'), '--port', String(port)], {
    cwd: BACKEND, env, windowsHide: true, stdio: ['ignore', out, out],
  });
  backend.on('exit', code => {
    backend = null;
    if (!quitting) {
      splash('O motor do app parou.', `Código ${code}. Detalhes:\n\n${tailLog()}`);
      dialog.showErrorBox('Recap Studio', `O motor do app parou (código ${code}).\n\n${tailLog()}`);
    }
  });
  for (let i = 0; i < 240; i++) {
    if (!backend) return false;
    if (await ping()) return true;
    if (i === 20) splash('Carregando os componentes (só demora na primeira vez)...');
    await new Promise(r => setTimeout(r, 250));
  }
  return false;
}

function stopBackend() {
  if (!backend) return;
  const pid = backend.pid;
  if (process.platform === 'win32') execFile('taskkill', ['/pid', String(pid), '/T', '/F'], () => {});
  else backend.kill();
  backend = null;
}

function savedTheme() {
  try { return JSON.parse(fs.readFileSync(THEME_FILE(), 'utf8')); } catch { return { color: '#15181F', symbol: '#ECEEF3', bg: '#0D0F14', accent: '#F2542D' }; }
}

async function createWindow() {
  Menu.setApplicationMenu(null);
  const th = savedTheme();
  win = new BrowserWindow({
    width: 1480, height: 920, minWidth: 1180, minHeight: 720,
    show: false, backgroundColor: th.bg, title: 'Recap Studio',
    icon: path.join(__dirname, 'icon.png'),
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: th.color, symbolColor: th.symbol, height: 48 },
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, spellcheck: false },
  });
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith(`http://127.0.0.1:${port}`)) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); }
  });
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F12' && input.control && input.shift) win.webContents.toggleDevTools();
    if (input.type === 'keyDown' && input.key === 'F5') { e.preventDefault(); win.webContents.reload(); }
  });
  await win.loadFile(path.join(__dirname, 'splash.html'), { query: { bg: th.bg, fg: th.symbol, accent: th.accent || '#F2542D' } });
  const ok = await startBackend();
  if (ok) await win.loadURL(`http://127.0.0.1:${port}/`);
  else if (backend !== null || !tailLog()) splash('Não consegui iniciar o motor do app.', tailLog());
}

ipcMain.handle('pick', async (_e, kind) => {
  const opts = {
    images: { properties: ['openFile', 'multiSelections'], filters: [{ name: 'Imagens, ZIP, CBZ ou PDF', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'avif', 'zip', 'cbz', 'pdf'] }] },
    chapters: { properties: ['openFile', 'multiSelections'], filters: [{ name: 'Capítulos (ZIP, CBZ ou PDF)', extensions: ['zip', 'cbz', 'pdf'] }] },
    video: { properties: ['openFile', 'multiSelections'], filters: [{ name: 'Vídeos', extensions: ['mp4', 'mov', 'webm', 'mkv'] }] },
    folder: { properties: ['openDirectory'] },
    audio: { properties: ['openFile'], filters: [{ name: 'Áudio', extensions: ['mp3', 'wav', 'm4a', 'ogg', 'aac', 'flac'] }] },
  }[kind];
  const r = await dialog.showOpenDialog(win, opts);
  return r.canceled ? [] : r.filePaths;
});
ipcMain.handle('open-path', (_e, p) => shell.openPath(p));
ipcMain.handle('show-item', (_e, p) => shell.showItemInFolder(p));
ipcMain.handle('open-external', (_e, url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); });
ipcMain.handle('version', () => app.getVersion());
ipcMain.handle('set-theme', (_e, t) => {
  try {
    if (win) { win.setTitleBarOverlay({ color: t.color, symbolColor: t.symbol, height: 48 }); win.setBackgroundColor(t.bg); }
    fs.writeFileSync(THEME_FILE(), JSON.stringify(t));
  } catch { }
});

/* ---------- atualizações ---------- */
function fetchBuf(url, redirects = 5) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'RecapStudio', 'Cache-Control': 'no-cache' }, timeout: 30000 }, r => {
      if ([301, 302, 303, 307, 308].includes(r.statusCode) && redirects) { r.resume(); return resolve(fetchBuf(new URL(r.headers.location, url).toString(), redirects - 1)); }
      if (r.statusCode !== 200) { r.resume(); return reject(new Error('HTTP ' + r.statusCode)); }
      const ch = []; r.on('data', c => ch.push(c)); r.on('end', () => resolve(Buffer.concat(ch)));
    }).on('error', reject).on('timeout', function () { this.destroy(new Error('tempo esgotado')); });
  });
}
const cmpVer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
let manifest = null;
ipcMain.handle('update-check', async () => {
  try {
    manifest = JSON.parse((await fetchBuf(UPDATE_URL + '?t=' + Date.now())).toString('utf8'));
    return {
      current: app.getVersion(), latest: manifest.version, notes: manifest.notes || [],
      available: cmpVer(manifest.version, app.getVersion()) > 0,
      needsInstaller: !!(manifest.min_shell && cmpVer(manifest.min_shell, SHELL_VERSION) > 0),
      installer: manifest.installer || null,
    };
  } catch (e) { return { current: app.getVersion(), error: String(e.message || e) }; }
});
ipcMain.handle('update-apply', async () => {
  if (!manifest) throw new Error('Verifique as atualizações primeiro.');
  if (!packaged) throw new Error('Só funciona no app instalado.');
  const files = manifest.files || [];
  const staged = [];
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const rel = path.normalize(f.path);
    if (!/^(app|backend)[\\/]/.test(rel) || rel.includes('..')) throw new Error('Arquivo inválido na atualização: ' + f.path);
    const buf = await fetchBuf(new URL(f.url || f.path, UPDATE_URL).toString());
    const sha = crypto.createHash('sha256').update(buf).digest('hex');
    if (f.sha256 && sha !== f.sha256) throw new Error('Arquivo corrompido no download: ' + f.path);
    staged.push([path.join(RES, rel), buf]);
    if (win) win.webContents.send('update-progress', { done: i + 1, total: files.length });
  }
  for (const [dst, buf] of staged) { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.writeFileSync(dst + '.new', buf); fs.renameSync(dst + '.new', dst); }
  for (const rel of manifest.remove || []) {
    const p = path.join(RES, path.normalize(rel));
    if (/^(app|backend)[\\/]/.test(path.normalize(rel)) && !rel.includes('..')) fs.rmSync(p, { force: true, recursive: true });
  }
  quitting = true; stopBackend();
  setTimeout(() => { app.relaunch(); app.exit(0); }, 600);
  return true;
});

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(createWindow);
app.on('before-quit', () => { quitting = true; stopBackend(); });
app.on('window-all-closed', () => { quitting = true; stopBackend(); app.quit(); });
