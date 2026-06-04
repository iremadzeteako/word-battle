// ui.js — DOM rendering & UI updates module
// All DOM manipulation lives here

const UI = (() => {
  // ── SCREEN ROUTING ─────────────────────────
  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => {
      s.classList.remove('active');
    });
    const target = document.getElementById(`screen-${id}`);
    if (target) {
      target.classList.add('active');
    }
  }

  // ── TOAST ───────────────────────────────────
  let toastTimer = null;
  function toast(msg, type = 'info', duration = 3000) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.className = `toast ${type}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.add('hidden');
    }, duration);
  }

  // ── THEME ───────────────────────────────────
  function initTheme() {
    const saved = localStorage.getItem('wb_theme') || 'dark';
    setTheme(saved);
  }

  function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('wb_theme', theme);
    const icon = document.querySelector('.theme-icon');
    if (icon) icon.textContent = theme === 'dark' ? '🌙' : '☀️';
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    setTheme(current === 'dark' ? 'light' : 'dark');
  }

  // ── USER BADGE ──────────────────────────────
  function updateUserBadge(user) {
    const avatar = document.getElementById('badge-avatar');
    const name = document.getElementById('badge-username');
    const level = document.getElementById('badge-level');
    if (avatar) avatar.textContent = user.avatar;
    if (name) name.textContent = user.username;
    if (level) level.textContent = `დონე ${user.level} · ${user.xp} XP`;
  }

  // ── AUTH FORMS ──────────────────────────────
  function initAuthTabs() {
    const tabs = document.querySelectorAll('.tab-btn');
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const formId = tab.dataset.tab;
        document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
        document.getElementById(`form-${formId}`)?.classList.add('active');
      });
    });

    // Switch links
    document.querySelectorAll('[data-switch]').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const target = link.dataset.switch;
        tabs.forEach(t => t.classList.remove('active'));
        tabs.forEach(t => { if (t.dataset.tab === target) t.classList.add('active'); });
        document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
        document.getElementById(`form-${target}`)?.classList.add('active');
      });
    });

    // Avatar picker
    document.querySelectorAll('.avatar-opt').forEach(opt => {
      opt.addEventListener('click', () => {
        document.querySelectorAll('.avatar-opt').forEach(o => o.classList.remove('selected'));
        opt.classList.add('selected');
      });
    });
  }

  function getSelectedAvatar() {
    const sel = document.querySelector('.avatar-opt.selected');
    return sel ? sel.dataset.avatar : '🎮';
  }

  // ── OPTION GROUPS ───────────────────────────
  function initOptionGroup(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.querySelectorAll('.opt-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('.opt-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
      });
    });
  }

  function getOptionValue(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return null;
    const sel = container.querySelector('.opt-btn.selected');
    return sel ? sel.dataset.value : null;
  }

  // ── LOBBY ───────────────────────────────────
  function renderLobby(room, currentUserId) {
    document.getElementById('lobby-room-code').textContent = room.code;
    
    // ლოკალიზებული სირთულის ბეიჯები
    const diffBadge = document.getElementById('lobby-difficulty-badge');
    if (diffBadge) {
      diffBadge.textContent =
        room.difficulty === 'beginner' ? '🟢 დაწყებითი' :
        room.difficulty === 'intermediate' ? '🟡 საშუალო' : '🔴 მაღალი';
    }

    document.getElementById('lobby-player-count').textContent =
      `${room.players.length}/${room.maxPlayers} მოთამაშე`;

    const grid = document.getElementById('lobby-players');
    if (!grid) return;
    grid.innerHTML = '';

    // Render filled slots
    room.players.forEach(p => {
      const isHost = p.id === room.hostId;
      const div = document.createElement('div');
      div.className = `player-slot ${p.ready ? 'ready' : ''} ${isHost ? 'host' : ''}`;
      div.innerHTML = `
        <span class="slot-avatar">${p.avatar}</span>
        <div class="slot-info">
          <div class="slot-name">${escapeHtml(p.username)}${isHost ? ' 👑' : ''}</div>
          <div class="slot-status">${p.id === currentUserId ? 'შენ' : 'ონლაინ'}</div>
          <div class="slot-ready">${p.ready ? '✓ მზად არის' : ''}</div>
        </div>
      `;
      grid.appendChild(div);
    });

    // Empty slots
    for (let i = room.players.length; i < room.maxPlayers; i++) {
      const div = document.createElement('div');
      div.className = 'player-slot empty';
      div.innerHTML = '<span style="font-size:0.9rem;font-family:var(--font-geo);color:var(--text-muted)">ველოდებით...</span>';
      grid.appendChild(div);
    }

    // Show/hide start button
    const startBtn = document.getElementById('btn-start-game');
    if (startBtn) {
      if (room.hostId === currentUserId) {
        startBtn.classList.remove('hidden');
      } else {
        startBtn.classList.add('hidden');
      }
    }
  }

  // ── GAME SCORES ─────────────────────────────
  function renderGameScores(players) {
    const container = document.getElementById('game-scores');
    if (!container) return;
    const maxScore = Math.max(...players.map(p => p.score));
    container.innerHTML = players.map(p => `
      <div class="score-card ${p.score === maxScore && p.score > 0 ? 'leading' : ''}">
        <span class="score-avatar">${p.avatar}</span>
        <div class="score-info">
          <div class="score-name">${escapeHtml(p.username)}</div>
          <div class="score-pts" id="score-pts-${p.id}">${p.score}</div>
        </div>
      </div>
    `).join('');
  }

  function pulseScore(playerId) {
    const el = document.getElementById(`score-pts-${playerId}`);
    if (el) {
      el.classList.remove('pulse');
      void el.offsetWidth;
      el.classList.add('pulse');
    }
  }

  // ── QUESTION ────────────────────────────────
  function renderQuestion(question) {
    const typeEl = document.getElementById('q-type-badge');
    const textEl = document.getElementById('q-text');
    const optionsEl = document.getElementById('answer-options');
    const inputWrap = document.getElementById('answer-input-wrap');
    const input = document.getElementById('answer-input');

    if (typeEl) typeEl.textContent = question.type === 'preposition' ? 'წინდებული (PREPOSITION)' : 'თარგმანი (TRANSLATION)';
    if (textEl) textEl.textContent = question.question;

    // Card reset
    const card = document.getElementById('question-card');
    if (card) { card.classList.remove('correct', 'wrong'); }

    if (question.type === 'preposition' && question.options) {
      optionsEl?.classList.remove('hidden');
      inputWrap?.classList.add('hidden');
      optionsEl.innerHTML = question.options.map(opt =>
        `<button class="option-choice" data-answer="${opt}">${opt}</button>`
      ).join('');
    } else {
      optionsEl?.classList.add('hidden');
      inputWrap?.classList.remove('hidden');
      if (input) { input.value = ''; input.focus(); }
    }

    // Hide result banner
    const banner = document.getElementById('result-banner');
    if (banner) { banner.classList.add('hidden'); banner.className = 'result-banner hidden'; }
  }

  function renderSoloQuestion(question) {
    const typeEl = document.getElementById('solo-q-type-badge');
    const textEl = document.getElementById('solo-q-text');
    const optionsEl = document.getElementById('solo-answer-options');
    const inputWrap = document.getElementById('solo-answer-input-wrap');
    const input = document.getElementById('solo-answer-input');

    if (typeEl) typeEl.textContent = question.type === 'preposition' ? 'წინდებული (PREPOSITION)' : 'თარგმანი (TRANSLATION)';
    if (textEl) textEl.textContent = question.question;

    const card = document.getElementById('solo-question-card');
    if (card) card.classList.remove('correct', 'wrong');

    const banner = document.getElementById('solo-result-banner');
    if (banner) { banner.classList.add('hidden'); }

    if (question.type === 'preposition' && question.options) {
      optionsEl?.classList.remove('hidden');
      inputWrap?.classList.add('hidden');
      optionsEl.innerHTML = question.options.map(opt =>
        `<button class="option-choice" data-answer="${opt}">${opt}</button>`
      ).join('');
    } else {
      optionsEl?.classList.add('hidden');
      inputWrap?.classList.remove('hidden');
      if (input) { input.value = ''; input.focus(); }
    }
  }

  // ── RESULT BANNER ───────────────────────────
  function showResult(correct, pointsOrAnswer, isMultiplayer = true) {
    const prefix = isMultiplayer ? '' : 'solo-';
    const banner = document.getElementById(`${prefix}result-banner`);
    const icon = document.getElementById(`${prefix}result-icon`);
    const text = document.getElementById(`${prefix}result-text`);
    const card = document.getElementById(`${prefix}question-card`);

    if (!banner) return;

    if (correct) {
      banner.className = `result-banner correct-result`;
      if (icon) icon.textContent = '✓';
      if (text) text.textContent = `სწორია! +${pointsOrAnswer} ქულა`;
      card?.classList.add('correct');
    } else {
      banner.className = `result-banner wrong-result`;
      if (icon) icon.textContent = '✗';
      if (text) text.textContent = `არასწორია! პასუხი: ${pointsOrAnswer}`;
      card?.classList.add('wrong');
    }
  }

  // ── TIMER ───────────────────────────────────
  function updateTimer(seconds, maxSeconds, prefix = '') {
    const num = document.getElementById(`${prefix}timer-number`);
    const circle = document.getElementById(`${prefix}timer-circle`);
    if (!num || !circle) return;

    num.textContent = Math.ceil(seconds);
    const circumference = 276.46;
    const progress = seconds / maxSeconds;
    circle.style.strokeDashoffset = circumference * (1 - progress);

    circle.classList.remove('warning', 'danger');
    if (seconds <= 5) circle.classList.add('danger');
    else if (seconds <= 8) circle.classList.add('warning');
  }

  // ── GAME OVER ───────────────────────────────
  function renderGameOver(players, winner) {
    const sorted = [...players].sort((a, b) => b.score - a.score);

    const winnerNameEl = document.getElementById('winner-name');
    const winnerTitleEl = document.getElementById('winner-title');
    
    if (winnerNameEl) winnerNameEl.textContent = winner ? winner.username : 'ფრე!';
    if (winnerTitleEl) winnerTitleEl.textContent = winner ? 'გამარჯვება!' : 'ფრე!';

    const medals = ['🥇', '🥈', '🥉'];
    const finalScoresEl = document.getElementById('final-scores');
    if (finalScoresEl) {
      finalScoresEl.innerHTML = sorted.map((p, i) => `
        <div class="final-score-row">
          <span class="final-rank">${medals[i] || `#${i + 1}`}</span>
          <span class="final-avatar">${p.avatar}</span>
          <span class="final-name">${escapeHtml(p.username)}</span>
          <span class="final-pts">${p.score} ქულა</span>
        </div>
      `).join('');
    }
  }

  // ── LEADERBOARD ─────────────────────────────
  function renderLeaderboard(data) {
    const container = document.getElementById('leaderboard-list');
    if (!container) return;
    if (!data.length) {
      container.innerHTML = '<div class="loading-spinner">ლიდერბორდი ცარიელია — იყავი პირველი!</div>';
      return;
    }
    const medals = ['🥇', '🥈', '🥉'];
    container.innerHTML = data.map((u, i) => `
      <div class="lb-row rank-${i + 1}">
        <span class="lb-rank">${medals[i] || i + 1}</span>
        <span class="lb-avatar">${u.avatar}</span>
        <div style="flex:1">
          <div class="lb-name">${escapeHtml(u.username)}</div>
          <div class="lb-level">დონე ${u.level}</div>
        </div>
        <span class="lb-xp">${u.xp} XP</span>
      </div>
    `).join('');
  }

  // ── PROFILE ─────────────────────────────────
  function renderProfile(user) {
    document.getElementById('profile-avatar').textContent = user.avatar;
    document.getElementById('profile-name').textContent = user.username;
    document.getElementById('profile-level').textContent = `დონე ${user.level}`;
    document.getElementById('xp-label').textContent = `${user.xp} XP`;

    const xpProgress = Math.min(100, (user.xp % 500) / 5);
    const xpBar = document.getElementById('xp-bar');
    if (xpBar) xpBar.style.width = `${xpProgress}%`;

    document.getElementById('stat-wins').textContent = user.stats.gamesWon;
    document.getElementById('stat-games').textContent = user.stats.gamesPlayed;
    
    const accuracy = user.stats.totalAnswers
      ? Math.round(user.stats.correctAnswers / user.stats.totalAnswers * 100)
      : user.stats.correctAnswers > 0 ? 100 : 0;
    document.getElementById('stat-accuracy').textContent = `${accuracy}%`;
    document.getElementById('stat-words').textContent = user.stats.wordsLearned || user.stats.correctAnswers;
  }

  // ── CONFETTI ────────────────────────────────
  function launchConfetti() {
    const container = document.getElementById('confetti-container');
    if (!container) return;
    const colors = ['#6c63ff', '#ff4081', '#00e5ff', '#ffd700', '#00e676', '#ff6b6b', '#4ecdc4'];
    for (let i = 0; i < 120; i++) {
      const piece = document.createElement('div');
      piece.className = 'confetti-piece';
      piece.style.left = Math.random() * 100 + 'vw';
      piece.style.background = colors[Math.floor(Math.random() * colors.length)];
      piece.style.width = (Math.random() * 8 + 6) + 'px';
      piece.style.height = (Math.random() * 10 + 8) + 'px';
      piece.style.animationDuration = (Math.random() * 2 + 2) + 's';
      piece.style.animationDelay = (Math.random() * 1.5) + 's';
      container.appendChild(piece);
    }
    setTimeout(() => { container.innerHTML = ''; }, 5000);
  }

  // ── TYPING INDICATOR ────────────────────────
  function showTyping(username, isTyping, inLobby = false) {
    const area = document.getElementById(inLobby ? 'typing-area' : 'game-typing');
    const text = document.getElementById(inLobby ? 'typing-text' : 'game-typing-text');
    if (!area) return;
    if (isTyping) {
      area.style.display = '';
      area.classList.remove('hidden');
      if (text) text.textContent = `${username} ბეჭდავს...`;
    } else {
      area.style.display = 'none';
      area.classList.add('hidden');
    }
  }

  // ── PROGRESS ────────────────────────────────
  function updateProgress(current, total, prefix = '') {
    const el = document.getElementById(prefix ? `${prefix}-progress` : 'question-progress');
    if (el) el.textContent = `კითხვა ${current + 1}/${total}`;
  }

  // ── UTILITY ─────────────────────────────────
  function escapeHtml(str) {
    return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  function setLoading(btnId, loading) {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    btn.disabled = loading;
    if (loading) btn.style.opacity = '0.7';
    else btn.style.opacity = '';
  }

  return {
    showScreen, toast, initTheme, setTheme, toggleTheme,
    updateUserBadge, initAuthTabs, getSelectedAvatar,
    initOptionGroup, getOptionValue,
    renderLobby, renderGameScores, pulseScore,
    renderQuestion, renderSoloQuestion, showResult,
    updateTimer, renderGameOver, renderLeaderboard,
    renderProfile, launchConfetti, showTyping,
    updateProgress, setLoading, escapeHtml
  };
})();