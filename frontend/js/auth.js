// ==============================================================================
// LMS BIMBEL ARTHA BALIKPAPAN - AUTH STATE MANAGER
// ==============================================================================

const Auth = {
  getToken() {
    return sessionStorage.getItem('artha_token') || localStorage.getItem('artha_token');
  },

  getUser() {
    const raw = sessionStorage.getItem('artha_user') || localStorage.getItem('artha_user');
    return raw ? JSON.parse(raw) : null;
  },

  setUser(user, token) {
    sessionStorage.setItem('artha_user', JSON.stringify(user));
    sessionStorage.setItem('artha_token', token);
    localStorage.setItem('artha_user', JSON.stringify(user));
    localStorage.setItem('artha_token', token);
  },

  clearUser() {
    sessionStorage.removeItem('artha_user');
    sessionStorage.removeItem('artha_token');
    localStorage.removeItem('artha_user');
    localStorage.removeItem('artha_token');
  },

  isLoggedIn() {
    return !!this.getUser() && !!this.getToken();
  }
};

if (typeof window !== 'undefined') {
  window.Auth = Auth;
}

