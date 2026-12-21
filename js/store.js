/**
 * Firebase & Cloud Firestore Store (Spark Plan)
 *
 * Primary database for:
 *   • users/{uid}/app/state     -> recurring_tasks, active_tasks, email_inbox, projects, metadata
 *   • users/{uid}/notes/{id}    -> historical notes archive (separate docs to stay well below 1 MiB)
 *   • public/stats              -> read-only aggregated stats (optional override of public_stats.json)
 *
 * Enables IndexedDB offline persistence so the installable smartphone PWA works offline.
 */

class FirebaseStore {
  constructor() {
    this.app = null;
    this.auth = null;
    this.db = null;
    this.ready = false;
    this.config = null;
    this.unsubscribeState = null;
    this.saveTimer = null;
    this.pendingSave = null;
    this.lastWriteAt = 0;
  }

  isReady() {
    return this.ready && !!this.db && !!this.auth;
  }

  getAuth() {
    return this.auth;
  }

  async resolveConfig() {
    // 1. Optional override saved via Settings modal
    try {
      const saved = localStorage.getItem(window.CONFIG.STORAGE_KEYS.FIREBASE_CONFIG);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.apiKey && parsed.projectId) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Invalid saved Firebase config in localStorage:', e);
    }

    // 2. Checked-in js/firebase-config.js (enables Firebase on GitHub Pages & localhost too)
    if (window.FIREBASE_WEB_CONFIG && window.FIREBASE_WEB_CONFIG.apiKey && window.FIREBASE_WEB_CONFIG.projectId) {
      return window.FIREBASE_WEB_CONFIG;
    }

    // 3. Auto-config on Firebase Hosting (*.web.app / *.firebaseapp.com)
    if (window.CONFIG.isFirebaseHosting()) {
      try {
        const res = await fetch('/__/firebase/init.json', { cache: 'no-cache' });
        if (res.ok) {
          const autoCfg = await res.json();
          if (autoCfg && autoCfg.apiKey && autoCfg.projectId) {
            return autoCfg;
          }
        }
      } catch (e) {
        console.warn('Could not fetch /__/firebase/init.json:', e);
      }
    }

    return null;
  }

  async init() {
    if (this.ready) return true;
    if (typeof firebase === 'undefined' || !firebase.initializeApp) {
      console.warn('Firebase SDK scripts not loaded; falling back to local/GIS mode.');
      return false;
    }

    const cfg = await this.resolveConfig();
    if (!cfg) {
      console.info('Firebase config not yet set — running in public/local mode (configure in js/firebase-config.js or Settings).');
      return false;
    }

    try {
      this.config = cfg;
      this.app = firebase.apps && firebase.apps.length > 0
        ? firebase.app()
        : firebase.initializeApp(cfg);

      this.auth = firebase.auth();
      this.db = firebase.firestore();

      // Persist auth session across reloads & PWA launches
      try {
        await this.auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
      } catch (e) {
        console.warn('Auth persistence fallback:', e);
      }

      // Enable offline Firestore cache (IndexedDB) for fast smartphone PWA usage
      try {
        await this.db.enablePersistence({ synchronizeTabs: true });
      } catch (err) {
        if (err.code === 'failed-precondition') {
          console.info('Firestore offline persistence skipped (multiple tabs open).');
        } else if (err.code === 'unimplemented') {
          console.info('Firestore offline persistence not supported in this browser.');
        } else {
          console.warn('Firestore persistence warning:', err);
        }
      }

      this.ready = true;
      return true;
    } catch (err) {
      console.error('Firebase initialization failed:', err);
      return false;
    }
  }

  // --- Public Read-Only Stats (Optional override over data/public_stats.json) ---
  async loadPublicStats() {
    if (!this.isReady()) return null;
    const snap = await this.db.collection('public').doc('stats').get();
    return snap.exists ? snap.data() : null;
  }

  // --- Private State Doc: users/{uid}/app/state ---
  stateRef(uid) {
    return this.db.collection('users').doc(uid).collection('app').doc('state');
  }

  notesCol(uid) {
    return this.db.collection('users').doc(uid).collection('notes');
  }

  stripNotes(data) {
    const clone = { ...data };
    delete clone.historical_notes;
    return clone;
  }

  async loadState(uid) {
    if (!this.isReady() || !uid) return null;
    const snap = await this.stateRef(uid).get();
    return snap.exists ? snap.data() : null;
  }

  async saveState(uid, data, immediate = false) {
    if (!this.isReady() || !uid) return;
    const payload = {
      ...this.stripNotes(data),
      version: data.version || '2.0',
      last_sync: new Date().toISOString(),
      updated_at: firebase.firestore.FieldValue.serverTimestamp()
    };

    const doWrite = async () => {
      this.lastWriteAt = Date.now();
      await this.stateRef(uid).set(payload, { merge: true });
    };

    if (immediate) {
      if (this.saveTimer) {
        clearTimeout(this.saveTimer);
        this.saveTimer = null;
      }
      await doWrite();
      return;
    }

    return new Promise((resolve, reject) => {
      if (this.saveTimer) clearTimeout(this.saveTimer);
      this.pendingSave = { resolve, reject };
      this.saveTimer = setTimeout(async () => {
        const pending = this.pendingSave;
        this.pendingSave = null;
        this.saveTimer = null;
        try {
          await doWrite();
          pending?.resolve(true);
        } catch (err) {
          pending?.reject(err);
        }
      }, 350);
    });
  }

  subscribeState(uid, onRemoteUpdate) {
    this.stopSubscriptions();
    if (!this.isReady() || !uid) return;

    this.unsubscribeState = this.stateRef(uid).onSnapshot(
      (snap) => {
        if (!snap.exists) return;
        // Skip our own local optimistic writes to avoid double re-renders
        if (snap.metadata && snap.metadata.hasPendingWrites) return;
        if (Date.now() - this.lastWriteAt < 800) return;
        onRemoteUpdate(snap.data());
      },
      (err) => {
        console.warn('Firestore snapshot error:', err);
      }
    );
  }

  stopSubscriptions() {
    if (typeof this.unsubscribeState === 'function') {
      this.unsubscribeState();
      this.unsubscribeState = null;
    }
  }

  // --- Historical Notes Subcollection: users/{uid}/notes/{noteId} ---
  async loadNotes(uid) {
    if (!this.isReady() || !uid) return [];
    const snap = await this.notesCol(uid).orderBy('date', 'desc').get();
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  async saveNote(uid, note) {
    if (!this.isReady() || !uid || !note?.id) return;
    await this.notesCol(uid).doc(String(note.id)).set(
      {
        ...note,
        updated_at: firebase.firestore.FieldValue.serverTimestamp()
      },
      { merge: true }
    );
  }

  async saveNotesBatch(uid, notes) {
    if (!this.isReady() || !uid || !Array.isArray(notes) || notes.length === 0) return;
    const CHUNK = 400; // Firestore batch limit is 500
    for (let i = 0; i < notes.length; i += CHUNK) {
      const batch = this.db.batch();
      const slice = notes.slice(i, i + CHUNK);
      for (const note of slice) {
        if (!note || !note.id) continue;
        const ref = this.notesCol(uid).doc(String(note.id));
        batch.set(
          ref,
          {
            ...note,
            updated_at: firebase.firestore.FieldValue.serverTimestamp()
          },
          { merge: true }
        );
      }
      await batch.commit();
    }
  }

  getActiveConfig() {
    return this.config;
  }
}

window.Store = new FirebaseStore();
