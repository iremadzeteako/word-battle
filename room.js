// room.js — ოთახის შექმნა, შესვლა და ლობის მენეჯმენტი

const Room = (() => {
  let currentRoom = null;
  let isReady = false;

  async function create(maxPlayers, difficulty) {
    const res = await fetch('/room/create', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${Auth.getToken()}`
      },
      body: JSON.stringify({ maxPlayers, difficulty })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
    currentRoom = data.room;
    return data.room;
  }

  async function join(code) {
    const res = await fetch('/room/join', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${Auth.getToken()}`
      },
      body: JSON.stringify({ code: code.toUpperCase() })
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error);
    currentRoom = data.room;
    return data.room;
  }

  function enterLobby(room) {
    currentRoom = room;
    isReady = false;

    // სოკეტის ოთახში შეერთება
    SocketManager.send('join-room', { roomCode: room.code });

    // ლობის საწყისი მდგომარეობის რენდერი
    const user = Auth.getUser();
    UI.renderLobby(room, user.id);
    UI.showScreen('lobby');

    // მზადყოფნის ღილაკის განახლება
    document.getElementById('btn-ready').textContent = 'მზად ვარ ✓';
    document.getElementById('btn-ready').classList.remove('btn-primary');
    document.getElementById('btn-ready').classList.add('btn-secondary');
  }

  function toggleReady() {
    if (!currentRoom) return;
    isReady = !isReady;
    SocketManager.send('player-ready', { roomCode: currentRoom.code, ready: isReady });

    const btn = document.getElementById('btn-ready');
    if (isReady) {
      btn.textContent = '✓ მზად ვარ';
      btn.classList.add('btn-primary');
      btn.classList.remove('btn-secondary');
    } else {
      btn.textContent = 'მზად ვარ ✓';
      btn.classList.remove('btn-primary');
      btn.classList.add('btn-secondary');
    }
  }

  function startGame() {
    if (!currentRoom) return;
    SocketManager.send('start-game', { roomCode: currentRoom.code });
  }

  function leave() {
    if (currentRoom) {
      SocketManager.send('leave-room', { roomCode: currentRoom.code });
      currentRoom = null;
      isReady = false;
    }
  }

  function copyCode() {
    if (!currentRoom) return;
    navigator.clipboard?.writeText(currentRoom.code).then(() => {
      UI.toast(`ოთახის კოდი "${currentRoom.code}" კოპირებულია!`, 'success');
    }).catch(() => {
      UI.toast(`ოთახის კოდი: ${currentRoom.code}`, 'info');
    });
  }

  function updateRoom(room) {
    currentRoom = room;
    const user = Auth.getUser();
    UI.renderLobby(room, user.id);
  }

  function getRoom() { return currentRoom; }
  function getCode() { return currentRoom?.code; }

  return { create, join, enterLobby, toggleReady, startGame, leave, copyCode, updateRoom, getRoom, getCode };
})();