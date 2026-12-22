/**
 * Main Application Orchestrator for Kreier ToDo
 * Coordinates Firebase Auth + Cloud Firestore (primary on Spark plan),
 * Google Drive document linking/browsing, Local Storage cache, and PWA install.
 */

class Application {
  constructor() {
    this.privateData = null;
    this.activeTab = 'stats';
    this.userSelectedTab = false;
    this.syncStatus = 'idle'; // 'local', 'syncing', 'synced', 'error'
    this.driveFiles = [];
    this.pendingImportResult = null;
    this.linkModalTarget = null; // { kind: 'task'|'recurring', id: string }
    this.deferredInstallPrompt = null;
  }

  async init() {
    // 1. Initialize Theme
    this.initTheme();

    // Render app version in footer
    const verEl = document.getElementById('app-version');
    if (verEl && window.CONFIG?.APP_VERSION) {
      verEl.textContent = `v${window.CONFIG.APP_VERSION}`;
    }

    // 2. Register PWA Service Worker & install prompt
    this.initPwa();

    // 3. Load Local Private Data Cache (instant render before network resolves)
    this.loadLocalPrivateData();

    // 4. Setup Global Event Handlers
    this.setupEventListeners();

    // 5. Render initial UI immediately (public stats + local/cached state)
    this.updateActiveFolderUI();
    this.renderAllViews();

    // 6. Initialize Firebase (Hosting auto-config, js/firebase-config.js, or Settings override)
    const firebaseReady = await window.Store?.init?.();

    // 7. Load Public Statistics (Firestore public/stats if available, else data/public_stats.json)
    if (window.Stats) {
      window.Stats.loadPublicStats();
    }

    // 8. Wire Auth listener before attaching Firebase / GIS
    window.Auth?.onAuthChange(async ({ signedIn, user, mode }) => {
      this.updateAuthUI(signedIn, user, mode);
      this.updateActiveFolderUI();
      if (signedIn && !this.userSelectedTab) {
        this.switchTab('tasks', false);
      }
      if (signedIn && mode === 'firebase') {
        await this.syncFromFirestore();
      } else if (signedIn && mode === 'gis') {
        await this.syncFromGoogleDrive();
      } else {
        window.Store?.stopSubscriptions?.();
        this.setSyncStatus('local');
        this.renderAllViews();
      }
    });

    if (firebaseReady) {
      window.Auth.initFirebaseAuth();
    }

    // Also initialize GIS token client if a Client ID is configured (optional Drive token refresh)
    if (window.Auth) {
      await window.Auth.initGis();
    }
  }

  // --- PWA Registration & Smartphone Install ---
  initPwa() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('sw.js').catch((err) => {
        console.warn('Service worker registration failed:', err);
      });
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
      const btn = document.getElementById('pwa-install-btn');
      if (btn) btn.style.display = 'inline-flex';
    });

    window.addEventListener('appinstalled', () => {
      this.deferredInstallPrompt = null;
      const btn = document.getElementById('pwa-install-btn');
      if (btn) btn.style.display = 'none';
      this.showToast('✓ "ToDo" installed to your home screen!', 'success');
    });
  }

  async promptInstallPwa() {
    if (!this.deferredInstallPrompt) {
      this.showToast('On iOS Safari: tap Share → Add to Home Screen to install "ToDo".', 'info');
      return;
    }
    this.deferredInstallPrompt.prompt();
    await this.deferredInstallPrompt.userChoice;
    this.deferredInstallPrompt = null;
    const btn = document.getElementById('pwa-install-btn');
    if (btn) btn.style.display = 'none';
  }

  // --- Theme Management ---
  initTheme() {
    const saved = localStorage.getItem(window.CONFIG.STORAGE_KEYS.THEME) || 'dark';
    document.documentElement.setAttribute('data-theme', saved);
    this.updateThemeButton(saved);
  }

  toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(window.CONFIG.STORAGE_KEYS.THEME, next);
    this.updateThemeButton(next);
  }

  updateThemeButton(theme) {
    const btn = document.getElementById('theme-toggle-btn');
    if (btn) {
      btn.innerHTML = theme === 'dark'
        ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>'
        : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>';
    }
  }

  // --- Private Data Storage (Firestore Primary + Local Cache + Optional Drive Sync) ---
  loadLocalPrivateData() {
    try {
      const stored = localStorage.getItem(window.CONFIG.STORAGE_KEYS.PRIVATE_DATA);
      if (stored) {
        this.privateData = JSON.parse(stored);
      } else {
        this.privateData = {
          version: '2.0',
          recurring_tasks: window.Recurring?.getDefaultRecurringTasks() || [],
          ...(window.Tasks?.getDefaultData() || {})
        };
        this.saveLocalPrivateData();
      }
    } catch (e) {
      console.error('Error loading private data:', e);
      this.privateData = window.Tasks?.getDefaultData() || {};
    }
  }

  saveLocalPrivateData() {
    if (!this.privateData) return;
    localStorage.setItem(window.CONFIG.STORAGE_KEYS.PRIVATE_DATA, JSON.stringify(this.privateData));
  }

  getPrivateData() {
    if (!this.privateData) {
      this.loadLocalPrivateData();
    }
    return this.privateData;
  }

  async savePrivateData() {
    this.saveLocalPrivateData();

    // Primary: Cloud Firestore (persistent login, real-time cross-device sync, Spark plan)
    if (window.Auth?.getMode?.() === 'firebase' && window.Auth?.getUid?.() && window.Store?.isReady?.()) {
      this.setSyncStatus('syncing');
      try {
        await window.Store.saveState(window.Auth.getUid(), this.privateData);
        this.setSyncStatus('synced', 'firebase');
      } catch (err) {
        console.error('Firestore save error:', err);
        this.setSyncStatus('error');
        this.showToast('Firestore sync error: ' + err.message, 'error');
      }
      return;
    }

    // Legacy fallback: Google Drive JSON when running GIS-only mode
    if (window.Auth?.hasDriveAccess?.() && window.Drive) {
      this.setSyncStatus('syncing');
      try {
        this.privateData.last_sync = new Date().toISOString();
        await window.Drive.savePrivateData(this.privateData);
        this.setSyncStatus('synced', 'drive');
      } catch (err) {
        console.error('Google Drive save error:', err);
        this.setSyncStatus('error');
      }
    } else {
      this.setSyncStatus('local');
    }
  }

  async syncFromFirestore() {
    const uid = window.Auth?.getUid?.();
    if (!uid || !window.Store?.isReady?.()) return;

    this.setSyncStatus('syncing');
    try {
      const remoteState = await window.Store.loadState(uid);
      if (remoteState) {
        const existingNotes = this.privateData?.historical_notes || [];
        this.privateData = {
          ...this.privateData,
          ...remoteState,
          historical_notes: existingNotes
        };
      } else {
        // First sign-in: seed Firestore with current local/default data
        await window.Store.saveState(uid, this.privateData, true);
        if (Array.isArray(this.privateData?.historical_notes) && this.privateData.historical_notes.length > 0) {
          await window.Store.saveNotesBatch(uid, this.privateData.historical_notes);
        }
        this.showToast('Initialized your private Firestore database.', 'info');
      }

      // Load historical notes subcollection
      try {
        const notes = await window.Store.loadNotes(uid);
        if (notes.length > 0) {
          this.privateData.historical_notes = notes;
        }
      } catch (noteErr) {
        console.warn('Could not load notes subcollection:', noteErr);
      }

      this.saveLocalPrivateData();
      this.setSyncStatus('synced', 'firebase');
      this.renderAllViews();

      // Subscribe to live cross-device updates (desktop ↔ smartphone PWA)
      window.Store.subscribeState(uid, (updatedState) => {
        this.privateData = {
          ...this.privateData,
          ...updatedState,
          historical_notes: this.privateData?.historical_notes || []
        };
        this.saveLocalPrivateData();
        this.renderAllViews();
      });

      // Optionally load Drive files only if we already have a cached Drive token
      if (window.Auth.hasDriveAccess()) {
        this.loadDriveFolderFiles();
      }
    } catch (err) {
      console.error('Firestore sync failed:', err);
      this.setSyncStatus('error');
      this.showToast('Firestore sync failed: ' + err.message, 'warning');
    }
  }

  async syncFromGoogleDrive() {
    if (!window.Auth?.isSignedIn() || !window.Drive) return;

    this.setSyncStatus('syncing');
    try {
      const driveData = await window.Drive.loadPrivateData();
      if (driveData) {
        this.privateData = driveData;
        this.saveLocalPrivateData();
        this.showToast('Synchronized with Google Drive folder.', 'success');
      } else {
        await window.Drive.savePrivateData(this.privateData);
        this.showToast(`Initialized ToDo backup inside folder: "${window.Drive.folderName || 'Kreier-ToDo'}".`, 'info');
      }
      this.setSyncStatus('synced', 'drive');
      this.updateActiveFolderUI();
      this.renderAllViews();
      this.loadDriveFolderFiles();
    } catch (err) {
      console.error('Drive sync failed:', err);
      this.setSyncStatus('error');
      this.showToast('Failed to sync with Google Drive: ' + err.message, 'warning');
    }
  }

  setSyncStatus(status, backend = null) {
    this.syncStatus = status;
    const badge = document.getElementById('sync-badge');
    if (!badge) return;

    if (status === 'syncing') {
      badge.className = 'status-badge status-syncing';
      badge.innerHTML = '<span class="pulse-dot"></span> Syncing';
    } else if (status === 'synced') {
      badge.className = 'status-badge status-synced';
      badge.innerHTML = '✓ Synced';
      badge.title = backend === 'firebase' ? 'Synced with Cloud Firestore' : 'Synced with Google Drive';
    } else if (status === 'error') {
      badge.className = 'status-badge status-error';
      badge.innerHTML = '⚠ Error';
    } else {
      badge.className = 'status-badge status-local';
      badge.innerHTML = 'Local';
    }
  }

  // --- Document Linking Modal (Drive Picker or Any URL) ---
  openLinkDocModal(kind, itemId) {
    const data = this.getPrivateData();
    const list = kind === 'recurring' ? data?.recurring_tasks : data?.active_tasks;
    const item = list?.find(x => x.id === itemId);
    if (!item) return;

    this.linkModalTarget = { kind, id: itemId };
    const modal = document.getElementById('link-doc-modal');
    if (!modal) return;

    const titleEl = document.getElementById('link-doc-target-name');
    if (titleEl) titleEl.textContent = item.title;

    const urlInput = document.getElementById('link-doc-url');
    const nameInput = document.getElementById('link-doc-title');
    if (urlInput) urlInput.value = '';
    if (nameInput) nameInput.value = '';

    this.renderLinkModalExisting();
    modal.classList.add('active');
  }

  closeLinkDocModal() {
    const modal = document.getElementById('link-doc-modal');
    if (modal) modal.classList.remove('active');
    this.linkModalTarget = null;
  }

  renderLinkModalExisting() {
    const container = document.getElementById('link-doc-existing');
    if (!container || !this.linkModalTarget) return;

    const data = this.getPrivateData();
    const list = this.linkModalTarget.kind === 'recurring' ? data?.recurring_tasks : data?.active_tasks;
    const item = list?.find(x => x.id === this.linkModalTarget.id);
    const links = Array.isArray(item?.links) ? item.links : [];

    if (links.length === 0) {
      container.innerHTML = `<p class="text-sm text-muted">No documents linked yet.</p>`;
      return;
    }

    container.innerHTML = links.map(l => {
      const info = window.Drive?.classifyLink?.(l.url, l.mimeType) || { icon: '🔗', label: 'Link' };
      const safeUrl = (l.url && (l.url.startsWith('https://') || l.url.startsWith('http://'))) ? this.escapeHtml(l.url) : '#';
      return `
        <div class="linked-doc-list-item">
          <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="file-title">
            ${info.icon} ${this.escapeHtml(l.title || info.label)}
          </a>
          <button type="button" class="btn btn-xs btn-ghost text-danger" onclick="App.removeLinkFromModal('${l.id}')">Remove</button>
        </div>
      `;
    }).join('');
  }

  addLinkFromModal() {
    if (!this.linkModalTarget) return;
    const urlInput = document.getElementById('link-doc-url');
    const nameInput = document.getElementById('link-doc-title');
    const rawUrl = urlInput ? urlInput.value.trim() : '';
    const customTitle = nameInput ? nameInput.value.trim() : '';

    if (!rawUrl || !(rawUrl.startsWith('https://') || rawUrl.startsWith('http://'))) {
      this.showToast('Please paste a valid https:// or http:// link.', 'warning');
      return;
    }

    const info = window.Drive?.classifyLink?.(rawUrl) || { label: 'Link' };
    const linkObj = {
      url: rawUrl,
      title: customTitle || info.label,
      source: info.isDrive ? 'drive' : 'url'
    };

    if (this.linkModalTarget.kind === 'recurring') {
      window.Recurring?.addTaskLink(this.linkModalTarget.id, linkObj);
    } else {
      window.Tasks?.addTaskLink(this.linkModalTarget.id, linkObj);
    }

    if (urlInput) urlInput.value = '';
    if (nameInput) nameInput.value = '';
    this.renderLinkModalExisting();
    this.showToast('Document linked.', 'success');
  }

  pickDriveDocForModal() {
    if (!this.linkModalTarget) return;
    const target = { ...this.linkModalTarget };
    window.Drive?.openFilePicker((picked) => {
      const linkObj = {
        title: picked.title,
        url: picked.url,
        mimeType: picked.mimeType,
        driveFileId: picked.id,
        source: 'drive'
      };
      if (target.kind === 'recurring') {
        window.Recurring?.addTaskLink(target.id, linkObj);
      } else {
        window.Tasks?.addTaskLink(target.id, linkObj);
      }
      this.renderLinkModalExisting();
      this.showToast(`✓ Linked "${picked.title}" from Google Drive.`, 'success');
    });
  }

  removeLinkFromModal(linkId) {
    if (!this.linkModalTarget) return;
    if (this.linkModalTarget.kind === 'recurring') {
      window.Recurring?.removeTaskLink(this.linkModalTarget.id, linkId);
    } else {
      window.Tasks?.removeTaskLink(this.linkModalTarget.id, linkId);
    }
    this.renderLinkModalExisting();
  }

  linkDriveFileToActiveTask(fileId) {
    const file = this.driveFiles.find(f => f.id === fileId);
    if (!file || !file.webViewLink) return;
    const tasks = this.getPrivateData()?.active_tasks || [];
    if (tasks.length === 0) {
      this.showToast('Create a task first, then link this document to it.', 'info');
      return;
    }
    const listStr = tasks.slice(0, 10).map((t, i) => `${i + 1}. ${t.title}`).join('\n');
    const choice = prompt(`Link "${file.name}" to which task?\nEnter number (1-${Math.min(10, tasks.length)}):\n\n${listStr}`);
    const idx = parseInt(choice, 10) - 1;
    if (isNaN(idx) || idx < 0 || idx >= tasks.length) return;

    window.Tasks?.addTaskLink(tasks[idx].id, {
      title: file.name,
      url: file.webViewLink,
      mimeType: file.mimeType,
      driveFileId: file.id,
      source: 'drive'
    });
    this.showToast(`✓ Linked "${file.name}" to "${tasks[idx].title}".`, 'success');
  }

  // --- Active Folder UI & Folder Picker ---
  updateActiveFolderUI() {
    const signedIn = window.Auth?.isSignedIn();
    const hasDrive = window.Auth?.hasDriveAccess?.();
    const folderName = window.Drive?.folderName || localStorage.getItem(window.CONFIG.STORAGE_KEYS.FOLDER_NAME) || 'Kreier-ToDo';
    const folderId = window.Drive?.folderId || localStorage.getItem(window.CONFIG.STORAGE_KEYS.FOLDER_ID);
    const folderUrl = window.Drive?.folderUrl || (folderId ? `https://drive.google.com/drive/folders/${folderId}` : null);

    const folderPill = document.getElementById('active-folder-pill');
    if (folderPill) {
      if (signedIn && hasDrive) {
        folderPill.style.display = 'inline-flex';
        folderPill.innerHTML = `
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>
          <span>Drive: <strong>${this.escapeHtml(folderName)}</strong></span>
          <button class="btn btn-xs btn-ghost" onclick="App.openFolderPickerModal()" title="Change Google Drive Folder">Change</button>
        `;
      } else {
        folderPill.style.display = 'none';
      }
    }

    const driveInfoCard = document.getElementById('drive-folder-info-card');
    if (driveInfoCard) {
      if (signedIn) {
        driveInfoCard.innerHTML = `
          <div class="folder-header-details">
            <div class="folder-title-row">
              <span class="folder-name-title">📁 ${this.escapeHtml(folderName)}</span>
              <span class="badge ${hasDrive ? 'badge-success' : 'badge-subtle'}">${hasDrive ? 'Browser Drive Connected' : 'Service Account Mode (No Browser Drive Access)'}</span>
            </div>
            <div class="folder-meta-row">
              ${folderId ? `<span>Folder ID: <code>${this.escapeHtml(folderId)}</code></span>` : ''}
              ${folderUrl ? `<span>• <a href="${folderUrl}" target="_blank" rel="noopener noreferrer" style="color: var(--accent-primary);">Open in Google Drive ↗</a></span>` : ''}
            </div>
            <p class="text-sm text-muted" style="margin-top: 0.35rem;">
              Tasks, bills, notes, and linked document URLs sync via <strong>Cloud Firestore</strong>, and your shared Drive folder is scanned in the background by the <strong>service account</strong>. Browser Drive permission is <strong>optional</strong> — only needed if you want to browse, pick, or upload files directly from this tab.
            </p>
          </div>
          <div class="btn-group-sm">
            ${!hasDrive ? `<button class="btn btn-secondary btn-sm" onclick="App.reconnectDrive()">Optional: Connect Browser Drive</button>` : ''}
            <button class="btn btn-ghost btn-sm" onclick="App.openFolderPickerModal()">
              📂 Folder Settings
            </button>
          </div>
        `;
      } else {
        driveInfoCard.innerHTML = `
          <div>
            <p><strong>Connect to Google Drive:</strong> Sign in with Google above to pick documents, link them to tasks, and upload receipts to your Drive folder.</p>
          </div>
          <button class="btn btn-primary btn-sm" onclick="Auth.signIn()">Sign In</button>
        `;
      }
    }
  }

  async reconnectDrive() {
    try {
      await window.Auth?.ensureDriveToken?.();
      this.updateActiveFolderUI();
      await this.loadDriveFolderFiles();
    } catch (err) {
      this.showToast(err.message || 'Could not reconnect Drive.', 'warning');
    }
  }

  openFolderPickerModal() {
    const modal = document.getElementById('folder-picker-modal');
    if (!modal) return;
    const input = document.getElementById('manual-folder-input');
    if (input) {
      input.value = window.Drive?.folderId || localStorage.getItem(window.CONFIG.STORAGE_KEYS.FOLDER_ID) || '';
    }
    modal.classList.add('active');
  }

  closeFolderPickerModal() {
    const modal = document.getElementById('folder-picker-modal');
    if (modal) modal.classList.remove('active');
  }

  async connectFolderFromInput() {
    const input = document.getElementById('manual-folder-input');
    const val = input ? input.value.trim() : '';
    if (!val) {
      this.showToast('Please enter a Google Drive folder ID or URL.', 'warning');
      return;
    }

    this.showToast('Connecting to folder...', 'info');
    try {
      const folder = await window.Drive.setFolderById(val);
      this.closeFolderPickerModal();
      this.showToast(`✓ Connected to folder: "${folder.name}"`, 'success');
      this.updateActiveFolderUI();
      await this.loadDriveFolderFiles();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  }

  async useDefaultAppFolder() {
    this.showToast('Setting up default "Kreier-ToDo" folder...', 'info');
    try {
      localStorage.removeItem(window.CONFIG.STORAGE_KEYS.FOLDER_ID);
      window.CONFIG.DRIVE_FOLDER_ID = '';
      window.CONFIG.DRIVE_FOLDER_NAME = 'Kreier-ToDo';
      window.Drive.folderId = null;
      window.Drive.folderName = 'Kreier-ToDo';

      await window.Drive.ensureAppFolder();
      this.closeFolderPickerModal();
      this.showToast('✓ Connected to default "Kreier-ToDo" folder.', 'success');
      this.updateActiveFolderUI();
      await this.loadDriveFolderFiles();
    } catch (err) {
      this.showToast('Failed to setup default folder: ' + err.message, 'error');
    }
  }

  // --- Google Drive File Explorer & Document Upload ---
  async loadDriveFolderFiles() {
    if (!window.Auth?.isSignedIn() || !window.Drive) return;
    const container = document.getElementById('drive-files-container');
    if (!container) return;

    if (!window.Auth.hasDriveAccess()) {
      container.innerHTML = `
        <div class="empty-state">
          <p>Normal sign-in no longer requests browser access to your Google Drive.</p>
          <p class="text-sm text-muted" style="margin-top: 0.35rem;">Your shared folder is handled by the background service account. Pasting Drive/Docs URLs onto tasks works with no extra permissions.</p>
          <button class="btn btn-secondary btn-sm" style="margin-top: 0.75rem;" onclick="App.reconnectDrive()">Optional: Grant Browser Drive Access (<code>drive.file</code>)</button>
        </div>
      `;
      return;
    }

    container.innerHTML = `<div class="empty-state"><span class="pulse-dot"></span> Loading Drive files...</div>`;

    try {
      const files = await window.Drive.listFolderFiles();
      this.driveFiles = files;
      this.renderDriveFilesList(files);
    } catch (e) {
      console.warn('Failed to load drive files:', e);
      container.innerHTML = `<div class="empty-state"><p>Could not list files from Google Drive folder.</p></div>`;
    }
  }

  renderDriveFilesList(files) {
    const container = document.getElementById('drive-files-container');
    if (!container) return;

    if (!files || files.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p>No documents uploaded in <strong>${this.escapeHtml(window.Drive?.folderName || 'this')}</strong> folder yet.</p>
          <p class="text-muted text-sm">Upload rent receipts, maintenance invoices, contract documents, or import Apple Notes below.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = files.map(f => {
      const isJson = f.name.endsWith('.json');
      const isFolder = f.mimeType === 'application/vnd.google-apps.folder';
      const isMd = f.name.endsWith('.md') || f.name.endsWith('.markdown');
      const sizeStr = f.size ? `${(f.size / 1024).toFixed(1)} KB` : '';
      const dateStr = f.modifiedTime ? new Date(f.modifiedTime).toLocaleDateString() : '';

      return `
        <div class="drive-file-card">
          <div class="file-icon">
            ${isFolder ? `
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>
            ` : `
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
                <line x1="16" y1="13" x2="8" y2="13"></line>
                <line x1="16" y1="17" x2="8" y2="17"></line>
                <polyline points="10 9 9 9 8 9"></polyline>
              </svg>
            `}
          </div>
          <div class="file-info">
            <a href="${f.webViewLink || '#'}" target="_blank" rel="noopener noreferrer" class="file-title">
              ${this.escapeHtml(f.name)}
            </a>
            <div class="file-meta">
              <span>${dateStr}</span>
              ${sizeStr ? `<span>• ${sizeStr}</span>` : ''}
              ${isJson ? `<span class="badge badge-subtle">Backup JSON</span>` : ''}
              ${isFolder ? `<span class="badge badge-subtle">Folder</span>` : ''}
              ${isMd ? `<span class="badge badge-subtle">Markdown Note</span>` : ''}
            </div>
          </div>
          <div class="file-actions">
            ${f.webViewLink && !isJson ? `<button class="btn btn-xs btn-secondary" onclick="App.linkDriveFileToActiveTask('${f.id}')" title="Attach link to a ToDo item">Link</button>` : ''}
            ${f.webViewLink ? `<a href="${f.webViewLink}" target="_blank" rel="noopener noreferrer" class="btn btn-xs btn-ghost" title="Open in Google Drive">Open</a>` : ''}
            ${!isJson ? `<button class="btn btn-xs btn-ghost text-danger" onclick="App.deleteDriveFile('${f.id}')" title="Delete">Delete</button>` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  async uploadFileToDrive(fileInput) {
    if (!fileInput.files || fileInput.files.length === 0) return;
    if (!window.Auth?.isSignedIn()) {
      this.showToast('Please sign in with Google to upload documents to Drive.', 'warning');
      return;
    }

    const file = fileInput.files[0];
    this.showToast(`Uploading "${file.name}" to Google Drive...`, 'info');

    try {
      await window.Drive.uploadFile(file);
      this.showToast(`✓ "${file.name}" saved to Google Drive folder!`, 'success');
      fileInput.value = '';
      await this.loadDriveFolderFiles();
    } catch (err) {
      console.error(err);
      this.showToast('Upload failed: ' + err.message, 'error');
    }
  }

  async deleteDriveFile(fileId) {
    if (!confirm('Are you sure you want to delete this file from Google Drive?')) return;
    try {
      await window.Drive.deleteFile(fileId);
      this.showToast('File deleted from Google Drive.', 'info');
      await this.loadDriveFolderFiles();
    } catch (e) {
      this.showToast('Delete failed: ' + e.message, 'error');
    }
  }

  // --- Apple Notes / Markdown Batch Importer Modal ---
  openImportNotesModal() {
    const modal = document.getElementById('import-notes-modal');
    if (!modal) return;

    this.pendingImportResult = null;
    document.getElementById('import-preview-box').style.display = 'none';
    document.getElementById('import-progress-box').style.display = 'none';
    document.getElementById('btn-apply-import').disabled = true;

    modal.classList.add('active');
  }

  closeImportNotesModal() {
    const modal = document.getElementById('import-notes-modal');
    if (modal) modal.classList.remove('active');
  }

  async handleBatchNotesFiles(fileInput) {
    if (!fileInput.files || fileInput.files.length === 0) return;

    const files = fileInput.files;
    const progressBox = document.getElementById('import-progress-box');
    const progressBar = document.getElementById('import-progress-fill');
    const progressLabel = document.getElementById('import-progress-label');
    const previewBox = document.getElementById('import-preview-box');

    if (progressBox) progressBox.style.display = 'block';
    if (previewBox) previewBox.style.display = 'none';

    try {
      const summary = await window.Importer.processFiles(files, (curr, total, name) => {
        const pct = Math.round((curr / total) * 100);
        if (progressBar) progressBar.style.width = `${pct}%`;
        if (progressLabel) progressLabel.textContent = `Parsing ${curr} of ${total} notes (${name})...`;
      });

      this.pendingImportResult = summary;

      if (progressBox) progressBox.style.display = 'none';
      if (previewBox) {
        previewBox.style.display = 'block';
        previewBox.innerHTML = `
          <div class="summary-stat-grid">
            <div class="summary-stat-card">
              <span class="summary-stat-val">${summary.totalNotes}</span>
              <span class="summary-stat-lbl">Notes Parsed</span>
            </div>
            <div class="summary-stat-card">
              <span class="summary-stat-val">${summary.totalOpenTasks}</span>
              <span class="summary-stat-lbl">Open Tasks Found</span>
            </div>
            <div class="summary-stat-card">
              <span class="summary-stat-val" style="font-size: 1rem;">${summary.oldestDate}</span>
              <span class="summary-stat-lbl">Oldest Record</span>
            </div>
            <div class="summary-stat-card">
              <span class="summary-stat-val" style="font-size: 1rem;">${summary.newestDate}</span>
              <span class="summary-stat-lbl">Newest Record</span>
            </div>
          </div>
          <div class="notes-sample-list">
            <strong>Sample of parsed notes:</strong>
            <ul style="margin-left: 1.25rem; font-size: 0.85rem; margin-top: 0.25rem;">
              ${summary.notes.slice(0, 5).map(n => `<li><code>${n.date}</code>: <strong>${this.escapeHtml(n.title)}</strong> (${n.todos.length} checklist items)</li>`).join('')}
              ${summary.notes.length > 5 ? `<li>... and ${summary.notes.length - 5} more notes.</li>` : ''}
            </ul>
          </div>
        `;
      }

      const applyBtn = document.getElementById('btn-apply-import');
      if (applyBtn) applyBtn.disabled = false;
    } catch (err) {
      if (progressBox) progressBox.style.display = 'none';
      this.showToast('Import parsing error: ' + err.message, 'error');
    }
  }

  async executeNotesImport() {
    if (!this.pendingImportResult) return;

    const addToArchive = document.getElementById('opt-import-archive')?.checked ?? true;
    const extractTasks = document.getElementById('opt-import-tasks')?.checked ?? true;
    const uploadToDrive = document.getElementById('opt-import-drive')?.checked ?? false;

    const progressBox = document.getElementById('import-progress-box');
    const progressBar = document.getElementById('import-progress-fill');
    const progressLabel = document.getElementById('import-progress-label');

    if (progressBox) progressBox.style.display = 'block';
    if (progressLabel) progressLabel.textContent = 'Applying changes to database...';

    try {
      const res = await window.Importer.applyToAppData({
        addToArchive,
        extractTasks,
        uploadToDrive,
        driveProgressCallback: (curr, total) => {
          const pct = Math.round((curr / total) * 100);
          if (progressBar) progressBar.style.width = `${pct}%`;
          if (progressLabel) progressLabel.textContent = `Uploading note ${curr}/${total} to Drive "import/" folder...`;
        }
      });

      this.closeImportNotesModal();
      this.showToast(`✓ Successfully integrated ${res.addedNotesCount} notes and ${res.addedTasksCount} tasks!`, 'success');
      this.renderAllViews();
    } catch (err) {
      this.showToast('Failed to apply import: ' + err.message, 'error');
    }
  }

  // --- Auth UI Management ---
  updateAuthUI(signedIn, user) {
    const authContainer = document.getElementById('auth-section');
    if (!authContainer) return;

    if (signedIn && user) {
      authContainer.innerHTML = `
        <div class="user-pill">
          ${user.picture ? `<img src="${user.picture}" alt="${this.escapeHtml(user.name)}" class="user-avatar" referrerpolicy="no-referrer">` : ''}
          <div class="user-info">
            <span class="user-name">${this.escapeHtml(user.name || 'User')}</span>
            <span class="user-email">${this.escapeHtml(user.email || '')}</span>
          </div>
          <button class="btn btn-xs btn-ghost" onclick="Auth.signOut()" title="Sign Out">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
          </button>
        </div>
      `;
    } else {
      authContainer.innerHTML = `
        <button class="btn btn-google" onclick="Auth.signIn()">
          <svg class="google-logo" viewBox="0 0 24 24" width="18" height="18">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
          </svg>
          <span>Sign in with Google</span>
        </button>
      `;
    }

    const banner = document.getElementById('auth-warning-banner');
    if (banner) {
      banner.style.display = signedIn ? 'none' : 'flex';
    }
  }

  // --- Views Navigation ---
  switchTab(tabId, userInitiated = true) {
    if (userInitiated) this.userSelectedTab = true;
    this.activeTab = tabId;
    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabId);
    });
    document.querySelectorAll('.view-tab-content').forEach(view => {
      view.classList.toggle('active', view.id === `view-${tabId}`);
    });

    if (tabId === 'stats' && window.Stats) {
      window.Stats.renderCharts();
    } else if (tabId === 'recurring' && window.Recurring) {
      window.Recurring.render();
    } else if (tabId === 'tasks' && window.Tasks) {
      window.Tasks.renderAll();
    } else if (tabId === 'drive' && window.Auth?.isSignedIn()) {
      this.updateActiveFolderUI();
      this.loadDriveFolderFiles();
    } else if (tabId === 'notes' && window.Tasks) {
      window.Tasks.renderHistoricalNotes();
    }
  }

  renderAllViews() {
    if (window.Recurring) window.Recurring.render();
    if (window.Tasks) window.Tasks.renderAll();
    if (window.Stats) window.Stats.renderKPIs();
  }

  // --- Settings & Import / Export ---
  openSettingsModal(highlightClientId = false) {
    const modal = document.getElementById('settings-modal');
    if (!modal) return;

    const fbCfgInput = document.getElementById('setting-firebase-config');
    const clientIdInput = document.getElementById('setting-client-id');
    const apiKeyInput = document.getElementById('setting-api-key');
    const folderInput = document.getElementById('setting-drive-folder');
    const folderIdInput = document.getElementById('setting-drive-folder-id');

    if (fbCfgInput) {
      fbCfgInput.value = localStorage.getItem(window.CONFIG.STORAGE_KEYS.FIREBASE_CONFIG) || '';
    }
    if (clientIdInput) {
      clientIdInput.value = localStorage.getItem(window.CONFIG.STORAGE_KEYS.CLIENT_ID) || window.CONFIG.GOOGLE_CLIENT_ID || '';
      if (highlightClientId && fbCfgInput) fbCfgInput.focus();
    }
    if (apiKeyInput) {
      apiKeyInput.value = localStorage.getItem(window.CONFIG.STORAGE_KEYS.API_KEY) || window.CONFIG.GOOGLE_API_KEY || '';
    }
    if (folderInput) {
      folderInput.value = window.CONFIG.DRIVE_FOLDER_NAME;
    }
    if (folderIdInput) {
      folderIdInput.value = localStorage.getItem(window.CONFIG.STORAGE_KEYS.FOLDER_ID) || window.CONFIG.DRIVE_FOLDER_ID || '';
    }

    modal.classList.add('active');
  }

  closeSettingsModal() {
    const modal = document.getElementById('settings-modal');
    if (modal) modal.classList.remove('active');
  }

  async saveSettings() {
    const fbCfgRaw = document.getElementById('setting-firebase-config')?.value.trim() || '';
    const clientId = document.getElementById('setting-client-id')?.value.trim() || '';
    const apiKey = document.getElementById('setting-api-key')?.value.trim() || '';
    const folder = document.getElementById('setting-drive-folder')?.value.trim() || '';
    const folderId = document.getElementById('setting-drive-folder-id')?.value.trim() || '';

    if (fbCfgRaw) {
      try {
        const parsed = JSON.parse(fbCfgRaw);
        if (!parsed.apiKey || !parsed.projectId) {
          throw new Error('Must include apiKey and projectId.');
        }
        localStorage.setItem(window.CONFIG.STORAGE_KEYS.FIREBASE_CONFIG, JSON.stringify(parsed));
      } catch (e) {
        this.showToast('Invalid Firebase config JSON: ' + e.message, 'error');
        return;
      }
    } else {
      localStorage.removeItem(window.CONFIG.STORAGE_KEYS.FIREBASE_CONFIG);
    }

    if (clientId) {
      localStorage.setItem(window.CONFIG.STORAGE_KEYS.CLIENT_ID, clientId);
      window.CONFIG.GOOGLE_CLIENT_ID = clientId;
    } else {
      localStorage.removeItem(window.CONFIG.STORAGE_KEYS.CLIENT_ID);
      window.CONFIG.GOOGLE_CLIENT_ID = '';
    }

    if (apiKey) {
      localStorage.setItem(window.CONFIG.STORAGE_KEYS.API_KEY, apiKey);
      window.CONFIG.GOOGLE_API_KEY = apiKey;
    } else {
      localStorage.removeItem(window.CONFIG.STORAGE_KEYS.API_KEY);
      window.CONFIG.GOOGLE_API_KEY = '';
    }

    if (folder) {
      window.CONFIG.DRIVE_FOLDER_NAME = folder;
      localStorage.setItem(window.CONFIG.STORAGE_KEYS.FOLDER_NAME, folder);
    }

    if (folderId) {
      window.CONFIG.DRIVE_FOLDER_ID = folderId;
      localStorage.setItem(window.CONFIG.STORAGE_KEYS.FOLDER_ID, folderId);
      if (window.Drive) window.Drive.folderId = folderId;
    } else {
      window.CONFIG.DRIVE_FOLDER_ID = '';
      localStorage.removeItem(window.CONFIG.STORAGE_KEYS.FOLDER_ID);
    }

    this.closeSettingsModal();
    this.showToast('Settings saved. Reloading auth...', 'success');

    if (fbCfgRaw && !window.Store?.isReady?.()) {
      const ok = await window.Store?.init?.();
      if (ok) window.Auth?.initFirebaseAuth();
    }
    window.Auth?.initGis();
  }

  exportDataJson() {
    const data = this.getPrivateData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kreier_todo_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    this.showToast('Exported backup JSON file.', 'success');
  }

  async resetToStarterData() {
    if (!confirm('Replace current tasks, recurring items, projects, and people with the clean real starter data? (Tip: export a JSON backup first if you want to keep anything.)')) {
      return;
    }
    this.privateData = {
      version: '2.0',
      recurring_tasks: window.Recurring?.getDefaultRecurringTasks() || [],
      ...(window.Tasks?.getDefaultData() || {})
    };
    await this.savePrivateData();
    this.closeSettingsModal();
    this.renderAllViews();
    this.showToast('Reset to clean starter data.', 'success');
  }

  importDataJson(fileInput) {
    if (!fileInput.files || fileInput.files.length === 0) return;
    const file = fileInput.files[0];
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (parsed.recurring_tasks || parsed.active_tasks || parsed.historical_notes) {
          this.privateData = {
            ...this.privateData,
            ...parsed
          };
          if (Array.isArray(parsed.historical_notes) && parsed.historical_notes.length > 0 && window.Auth?.getMode?.() === 'firebase' && window.Auth?.getUid?.()) {
            await window.Store?.saveNotesBatch(window.Auth.getUid(), parsed.historical_notes);
          }
          await this.savePrivateData();
          this.renderAllViews();
          this.showToast('Backup successfully imported!', 'success');
        } else {
          this.showToast('Invalid ToDo data format.', 'error');
        }
      } catch (err) {
        this.showToast('Failed to parse JSON file.', 'error');
      }
    };
    reader.readAsText(file);
  }

  // --- UI Toast Notifications ---
  showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <div class="toast-content">${this.escapeHtml(message)}</div>
      <button class="toast-close" onclick="this.parentElement.remove()">&times;</button>
    `;

    container.appendChild(toast);
    setTimeout(() => {
      toast.classList.add('fade-out');
      setTimeout(() => toast.remove(), 400);
    }, 4500);
  }

  setupEventListeners() {
    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        this.switchTab(btn.dataset.tab);
      });
    });

    const taskInput = document.getElementById('new-task-input');
    if (taskInput) {
      taskInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          window.Tasks?.addNewTaskFromForm();
        }
      });
    }

    const linkUrlInput = document.getElementById('link-doc-url');
    if (linkUrlInput) {
      linkUrlInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          this.addLinkFromModal();
        }
      });
    }

    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          overlay.classList.remove('active');
        }
      });
    });
  }

  escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
}

window.App = new Application();
window.addEventListener('DOMContentLoaded', () => {
  window.App.init();
});
