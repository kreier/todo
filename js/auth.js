/**
 * Authentication Manager for Kreier ToDo
 *
 * Primary mode: Firebase Auth (Google Sign-In) with persistent local session
 * across reloads and smartphone PWA launches.
 *
 * Google Drive access token (~1h TTL) is cached separately in sessionStorage
 * and requested/refreshed only when browsing, uploading, or picking Drive files.
 * Opening linked Drive/Docs/Sheets URLs works directly using your browser login.
 *
 * Fallback mode: Direct Google Identity Services (GIS) when Firebase isn't configured yet.
 */

class AuthManager {
  constructor() {
    this.tokenClient = null;
    this.accessToken = sessionStorage.getItem('google_access_token') || null;
    this.tokenExpiresAt = parseInt(sessionStorage.getItem('google_token_expires') || '0', 10);
    this.firebaseUser = null;
    this.user = this.loadSavedUser();
    this.listeners = [];
    this.mode = 'local'; // 'firebase' | 'gis' | 'local'
    this.firebaseUnsubscribe = null;
  }

  loadSavedUser() {
    try {
      const saved = localStorage.getItem(window.CONFIG.STORAGE_KEYS.GOOGLE_USER);
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      return null;
    }
  }

  saveUser(user) {
    this.user = user;
    if (user) {
      localStorage.setItem(window.CONFIG.STORAGE_KEYS.GOOGLE_USER, JSON.stringify(user));
    } else {
      localStorage.removeItem(window.CONFIG.STORAGE_KEYS.GOOGLE_USER);
    }
  }

  saveDriveToken(token, expiresInSec = 3500) {
    if (!token) return;
    this.accessToken = token;
    this.tokenExpiresAt = Date.now() + expiresInSec * 1000;
    sessionStorage.setItem('google_access_token', this.accessToken);
    sessionStorage.setItem('google_token_expires', this.tokenExpiresAt.toString());
  }

  clearDriveToken() {
    this.accessToken = null;
    this.tokenExpiresAt = 0;
    sessionStorage.removeItem('google_access_token');
    sessionStorage.removeItem('google_token_expires');
  }

  getMode() {
    return this.mode;
  }

  getUid() {
    return this.firebaseUser?.uid || null;
  }

  /**
   * Bind to Firebase Auth state changes (preferred persistent session)
   */
  initFirebaseAuth() {
    const fbAuth = window.Store?.getAuth?.();
    if (!fbAuth) return false;

    this.mode = 'firebase';
    if (this.firebaseUnsubscribe) {
      this.firebaseUnsubscribe();
    }

    this.firebaseUnsubscribe = fbAuth.onAuthStateChanged((fbUser) => {
      this.firebaseUser = fbUser || null;
      if (fbUser) {
        this.saveUser({
          id: fbUser.uid,
          name: fbUser.displayName,
          email: fbUser.email,
          picture: fbUser.photoURL
        });
      } else {
        this.clearDriveToken();
        this.saveUser(null);
      }
      this.notifyListeners();
    });

    return true;
  }

  /**
   * Initialize Google Identity Services (fallback / Drive token refresh)
   */
  initGis() {
    return new Promise((resolve) => {
      const clientId = window.CONFIG.GOOGLE_CLIENT_ID || localStorage.getItem(window.CONFIG.STORAGE_KEYS.CLIENT_ID);
      if (!clientId) {
        resolve(false);
        return;
      }

      if (typeof google === 'undefined' || !google.accounts || !google.accounts.oauth2) {
        resolve(false);
        return;
      }

      try {
        this.tokenClient = google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: window.CONFIG.SCOPES,
          callback: async (tokenResponse) => {
            if (tokenResponse && tokenResponse.access_token) {
              const expiresIn = parseInt(tokenResponse.expires_in, 10) || 3500;
              this.saveDriveToken(tokenResponse.access_token, expiresIn);
              if (this.mode !== 'firebase') {
                this.mode = 'gis';
                await this.fetchUserProfile();
              }
              this.notifyListeners();
            }
          },
          error_callback: (error) => {
            console.error('GIS Error:', error);
            window.App?.showToast('Google Sign-In failed or cancelled: ' + (error.message || error), 'error');
          }
        });
        resolve(true);
      } catch (err) {
        console.error('Failed to init GIS token client:', err);
        resolve(false);
      }
    });
  }

  async fetchUserProfile() {
    if (!this.accessToken) return null;
    try {
      const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${this.accessToken}` }
      });
      if (res.ok) {
        const profile = await res.json();
        this.saveUser({
          id: profile.sub,
          name: profile.name,
          email: profile.email,
          picture: profile.picture
        });
        return this.user;
      }
    } catch (e) {
      console.warn('Failed to fetch user profile:', e);
    }
    return null;
  }

  async signIn() {
    // Prefer Firebase Auth when initialized
    if (window.Store?.isReady?.()) {
      const fbAuth = window.Store.getAuth();
      const provider = new firebase.auth.GoogleAuthProvider();
      // Basic identity only (name/email/photo) — no Google Drive scope requested at sign-in.
      // Drive access is requested only on demand via ensureDriveToken() if you click a Drive action.
      provider.setCustomParameters({ prompt: 'select_account' });

      try {
        const result = await fbAuth.signInWithPopup(provider);
        window.App?.showToast(`Signed in as ${result.user?.displayName || result.user?.email}`, 'success');
      } catch (err) {
        console.error('Firebase Google Sign-In failed:', err);
        if (err.code === 'auth/popup-blocked') {
          await fbAuth.signInWithRedirect(provider);
        } else if (err.code !== 'auth/popup-closed-by-user' && err.code !== 'auth/cancelled-popup-request') {
          window.App?.showToast('Sign-in failed: ' + (err.message || err.code), 'error');
        }
      }
      return;
    }

    // Fallback: direct GIS OAuth if Firebase config isn't filled in yet
    const clientId = window.CONFIG.GOOGLE_CLIENT_ID || localStorage.getItem(window.CONFIG.STORAGE_KEYS.CLIENT_ID);
    if (!clientId) {
      window.App?.openSettingsModal(true);
      window.App?.showToast('Add your Firebase config in js/firebase-config.js (or a Google Client ID here) to sign in.', 'info');
      return;
    }

    if (!this.tokenClient) {
      const ok = await this.initGis();
      if (ok && this.tokenClient) {
        this.tokenClient.requestAccessToken({ prompt: 'consent' });
      } else {
        window.App?.showToast('Please verify your Google Client ID in settings.', 'warning');
      }
      return;
    }

    this.tokenClient.requestAccessToken({ prompt: '' });
  }

  /**
   * Ensure we have a valid short-lived Google Drive OAuth token.
   * Only needed when calling Google Drive API / Picker (not needed for Firestore or opening URLs).
   */
  async ensureDriveToken() {
    if (this.hasDriveAccess()) {
      return this.accessToken;
    }

    // Refresh via Firebase re-authentication if signed into Firebase
    if (this.mode === 'firebase' && this.firebaseUser && window.Store?.isReady?.()) {
      const provider = new firebase.auth.GoogleAuthProvider();
      provider.addScope(window.CONFIG.DRIVE_SCOPE);
      if (this.firebaseUser.email) {
        provider.setCustomParameters({ login_hint: this.firebaseUser.email });
      }
      try {
        const result = await this.firebaseUser.reauthenticateWithPopup(provider);
        const token = result?.credential?.accessToken;
        if (token) {
          this.saveDriveToken(token, 3500);
          this.notifyListeners();
          return token;
        }
      } catch (err) {
        console.warn('Could not refresh Google Drive token:', err);
        throw new Error('Google Drive session expired — please reconnect Drive access.');
      }
    }

    // Fallback: prompt via GIS if configured
    if (this.tokenClient) {
      return new Promise((resolve, reject) => {
        const prev = this.tokenClient.callback;
        this.tokenClient.callback = (resp) => {
          this.tokenClient.callback = prev;
          if (resp && resp.access_token) {
            this.saveDriveToken(resp.access_token, parseInt(resp.expires_in, 10) || 3500);
            this.notifyListeners();
            resolve(resp.access_token);
          } else {
            reject(new Error('Drive authorization cancelled.'));
          }
        };
        this.tokenClient.requestAccessToken({ prompt: '' });
      });
    }

    throw new Error('Please sign in with Google to access Google Drive API.');
  }

  async signOut() {
    window.Store?.stopSubscriptions?.();

    if (this.accessToken && typeof google !== 'undefined' && google.accounts?.oauth2) {
      try {
        google.accounts.oauth2.revoke(this.accessToken, () => {});
      } catch (e) {
        console.warn(e);
      }
    }
    this.clearDriveToken();

    if (window.Store?.isReady?.() && this.firebaseUser) {
      try {
        await window.Store.getAuth().signOut();
      } catch (e) {
        console.warn(e);
      }
    }

    this.firebaseUser = null;
    this.saveUser(null);
    this.notifyListeners();
    window.App?.showToast('Signed out.', 'info');
  }

  isSignedIn() {
    if (this.mode === 'firebase') {
      return !!this.firebaseUser;
    }
    return this.hasDriveAccess();
  }

  hasDriveAccess() {
    return !!(this.accessToken && Date.now() < this.tokenExpiresAt);
  }

  getAccessToken() {
    return this.hasDriveAccess() ? this.accessToken : null;
  }

  getUser() {
    return this.user;
  }

  onAuthChange(callback) {
    this.listeners.push(callback);
  }

  notifyListeners() {
    const signedIn = this.isSignedIn();
    const user = this.getUser();
    for (const cb of this.listeners) {
      try {
        cb({ signedIn, user, mode: this.mode, hasDrive: this.hasDriveAccess() });
      } catch (e) {
        console.error(e);
      }
    }
    window.dispatchEvent(new CustomEvent('auth-changed', {
      detail: { signedIn, user, mode: this.mode, hasDrive: this.hasDriveAccess() }
    }));
  }
}

window.Auth = new AuthManager();
