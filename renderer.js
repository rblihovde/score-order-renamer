// Application state
let folder = null;
let files = []; // [{ name: string, suffix: string }]
const hasNativeApi = !!(window.api && typeof window.api.chooseFolder === 'function');

function computePlanLocal({ orderedFiles, padding, start, separator }) {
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
    results.push({ from: file.name, to: padded + suffix + separator + file.name });
  }

  return results;
}

async function chooseFolderBridge() {
  if (hasNativeApi) return window.api.chooseFolder();
  return {
    folder: 'Demo Folder',
    files: [
      'Overture.pdf',
      'Ballad.pdf',
      'Dance Break.pdf',
      'Exit Music.pdf'
    ]
  };
}

async function previewBridge(payload) {
  if (hasNativeApi) return window.api.previewRenames(payload);
  return computePlanLocal(payload);
}

async function renameBridge(payload) {
  if (hasNativeApi) return window.api.renameFiles(payload);
  return computePlanLocal(payload);
}

const els = {
  chooseFolderBtn: document.getElementById('choose-folder-btn'),
  folderLabel: document.getElementById('folder-label'),
  emptyState: document.getElementById('empty-state'),
  workspace: document.getElementById('workspace'),
  fileList: document.getElementById('file-list'),
  padding: document.getElementById('padding'),
  start: document.getElementById('start'),
  separator: document.getElementById('separator'),
  preview: document.getElementById('preview'),
  renameBtn: document.getElementById('rename-btn'),
  status: document.getElementById('status')
};

function getCurrentNumberSettings() {
  return {
    padding: parseInt(els.padding.value),
    start: parseInt(els.start.value) || 0
  };
}

function getLiveNumberLabels(orderedFiles, settings) {
  const labels = [];
  let baseNum = settings.start - 1;
  let lastBaseNum = settings.start;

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
    labels.push(String(numToUse).padStart(settings.padding, '0') + suffix);
  }

  return labels;
}

function moveRow(fromIdx, toIdx) {
  if (toIdx < 0 || toIdx >= files.length || fromIdx === toIdx) return;
  const [moved] = files.splice(fromIdx, 1);
  files.splice(toIdx, 0, moved);
  render();
}

function getFriendlyFileAccessMessage(err, actionLabel) {
  const raw = (err && err.message ? err.message : String(err || '')).toLowerCase();
  const looksLikeAccessProblem =
    raw.includes('operation not permitted') ||
    raw.includes('permission denied') ||
    raw.includes('eacces') ||
    raw.includes('eperm');

  if (looksLikeAccessProblem) {
    return (
      'Cannot ' +
      actionLabel +
      ' because macOS denied folder access. Choose the folder again, then allow access when prompted.'
    );
  }

  return 'Error: ' + (err && err.message ? err.message : 'Unexpected error');
}

els.chooseFolderBtn.addEventListener('click', async () => {
  try {
    const result = await chooseFolderBridge();
    if (!result) return;
    folder = result.folder;
    files = result.files.map(name => ({ name, suffix: '' }));
    const mode = hasNativeApi ? '' : ' | demo mode';
    els.folderLabel.textContent = folder + '  (' + files.length + ' PDF' + (files.length === 1 ? '' : 's') + ')' + mode;
    els.emptyState.style.display = 'none';
    els.workspace.style.display = 'grid';

    if (files.length === 0) {
      els.status.textContent = 'No PDFs found in this folder. Choose another folder that contains PDF files.';
      els.status.className = 'status';
    } else if (hasNativeApi) {
      els.status.textContent = '';
      els.status.className = 'status';
    } else {
      els.status.textContent = 'Demo mode: previews and rename results are simulated in-browser.';
      els.status.className = 'status';
    }

    render();
  } catch (err) {
    els.status.textContent = getFriendlyFileAccessMessage(err, 'open this folder');
    els.status.className = 'status error';
  }
});

function render() {
  els.fileList.innerHTML = '';
  const numberLabels = getLiveNumberLabels(files, getCurrentNumberSettings());
  files.forEach((file, idx) => {
    const li = document.createElement('li');
    li.className = 'file-row';
    li.dataset.index = idx;

    const handle = document.createElement('span');
    handle.className = 'drag-handle';
    handle.draggable = true;
    handle.textContent = '⋮⋮';
    handle.title = 'Drag to reorder';

    const pos = document.createElement('span');
    pos.className = 'position';
    pos.textContent = numberLabels[idx];

    const suffixWrap = document.createElement('div');
    suffixWrap.className = 'suffix-wrap';

    const suffixLabel = document.createElement('label');
    suffixLabel.className = 'suffix-label';
    suffixLabel.textContent = 'Suffix';

    const suffix = document.createElement('input');
    suffix.className = 'suffix-input';
    suffix.type = 'text';
    suffix.maxLength = 3;
    suffix.value = file.suffix;
    suffix.placeholder = '';
    suffix.title = 'Optional letter suffix (eg "a" for scene change)';
    suffix.addEventListener('input', e => {
      files[idx].suffix = e.target.value;
      render();
    });

    suffixWrap.append(suffixLabel, suffix);

    const moveButtons = document.createElement('div');
    moveButtons.className = 'move-buttons';

    const upBtn = document.createElement('button');
    upBtn.className = 'move-btn';
    upBtn.type = 'button';
    upBtn.title = 'Move up';
    upBtn.textContent = '▲';
    upBtn.disabled = idx === 0;
    upBtn.addEventListener('click', () => moveRow(idx, idx - 1));

    const downBtn = document.createElement('button');
    downBtn.className = 'move-btn';
    downBtn.type = 'button';
    downBtn.title = 'Move down';
    downBtn.textContent = '▼';
    downBtn.disabled = idx === files.length - 1;
    downBtn.addEventListener('click', () => moveRow(idx, idx + 1));

    moveButtons.append(upBtn, downBtn);

    const name = document.createElement('span');
    name.className = 'file-name';
    name.textContent = file.name;
    name.title = file.name;

    li.append(handle, pos, suffixWrap, name, moveButtons);
    attachRowDragHandlers(li, handle);
    els.fileList.appendChild(li);
  });
  updatePreview();
}

let dragSrc = null;

function attachRowDragHandlers(row, handle) {
  handle.addEventListener('dragstart', e => {
    dragSrc = row;
    row.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', row.dataset.index);
  });
  handle.addEventListener('dragend', () => {
    row.classList.remove('dragging');
    document.querySelectorAll('.file-row').forEach(r => r.classList.remove('drag-over'));
  });
  row.addEventListener('dragover', e => {
    e.preventDefault();
    if (row !== dragSrc) row.classList.add('drag-over');
  });
  row.addEventListener('dragleave', () => row.classList.remove('drag-over'));
  row.addEventListener('drop', e => {
    e.preventDefault();
    if (!dragSrc || row === dragSrc) return;
    const fromIdx = parseInt(dragSrc.dataset.index);
    const toIdx = parseInt(row.dataset.index);
    moveRow(fromIdx, toIdx);
  });
}

async function updatePreview() {
  if (files.length === 0) {
    els.preview.textContent = '(no files)';
    return;
  }
  const payload = {
    orderedFiles: files,
    padding: parseInt(els.padding.value),
    start: parseInt(els.start.value) || 0,
    separator: els.separator.value
  };
  const plan = await previewBridge(payload);
  const shown = plan.slice(0, 8).map(p => p.to);
  if (plan.length > 8) shown.push('... and ' + (plan.length - 8) + ' more');
  els.preview.textContent = shown.join('\n');
}

els.padding.addEventListener('change', render);
els.start.addEventListener('input', render);
els.separator.addEventListener('change', updatePreview);

els.renameBtn.addEventListener('click', async () => {
  if (files.length === 0 || !folder) return;
  els.renameBtn.disabled = true;
  els.status.textContent = 'Renaming...';
  els.status.className = 'status';
  try {
    const result = await renameBridge({
      folder,
      orderedFiles: files,
      padding: parseInt(els.padding.value),
      start: parseInt(els.start.value) || 0,
      separator: els.separator.value
    });
    els.status.textContent = 'Done. Renamed ' + result.length + ' file' + (result.length === 1 ? '' : 's') + '.';
    els.status.className = 'status success';
    // Refresh: load the renamed files so user can do another pass if needed.
    files = result.map(r => ({ name: r.to, suffix: '' }));
    render();
  } catch (err) {
    els.status.textContent = getFriendlyFileAccessMessage(err, 'rename files');
    els.status.className = 'status error';
  } finally {
    els.renameBtn.disabled = false;
  }
});
