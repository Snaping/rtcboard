export class RoomDialog {
  constructor() {
    this.onJoin = null;

    this.overlay = document.getElementById('room-dialog');
    this.usernameInput = document.getElementById('input-username');
    this.roomInput = document.getElementById('input-room');
    this.btnJoin = document.getElementById('btn-join');
    this.btnRandom = document.getElementById('btn-random-room');

    this.generateRoomId();
    this.bindEvents();
  }

  bindEvents() {
    this.btnJoin.addEventListener('click', () => this.handleJoin());
    this.btnRandom.addEventListener('click', () => this.generateRoomId());

    this.usernameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.handleJoin();
    });
    this.roomInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.handleJoin();
    });
  }

  handleJoin() {
    const username = this.usernameInput.value.trim();
    const roomId = this.roomInput.value.trim();

    if (!username) {
      this.usernameInput.focus();
      this.usernameInput.style.borderColor = '#e74c3c';
      setTimeout(() => this.usernameInput.style.borderColor = '', 1500);
      return;
    }
    if (!roomId) {
      this.roomInput.focus();
      this.roomInput.style.borderColor = '#e74c3c';
      setTimeout(() => this.roomInput.style.borderColor = '', 1500);
      return;
    }

    this.hide();
    this.onJoin?.({ username, roomId });
  }

  generateRoomId() {
    const id = Math.random().toString(36).substr(2, 6).toUpperCase();
    this.roomInput.value = id;
  }

  hide() {
    this.overlay.classList.add('hidden');
  }

  show() {
    this.overlay.classList.remove('hidden');
  }
}
