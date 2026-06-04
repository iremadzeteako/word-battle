// game.js — Game mechanics module
// Handles multiplayer and solo game logic, timers, answers

const Game = (() => {
  // ── MULTIPLAYER STATE ──────────────────────
  let currentQuestion = null;
  let timerInterval = null;
  let timeRemaining = 15;
  let questionTotal = 10;
  let questionIndex = 0;
  let answered = false;
  let typingTimer = null;

  // ── SOLO STATE ─────────────────────────────
  let soloQuestions = [];
  let soloIndex = 0;
  let soloCorrect = 0;
  let soloWrong = 0;
  let soloStreak = 0;
  let soloTimerInterval = null;
  let soloTimeRemaining = 15;
  let soloAnswered = false;
  let soloDifficulty = 'beginner';

  // ══════════════════════════════════════════
  // MULTIPLAYER
  // ══════════════════════════════════════════

  function startRound(question, index, total) {
    currentQuestion = question;
    questionIndex = index;
    questionTotal = total || questionTotal;
    answered = false;

    UI.renderQuestion(question);
    UI.updateProgress(index, questionTotal);
    UI.renderGameScores(Room.getRoom()?.players || []);

    const maxSeconds = (question.timeLimit || 12000) / 1000;
    timeRemaining = maxSeconds;
    startTimer(maxSeconds);
  }

  function startTimer(maxSeconds) {
    clearInterval(timerInterval);
    timeRemaining = maxSeconds;
    UI.updateTimer(timeRemaining, maxSeconds);

    timerInterval = setInterval(() => {
      timeRemaining -= 0.1;
      if (timeRemaining <= 0) {
        timeRemaining = 0;
        clearInterval(timerInterval);
        UI.updateTimer(0, maxSeconds);
      } else {
        UI.updateTimer(timeRemaining, maxSeconds);
      }
    }, 100);
  }

  function stopTimer() {
    clearInterval(timerInterval);
  }

  function submitAnswer(answer) {
    if (answered || !currentQuestion) return;
    answered = true;
    stopTimer();

    const roomCode = Room.getCode();
    if (!roomCode) return;

    if (typeof SocketManager !== 'undefined' && SocketManager.isConnected()) {
      SocketManager.send('send-answer', {
        roomCode,
        answer,
        timeRemaining: Math.max(0, timeRemaining * 1000)
      });
    }

    disableAnswerInputs();
  }

  function handleAnswerResult({ isCorrect, points, correctAnswer }) {
    UI.showResult(isCorrect, isCorrect ? points : correctAnswer, true);
  }

  function handleCorrectAnswer({ playerId, username, points }) {
    const room = Room.getRoom();
    if (room) {
      const player = room.players.find(p => p.id === playerId);
      if (player) UI.pulseScore(playerId);
    }
    if (Auth.getUser()?.id !== playerId) {
      UI.toast(`${username}-მა სწორად უპასუხა! +${points}`, 'info');
    }
  }

  function handleScoreUpdate({ players }) {
    if (Room.getRoom()) {
      Room.getRoom().players = players;
    }
    UI.renderGameScores(players);
  }

  function handleTimeUp({ correctAnswer }) {
    stopTimer();
    answered = true;
    disableAnswerInputs();
    UI.toast(`⏱️ დრო ამოიწურა! სწორი პასუხი: ${correctAnswer}`, 'error', 2000);
    const card = document.getElementById('question-card');
    if (card) card.classList.add('wrong');
  }

  function handleGameEnd({ players, winner }) {
    stopTimer();
    UI.renderGameOver(players, winner);
    UI.showScreen('gameover');
    const user = Auth.getUser();
    if (winner && winner.id === user?.id) {
      UI.launchConfetti();
      UI.toast('🏆 შენ გაიმარჯვე!', 'success', 5000);
    } else {
      UI.toast(`🏆 გაიმარჯვა: ${winner?.username || 'არავინ'}!`, 'info', 4000);
    }
  }

  function disableAnswerInputs(isMulti = true) {
    const input = document.getElementById('answer-input');
    const btn = document.getElementById('btn-submit-answer');
    if (input) input.disabled = true;
    if (btn) btn.disabled = true;
    document.querySelectorAll('#answer-options .option-choice').forEach(b => b.disabled = true);
  }

  function enableAnswerInputs() {
    const input = document.getElementById('answer-input');
    const btn = document.getElementById('btn-submit-answer');
    if (input) { input.disabled = false; input.value = ''; }
    if (btn) btn.disabled = false;
    document.querySelectorAll('#answer-options .option-choice').forEach(b => b.disabled = false);
  }

  function onAnswerInputChange() {
    clearTimeout(typingTimer);
    const roomCode = Room.getCode();
    if (!roomCode) return;
    if (typeof SocketManager !== 'undefined' && SocketManager.isConnected()) {
      SocketManager.send('typing-indicator', { roomCode, isTyping: true });
      typingTimer = setTimeout(() => {
        SocketManager.send('typing-indicator', { roomCode, isTyping: false });
      }, 1500);
    }
  }

  function reset() {
    stopTimer();
    currentQuestion = null;
    answered = false;
    questionIndex = 0;
    enableAnswerInputs();
  }

  // ══════════════════════════════════════════
  // SOLO MODE (სოლო რეჟიმი)
  // ══════════════════════════════════════════

  async function startSolo(difficulty) {
    soloDifficulty = difficulty;
    soloCorrect = 0;
    soloWrong = 0;
    soloStreak = 0;
    soloIndex = 0;

    // ვცდილობთ ბექენდიდან წამოღებას, თუ არადა პირდაპირ ლოკალურ კითხვებზე გადადის
    try {
      const res = await fetch(`/room/solo-questions?difficulty=${difficulty}`, {
        headers: { 'Authorization': `Bearer ${Auth.getToken()}` }
      });
      if (!res.ok) throw new Error('fallback');
      const data = await res.json();
      soloQuestions = data.questions || [];
    } catch {
      soloQuestions = generateLocalQuestions(difficulty);
    }

    const diffSelect = document.getElementById('solo-difficulty-select');
    const ansArea = document.getElementById('solo-answer-area');
    if (diffSelect) diffSelect.style.display = 'none';
    if (ansArea) ansArea.classList.remove('hidden');

    updateSoloStats();
    showSoloQuestion();
  }

  function generateLocalQuestions(difficulty) {
    const pools = {
      beginner: [
        { type: 'translation', question: 'რას ნიშნავს ინგლისურად "ვაშლი"?', answer: 'apple', timeLimit: 15000 },
        { type: 'translation', question: 'რას ნიშნავს ინგლისურად "წიგნი"?', answer: 'book', timeLimit: 15000 },
        { type: 'translation', question: 'რას ნიშნავს ინგლისურად "კატა"?', answer: 'cat', timeLimit: 15000 },
        { type: 'translation', question: 'რას ნიშნავს ინგლისურად "ძაღლი"?', answer: 'dog', timeLimit: 15000 },
        { type: 'translation', question: 'რას ნიშნავს ინგლისურად "სახლი"?', answer: 'house', timeLimit: 15000 },
        { type: 'translation', question: 'რას ნიშნავს ქართულად "water"?', answer: 'წყალი', timeLimit: 15000 },
        { type: 'translation', question: 'რას ნიშნავს ქართულად "sun"?', answer: 'მზე', timeLimit: 15000 },
        { type: 'preposition', question: 'I live ___ Georgia. (შეავსე გამოტოვებული)', answer: 'in', options: ['in', 'on', 'at', 'by'], timeLimit: 12000 },
        { type: 'preposition', question: 'The book is ___ the table. (შეავსე გამოტოვებული)', answer: 'on', options: ['on', 'in', 'at', 'under'], timeLimit: 12000 },
        { type: 'translation', question: 'რას ნიშნავს ინგლისურად "ხე"?', answer: 'tree', timeLimit: 15000 },
      ],
      intermediate: [
        { type: 'translation', question: 'რას ნიშნავს ქართულად "beautiful"?', answer: 'ლამაზი', timeLimit: 15000 },
        { type: 'translation', question: 'რას ნიშნავს ქართულად "knowledge"?', answer: 'ცოდნა', timeLimit: 15000 },
        { type: 'translation', question: 'რას ნიშნავს ქართულად "language"?', answer: 'ენა', timeLimit: 15000 },
        { type: 'translation', question: 'რას ნიშნავს ინგლისურად "ისტორია"?', answer: 'history', timeLimit: 15000 },
        { type: 'preposition', question: 'She\'s interested ___ learning.', answer: 'in', options: ['in', 'at', 'on', 'for'], timeLimit: 12000 },
        { type: 'preposition', question: 'He\'s good ___ mathematics.', answer: 'at', options: ['at', 'in', 'on', 'with'], timeLimit: 12000 },
        { type: 'translation', question: 'რას ნიშნავს ქართულად "environment"?', answer: 'გარემო', timeLimit: 15000 },
        { type: 'translation', question: 'რას ნიშნავს ინგლისურად "განათლება"?', answer: 'education', timeLimit: 15000 },
        { type: 'preposition', question: 'I\'m looking ___ my keys.', answer: 'for', options: ['for', 'at', 'in', 'on'], timeLimit: 12000 },
        { type: 'translation', question: 'რას ნიშნავს ქართულად "adventure"?', answer: 'თავგადასავალი', timeLimit: 15000 },
      ],
      advanced: [
        { type: 'translation', question: 'რას ნიშნავს ქართულად "ambiguous"?', answer: 'ორაზროვანი', timeLimit: 15000 },
        { type: 'translation', question: 'რას ნიშნავს ქართულად "perseverance"?', answer: 'შეუპოვრობა', timeLimit: 15000 },
        { type: 'translation', question: 'რას ნიშნავს ინგლისურად "მედეგობა"?', answer: 'resilience', timeLimit: 15000 },
        { type: 'translation', question: 'რას ნიშნავს ქართულად "ephemeral"?', answer: 'ხანმოკლე', timeLimit: 15000 },
        { type: 'preposition', question: 'The decision depends ___ many factors.', answer: 'on', options: ['on', 'in', 'at', 'upon'], timeLimit: 12000 },
        { type: 'translation', question: 'რას ნიშნავს ქართულად "serendipity"?', answer: 'იღბლიანი აღმოჩენა', timeLimit: 15000 },
        { type: 'preposition', question: 'She succeeded ___ passing the exam.', answer: 'in', options: ['in', 'at', 'on', 'with'], timeLimit: 12000 },
        { type: 'translation', question: 'რას ნიშნავს ინგლისურად "მჭევრმეტყველი"?', answer: 'eloquent', timeLimit: 15000 },
        { type: 'translation', question: 'რას ნიშნავს ქართულად "benevolent"?', answer: 'კეთილმოსურნე', timeLimit: 15000 },
        { type: 'preposition', question: 'The report consists ___ five chapters.', answer: 'of', options: ['of', 'in', 'from', 'with'], timeLimit: 12000 },
      ]
    };
    const pool = pools[difficulty] || pools.beginner;
    return [...pool].sort(() => Math.random() - 0.5);
  }

  function showSoloQuestion() {
    if (soloIndex >= soloQuestions.length) {
      soloGameOver();
      return;
    }
    soloAnswered = false;
    const q = soloQuestions[soloIndex];
    UI.renderSoloQuestion(q);
    
    const progressEl = document.getElementById('solo-progress');
    if (progressEl) progressEl.textContent = `კითხვა ${soloIndex + 1}/${soloQuestions.length}`;

    const maxSeconds = (q.timeLimit || 12000) / 1000;
    soloTimeRemaining = maxSeconds;
    startSoloTimer(maxSeconds, q);
  }

  function startSoloTimer(maxSeconds, question) {
    clearInterval(soloTimerInterval);
    soloTimeRemaining = maxSeconds;
    UI.updateTimer(soloTimeRemaining, maxSeconds, 'solo-');

    soloTimerInterval = setInterval(() => {
      soloTimeRemaining -= 0.1;
      if (soloTimeRemaining <= 0) {
        soloTimeRemaining = 0;
        clearInterval(soloTimerInterval);
        UI.updateTimer(0, maxSeconds, 'solo-');
        
        if (!soloAnswered) {
          soloAnswered = true;
          soloWrong++;
          soloStreak = 0;
          updateSoloStats();
          UI.showResult(false, question.answer, false);
          const card = document.getElementById('solo-question-card');
          if (card) card.classList.add('wrong');
          disableSoloInputs();
          setTimeout(nextSoloQuestion, 2000);
        }
      } else {
        UI.updateTimer(soloTimeRemaining, maxSeconds, 'solo-');
      }
    }, 100);
  }

  function submitSoloAnswer(answer) {
    if (soloAnswered) return;
    soloAnswered = true;
    clearInterval(soloTimerInterval);
    disableSoloInputs();

    const q = soloQuestions[soloIndex];
    const isCorrect = answer.toLowerCase().trim() === q.answer.toLowerCase().trim();

    if (isCorrect) {
      soloCorrect++;
      soloStreak++;
    } else {
      soloWrong++;
      soloStreak = 0;
    }
    updateSoloStats();
    UI.showResult(isCorrect, isCorrect ? Math.floor(soloTimeRemaining * 0.5) + 1 : q.answer, false);

    const card = document.getElementById('solo-question-card');
    if (card) card.classList.add(isCorrect ? 'correct' : 'wrong');

    if (q.type === 'preposition') {
      document.querySelectorAll('#solo-answer-options .option-choice').forEach(btn => {
        if (btn.dataset.answer === q.answer) btn.classList.add('correct-opt');
        else if (btn.dataset.answer === answer && !isCorrect) btn.classList.add('wrong-opt');
      });
    }

    setTimeout(nextSoloQuestion, isCorrect ? 1500 : 2500);
  }

  function nextSoloQuestion() {
    soloIndex++;
    enableSoloInputs();
    showSoloQuestion();
  }

  function soloGameOver() {
    clearInterval(soloTimerInterval);
    const total = soloQuestions.length;
    const accuracy = total > 0 ? Math.round(soloCorrect / total * 100) : 0;

    UI.toast(`თამაში დასრულდა! ✅ ${soloCorrect}/${total} (${accuracy}%)`, accuracy > 70 ? 'success' : 'info', 5000);

    const diffSelect = document.getElementById('solo-difficulty-select');
    const ansArea = document.getElementById('solo-answer-area');
    if (diffSelect) diffSelect.style.display = 'flex';
    if (ansArea) ansArea.classList.add('hidden');
    
    document.getElementById('solo-q-text').textContent = 'აირჩიე სირთულე დასაწყებად';
    document.getElementById('solo-progress').textContent = 'კითხვა 0/0';
    document.getElementById('solo-correct').textContent = '0';
    document.getElementById('solo-wrong').textContent = '0';
    document.getElementById('solo-streak').textContent = '0';

    const banner = document.getElementById('solo-result-banner');
    if (banner) banner.classList.add('hidden');

    UI.updateTimer(1, 1, 'solo-');
  }

  function updateSoloStats() {
    document.getElementById('solo-correct').textContent = soloCorrect;
    document.getElementById('solo-wrong').textContent = soloWrong;
    document.getElementById('solo-streak').textContent = soloStreak;
  }

  function disableSoloInputs() {
    const input = document.getElementById('solo-answer-input');
    const btn = document.getElementById('solo-btn-submit');
    if (input) input.disabled = true;
    if (btn) btn.disabled = true;
    document.querySelectorAll('#solo-answer-options .option-choice').forEach(b => b.disabled = true);
  }

  function enableSoloInputs() {
    const input = document.getElementById('solo-answer-input');
    const btn = document.getElementById('solo-btn-submit');
    if (input) { input.disabled = false; input.value = ''; }
    if (btn) btn.disabled = false;
    document.querySelectorAll('#solo-answer-options .option-choice').forEach(b => b.disabled = false);
  }

  return {
    startRound, submitAnswer, handleAnswerResult, handleCorrectAnswer,
    handleScoreUpdate, handleTimeUp, handleGameEnd, reset, onAnswerInputChange,
    startSolo, submitSoloAnswer
  };
})();