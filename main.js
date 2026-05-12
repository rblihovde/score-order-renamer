const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const fs = require('fs').promises;
const path = require('path');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1000,
    height: 720,
    minWidth: 760,
    minHeight: 500,
    titleBarStyle: 'hiddenInset',
    backgroundColor: '#fafaf7',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile('index.html');
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

// Folder picker. Returns the folder path and an alphabetical list of PDFs in it.
ipcMain.handle('choose-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
    title: 'Choose a folder of PDFs'
  });
  if (result.canceled || result.filePaths.length === 0) return null;

  const folder = result.filePaths[0];
  const entries = await fs.readdir(folder);
  const pdfs = entries
    .filter(f => f.toLowerCase().endsWith('.pdf') && !f.startsWith('.'))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));

  return { folder, files: pdfs };
});

// Compute the new filename for each file given the current settings.
// Suffix-shares-prev-number logic: a file with a non-empty suffix takes
// the number of the most recent non-suffixed file above it.
function computeNewNames(orderedFiles, padding, start, separator) {
  const results = [];
  let baseNum = start - 1;
  let lastBaseNum = start;

  for (const file of orderedFiles) {
    const suffix = (file.suffix || '').trim();
    let numToUse;
    if (suffix === '') {
      baseNum++;
      lastBaseNum = baseNum;
      numToUse = baseNum;
    } else {
      numToUse = lastBaseNum;
    }
    const padded = String(numToUse).padStart(padding, '0');
    const newName = padded + suffix + separator + file.name;
    results.push({ from: file.name, to: newName });
  }
  return results;
}

// Preview only. No disk changes. Used to refresh the preview in renderer.
ipcMain.handle('preview-renames', (event, { orderedFiles, padding, start, separator }) => {
  return computeNewNames(orderedFiles, padding, start, separator);
});

// Actually rename files on disk. Two-phase rename to avoid collisions.
ipcMain.handle('rename-files', async (event, { folder, orderedFiles, padding, start, separator }) => {
  const plan = computeNewNames(orderedFiles, padding, start, separator);

  // Check for any collision with existing files outside the rename set.
  const existing = new Set(await fs.readdir(folder));
  const sourceSet = new Set(plan.map(p => p.from));
  for (const { to } of plan) {
    if (existing.has(to) && !sourceSet.has(to)) {
      throw new Error(`A file named "${to}" already exists in the folder. Move or rename it first.`);
    }
  }

  // Two-phase rename: first to temp names, then to final names.
  // This handles cases where the new name of file A matches the old name of file B.
  const tempSuffix = '.__renaming__' + Date.now();
  const phase1 = [];
  for (const { from, to } of plan) {
    const tempName = to + tempSuffix;
    await fs.rename(path.join(folder, from), path.join(folder, tempName));
    phase1.push({ tempName, finalName: to });
  }
  for (const { tempName, finalName } of phase1) {
    await fs.rename(path.join(folder, tempName), path.join(folder, finalName));
  }

  return plan;
});
