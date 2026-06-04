// auth.js — Authentication module
// Handles register, login, token storage, user state

const Auth = (() => {
  let currentUser = null;
  let token = null;

  function init() {
    token = localStorage.getItem('wb_token');
    const savedUser = localStorage.getItem('wb_user');
    if (savedUser) {
      try { currentUser = JSON.parse(savedUser); } catch {}
    }
  }

  // რეგისტრაციის სიმულაცია სერვერის გარეშე
  async function register(username, password, avatar) {
    if (!username || !password) {
      throw new Error("გთხოვთ შეავსოთ ყველა ველი!");
    }
    
    const fakeUser = {
      username: username,
      avatar: avatar || '🎮',
      lvl: 1,
      xp: 0,
      games: 0,
      accuracy: 0,
      words: 0
    };
    
    const fakeToken = "mock_token_" + Date.now();
    
    _saveSession(fakeUser, fakeToken);
    return { success: true, user: fakeUser, token: fakeToken };
  }

  // ლოგინის სიმულაცია სერვერის გარეშე
  async function login(username, password) {
    if (!username || !password) {
      throw new Error("შეიყვანეთ მომხმარებლის სახელი და პაროლი!");
    }

    const fakeUser = {
      username: username,
      avatar: '🎮',
      lvl: 1,
      xp: 0,
      games: 0,
      accuracy: 0,
      words: 0
    };
    
    const fakeToken = "mock_token_" + Date.now();
    
    _saveSession(fakeUser, fakeToken);
    return { success: true, user: fakeUser, token: fakeToken };
  }

  function logout() {
    currentUser = null;
    token = null;
    localStorage.removeItem('wb_token');
    localStorage.removeItem('wb_user');
    if (typeof SocketManager !== 'undefined') {
      SocketManager.disconnect();
    }
  }

  function _saveSession(user, t) {
    currentUser = user;
    token = t;
    localStorage.setItem('wb_token', t);
    localStorage.setItem('wb_user', JSON.stringify(user));
  }

  function getUser() { return currentUser; }
  function getToken() { return token; }
  function isLoggedIn() { return !!token && !!currentUser; }

  async function refreshProfile() {
    // ლოკალურ რეჟიმში პროფილის განახლება უბრალოდ LocalStorage-დან წაიკითხავს
    const savedUser = localStorage.getItem('wb_user');
    if (savedUser) {
      currentUser = JSON.parse(savedUser);
    }
  }

  return { init, register, login, logout, getUser, getToken, isLoggedIn, refreshProfile };
})();