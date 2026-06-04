// main.js — აპლიკაციის მთავარი წერტილი
// ახდენს აპის ინიციალიზაციას, ივენთების მიბმას და მოდულების დაკავშირებას

(function initApp() {
  // ── INIT ───────────────────────────────────
  Auth.init();
  UI.initTheme();
  UI.initAuthTabs();
  UI.initOptionGroup('player-count-opts');
  UI.initOptionGroup('difficulty-opts');

  // სწორი საწყისი ეკრანის ჩვენება
  if (Auth.isLoggedIn()) {
    const user = Auth.getUser();
    UI.updateUserBadge(user);
    UI.showScreen('menu');
    connectSocket();
  } else {
    UI.showScreen('auth');
  }

  function connectSocket() {
    const token = Auth.getToken();
    if (!token) return;
    SocketManager.connect(token);
    bindSocketEvents();
  }

  // ════════════════════════════════════════════
  // AUTH EVENTS (ავტორიზაცია)
  // ════════════════════════════════════════════

  document.getElementById('btn-login').addEventListener('click', async () => {
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;
    if (!username || !password) { UI.toast('შეავსე ყველა ველი', 'error'); return; }
    UI.setLoading('btn-login', true);
    try {
      await Auth.login(username, password);
      UI.updateUserBadge(Auth.getUser());
      UI.showScreen('menu');
      connectSocket();
      UI.toast(`მოგესალმები, ${Auth.getUser().username}! ⚔️`, 'success');
    } catch (e) {
      UI.toast(e.message, 'error');
    } finally {
      UI.setLoading('btn-login', false);
    }
  });

  document.getElementById('login-password').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') document.getElementById('btn-login').click();
  });

  document.getElementById('btn-register').addEventListener('click', async () => {
    const username = document.getElementById('reg-username').value.trim();
    const password = document.getElementById('reg-password').value;
    const avatar = UI.getSelectedAvatar();
    if (!username || !password) { UI.toast('შეავსე ყველა ველი', 'error'); return; }
    UI.setLoading('btn-register', true);
    try {
      await Auth.register(username, password, avatar);
      UI.updateUserBadge(Auth.getUser());
      UI.showScreen('menu');
      connectSocket();
      UI.toast(`კეთილი იყოს შენი მობრძანება, ${Auth.getUser().username}! 🚀`, 'success');
    } catch (e) {
      UI.toast(e.message, 'error');
    } finally {
      UI.setLoading('btn-register', false);
    }
  });

  document.getElementById('reg-password').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') document.getElementById('btn-register').click();
  });

  document.getElementById('btn-logout').addEventListener('click', () => {
    Auth.logout();
    UI.showScreen('auth');
    UI.toast('სისტემიდან გამოხვედი. მალე დაბრუნდი! 👋', 'info');
  });

  // ════════════════════════════════════════════
  // THEME (თემა)
  // ════════════════════════════════════════════

  document.getElementById('themeToggle').addEventListener('click', UI.toggleTheme);

  // ════════════════════════════════════════════
  // MAIN MENU (მთავარი მენიუ)
  // ════════════════════════════════════════════

  document.getElementById('btn-create-room').addEventListener('click', () => {
    UI.showScreen('create-room');
  });

  document.getElementById('btn-join-room').addEventListener('click', () => {
    UI.showScreen('join-room');
  });

  document.getElementById('btn-leaderboard').addEventListener('click', async () => {
    UI.showScreen('leaderboard');
    try {
      const res = await fetch('/leaderboard');
      const data = await res.json();
      UI.renderLeaderboard(data.leaderboard || []);
    } catch {
      document.getElementById('leaderboard-list').innerHTML =
        '<div class="loading-spinner">ლიდერბორდის ჩატვირთვა ვერ მოხერხდა</div>';
    }
  });

  document.getElementById('btn-profile').addEventListener('click', async () => {
    UI.showScreen('profile');
    await Auth.refreshProfile();
    UI.renderProfile(Auth.getUser());
    UI.updateUserBadge(Auth.getUser());
  });

  document.getElementById('btn-solo').addEventListener('click', () => {
    UI.showScreen('solo');
    document.getElementById('solo-difficulty-select').style.display = 'flex';
    document.getElementById('solo-answer-area').classList.add('hidden');
  });

  // ════════════════════════════════════════════
  // CREATE ROOM (ოთახის შექმნა)
  // ════════════════════════════════════════════

  document.getElementById('back-from-create').addEventListener('click', () => UI.showScreen('menu'));

  document.getElementById('btn-do-create').addEventListener('click', async () => {
    const maxPlayers = UI.getOptionValue('player-count-opts') || 2;
    const difficulty = UI.getOptionValue('difficulty-opts') || 'beginner';
    UI.setLoading('btn-do-create', true);
    try {
      const room = await Room.create(maxPlayers, difficulty);
      Room.enterLobby(room);
    } catch (e) {
      UI.toast(e.message, 'error');
    } finally {
      UI.setLoading('btn-do-create', false);
    }
  });

  // ════════════════════════════════════════════
  // JOIN ROOM (ოთახში შესვლა)
  // ════════════════════════════════════════════

  document.getElementById('back-from-join').addEventListener('click', () => UI.showScreen('menu'));

  document.getElementById('btn-do-join').addEventListener('click', async () => {
    const code = document.getElementById('join-code-input').value.trim().toUpperCase();
    if (!code) { UI.toast('შეიყვანე ოთახის კოდი', 'error'); return; }
    UI.setLoading('btn-do-join', true);
    try {
      const room = await Room.join(code);
      Room.enterLobby(room);
    } catch (e) {
      UI.toast(e.message, 'error');
    } finally {
      UI.setLoading('btn-do-join', false);
    }
  });

  document.getElementById('join-code-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') document.getElementById('btn-do-join').click();
  });

  // ════════════════════════════════════════════
  // LOBBY (ლობი)
  // ════════════════════════════════════════════

  document.getElementById('back-from-lobby').addEventListener('click', () => {
    Room.leave();
    UI.showScreen('menu');
  });

  document.getElementById('btn-copy-code').addEventListener('click', () => Room.copyCode());

  document.getElementById('btn-ready').addEventListener('click', () => Room.toggleReady());

  document.getElementById('btn-start-game').addEventListener('click', () => {
    Room.startGame();
    UI.toast('ბრძოლა იწყება...', 'info', 2000);
  });

  // ════════════════════════════════════════════
  // GAME — MULTIPLAYER (მულტიპლეიერი)
  // ════════════════════════════════════════════

  // ტექსტური პასუხის გაგზავნა
  document.getElementById('btn-submit-answer').addEventListener('click', () => {
    const input = document.getElementById('answer-input');
    const answer = input.value.trim();
    if (!answer) return;
    Game.submitAnswer(answer);
  });

  document.getElementById('answer-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const val = e.target.value.trim();
      if (val) Game.submitAnswer(val);
    }
  });

  document.getElementById('answer-input').addEventListener('input', () => {
    Game.onAnswerInputChange();
  });

  // არჩევანის ღილაკები (დელეგირებით)
  document.getElementById('answer-options').addEventListener('click', (e) => {
    if (e.target.classList.contains('option-choice')) {
      const answer = e.target.dataset.answer;
      Game.submitAnswer(answer);
    }
  });

  // ════════════════════════════════════════════
  // GAME — SOLO (სოლო თამაში)
  // ════════════════════════════════════════════

  document.getElementById('back-from-solo').addEventListener('click', () => {
    UI.showScreen('menu');
  });

  // სირთულის ღილაკები
  document.getElementById('solo-difficulty-select').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-diff]');
    if (!btn) return;
    const diff = btn.dataset.diff;
    Game.startSolo(diff);
  });

  document.getElementById('solo-btn-submit').addEventListener('click', () => {
    const input = document.getElementById('solo-answer-input');
    const val = input.value.trim();
    if (!val) return;
    Game.submitSoloAnswer(val);
  });

  document.getElementById('solo-answer-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const val = e.target.value.trim();
      if (val) Game.submitSoloAnswer(val);
    }
  });

  document.getElementById('solo-answer-options').addEventListener('click', (e) => {
    if (e.target.classList.contains('option-choice')) {
      Game.submitSoloAnswer(e.target.dataset.answer);
    }
  });

  // ════════════════════════════════════════════
  // GAME OVER (თამაშის დასასრული)
  // ════════════════════════════════════════════

  document.getElementById('btn-back-menu').addEventListener('click', () => {
    Game.reset();
    UI.showScreen('menu');
  });

  document.getElementById('btn-play-again').addEventListener('click', () => {
    const room = Room.getRoom();
    if (room) {
      Game.reset();
      Room.enterLobby(room);
    } else {
      UI.showScreen('menu');
    }
  });

  // ════════════════════════════════════════════
  // BACK BUTTONS (უკან დაბრუნების ღილაკები)
  // ════════════════════════════════════════════

  document.getElementById('back-from-leaderboard').addEventListener('click', () => UI.showScreen('menu'));
  document.getElementById('back-from-profile').addEventListener('click', () => UI.showScreen('menu'));

  // ════════════════════════════════════════════
  // SOCKET EVENTS (სოკეტის ივენთები)
  // ════════════════════════════════════════════

  function bindSocketEvents() {
    SocketManager.on('room-updated', ({ room }) => {
      Room.updateRoom(room);
    });

    SocketManager.on('player-left', ({ username }) => {
      UI.toast(`${username}-მა დატოვა ოთახი`, 'info');
    });

    SocketManager.on('player-typing', ({ username, isTyping }) => {
      const currentScreen = document.querySelector('.screen.active');
      const isLobby = currentScreen?.id === 'screen-lobby';
      const isGame = currentScreen?.id === 'screen-game';
      if (isLobby) UI.showTyping(username, isTyping, true);
      if (isGame) UI.showTyping(username, isTyping, false);
    });

    SocketManager.on('game-started', ({ room }) => {
      Room.updateRoom(room);
      UI.renderGameScores(room.players);
      UI.showScreen('game');
      UI.toast('⚔️ ბრძოლა დაიწყო!', 'success', 2000);
    });

    SocketManager.on('next-question', ({ question, index, total }) => {
      Game.startRound(question, index, total);
    });

    SocketManager.on('answer-result', (data) => {
      Game.handleAnswerResult(data);
    });

    SocketManager.on('correct-answer', (data) => {
      Game.handleCorrectAnswer(data);
    });

    SocketManager.on('update-score', (data) => {
      Game.handleScoreUpdate(data);
    });

    SocketManager.on('time-up', (data) => {
      Game.handleTimeUp(data);
    });

    SocketManager.on('game-end', (data) => {
      Game.handleGameEnd(data);
    });

    SocketManager.on('already-answered', () => {
      UI.toast('შენ უკვე გაეცი პასუხი!', 'info');
    });

    SocketManager.on('error', ({ message }) => {
      UI.toast(message, 'error');
    });

    SocketManager.on('socket:disconnected', () => {
      UI.toast('კავშირი გაწყდა. მიმდინარეობს ხელახლა დაკავშირება...', 'error');
    });

    SocketManager.on('socket:connected', () => {
      // ხელახლა შესვლა ოთახში, თუ ის უკვე არსებობდა
      const room = Room.getRoom();
      if (room) {
        SocketManager.send('join-room', { roomCode: room.code });
      }
    });
  }

})();