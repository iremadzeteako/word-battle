// socket.js — რეალურ დროში კომუნიკაციის მოდული
// მართავს Socket.io კავშირს და ივენთების როუტინგს

const SocketManager = (() => {
  let socket = null;
  const listeners = {};

  function connect(token) {
    if (socket) socket.disconnect();

    socket = io('/', { auth: { token } });

    socket.on('connect', () => {
      console.log('🔌 სოკეტი უკავშირდება:', socket.id);
      emit('socket:connected');
    });

    socket.on('disconnect', (reason) => {
      console.log('❌ სოკეტი გაითიშა:', reason);
      emit('socket:disconnected', reason);
    });

    socket.on('connect_error', (err) => {
      console.error('სოკეტის შეერთების შეცდომა:', err.message);
      emit('socket:error', err.message);
    });

    // ყველა თამაშის ივენთის გადამისამართება ლოკალურ ლისენერებზე
    const events = [
      'room-updated', 'player-left', 'player-typing',
      'game-started', 'next-question', 'correct-answer',
      'answer-result', 'update-score', 'time-up',
      'game-end', 'already-answered', 'error'
    ];

    events.forEach(event => {
      socket.on(event, (data) => emit(event, data));
    });
  }

  function disconnect() {
    if (socket) { socket.disconnect(); socket = null; }
  }

  function send(event, data) {
    if (!socket) { console.warn('სოკეტი არ არის დაკავშირებული'); return; }
    socket.emit(event, data);
  }

  function on(event, cb) {
    if (!listeners[event]) listeners[event] = [];
    listeners[event].push(cb);
  }

  function off(event, cb) {
    if (!listeners[event]) return;
    if (cb) listeners[event] = listeners[event].filter(fn => fn !== cb);
    else listeners[event] = [];
  }

  function emit(event, data) {
    if (!listeners[event]) return;
    listeners[event].forEach(cb => cb(data));
  }

  function isConnected() { return socket && socket.connected; }

  return { connect, disconnect, send, on, off, isConnected };
})();