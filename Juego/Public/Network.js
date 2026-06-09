// Juego/public/network.js

class GameNetwork {
  constructor(serverUrl) {
    this.serverUrl  = serverUrl;
    this.socket     = null;
    this.connected  = false;
    this._inputs    = {};

    this._phase       = 'startScreen';
    this._pendingPhase = null;
    this._actionHeld  = false;
    this._phaseLocked = false;

    this.onPlayersChanged = null;
  }

  connect() {
    this.socket = io(this.serverUrl, {
      transports: ['websocket'],
      reconnection: true,
    });

    this.socket.on('connect', () => {
      this.connected = true;
      console.log('[Network] Juego conectado');
      this.socket.emit('join:game');

      if (this._pendingPhase) {
        this._applyPhase(this._pendingPhase);
        this._pendingPhase = null;
      }
    });

    this.socket.on('disconnect', () => { this.connected = false; });

    this.socket.on('inputs:snapshot', (snapshot) => {
      this._inputs = snapshot;
      this._notifyPlayersChanged();
    });

    this.socket.on('gamepad:input', ({ playerId, slot, inputs }) => {
      this._inputs[playerId] = inputs;
      if (slot === 0) this._handleMenuInput(inputs);
    });

    this.socket.on('player:connected', ({ playerId }) => {
      if (!this._inputs[playerId]) this._inputs[playerId] = this._empty();
      this._notifyPlayersChanged();
    });

    this.socket.on('player:disconnected', ({ playerId }) => {
      delete this._inputs[playerId];
      this._notifyPlayersChanged();
    });
  }

  getConnectedPlayerCount() {
    return Math.max(1, Object.keys(this._inputs).length);
  }

  _notifyPlayersChanged() {
    if (typeof this.onPlayersChanged === 'function') {
      this.onPlayersChanged(this.getConnectedPlayerCount());
    }
  }

  setPhase(phase) {
    if (!this.connected) {
      this._pendingPhase = phase;
      return;
    }
    this._applyPhase(phase);
  }

  _applyPhase(phase) {
    this._phase       = phase;
    this._actionHeld  = false;
    this._phaseLocked = true;
    setTimeout(() => { this._phaseLocked = false; }, 600);
    console.log('[Network] Fase activa:', phase);
  }

  // ── Inputs de P1 en menús ──────────────────────────────────────────────
  _handleMenuInput(inputs) {
    if (this._phaseLocked) return;

    // ── Pantalla de inicio ─────────────────────────────────────────────
    if (this._phase === 'startScreen') {
      if (inputs.action && !this._actionHeld) {
        this._actionHeld = true;
        document.getElementById('startBtn')?.click();
      }
      if (!inputs.action) this._actionHeld = false;
    }

    // ── Pantalla de victoria nivel 1 → botón "Ir al Nivel 2" ──────────
    if (this._phase === 'winScreen') {
      if (inputs.action && !this._actionHeld) {
        this._actionHeld = true;
        window.goToLevel2?.();
      }
      if (!inputs.action) this._actionHeld = false;
    }

    // ── Pantalla de victoria nivel 2 → botón "Volver al inicio" ───────
    if (this._phase === 'winScreen2') {
      if (inputs.action && !this._actionHeld) {
        this._actionHeld = true;
        window.reiniciarJuego?.();
      }
      if (!inputs.action) this._actionHeld = false;
    }
  }

  // ── Game loop ──────────────────────────────────────────────────────────
  getInputsForIndex(index) {
    const playerId = `player${index + 1}`;
    const raw = this._inputs[playerId];
    if (!raw) return null;
    return {
      left:  raw.left  || (raw.joystick?.x < -0.3),
      right: raw.right || (raw.joystick?.x >  0.3),
      jump:  raw.action,
    };
  }

  _empty() {
    return { left: false, right: false, action: false, joystick: { x: 0, y: 0 } };
  }
}

window.network = new GameNetwork('http://10.56.5.89:3001');
window.network.connect();