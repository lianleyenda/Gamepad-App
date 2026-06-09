const { createServer } = require("http");
const { Server } = require("socket.io");
const path = require("path");
const fs = require("fs");

const httpServer = createServer((req, res) => {
  const safePath = req.url === "/" ? "/index.html" : req.url;
  const filePath = path.join(__dirname, "public", safePath);

  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); res.end("Not found"); return; }
    const ext = path.extname(filePath);
    const mime = {
      ".html": "text/html",
      ".js":   "application/javascript",
      ".css":  "text/css",
    }[ext] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": mime });
    res.end(data);
  });
});

const io = new Server(httpServer, { cors: { origin: "*" } });

// Estado global
const MAX_PLAYERS = 4;

// Slots de jugadores: índice 0=P1, 1=P2, 2=P3, 3=P4
// Cada slot: null si libre, socketId si ocupado
const slots = [null, null, null, null];

// Inputs por playerId
const playerInputs = {};

function getSlotForSocket(socketId) {
  return slots.indexOf(socketId);
}

function assignSlot(socketId) {
  const free = slots.indexOf(null);
  if (free === -1) return null; // lleno
  slots[free] = socketId;
  return free; // 0-based → P1=0, P2=1...
}

function releaseSlot(socketId) {
  const idx = slots.indexOf(socketId);
  if (idx !== -1) slots[idx] = null;
  return idx;
}

function getPlayerId(slotIndex) {
  return `player${slotIndex + 1}`;
}

//  Conexiones 
io.on("connection", (socket) => {
  console.log(`[+] Conectado: ${socket.id}`);

  //  El juego se registra 
  socket.on("join:game", () => {
    socket.join("game-instance");
    console.log(`[GAME] Juego conectado`);
    socket.emit("inputs:snapshot", playerInputs);
  });

  //  Un gamepad pide unirse — se le asigna slot automáticamente 
  socket.on("join:gamepad", () => {
    const slot = assignSlot(socket.id);

    if (slot === null) {
      socket.emit("join:rejected", { reason: "Sala llena (máx 4 jugadores)" });
      console.log(`[GAMEPAD] Rechazado: sala llena`);
      return;
    }

    const playerId = getPlayerId(slot);
    socket.playerId = playerId;
    socket.slot     = slot;
    playerInputs[playerId] = emptyInput();

    console.log(`[GAMEPAD] Conectado ${slot + 1} → ${playerId} (${socket.id})`);

    // Confirmación al gamepad con su playerId asignado
    socket.emit("joined", { playerId, slot });

    // Avisar al juego
    io.to("game-instance").emit("player:connected", { playerId, slot });
  });

  //  Inputs desde el gamepad 
  socket.on("gamepad:input", (packet) => {
    if (!packet?.inputs || !socket.playerId) return;

    const sanitized = sanitize(packet.inputs);
    playerInputs[socket.playerId] = sanitized;

    io.to("game-instance").emit("gamepad:input", {
      playerId:  socket.playerId,
      slot:      socket.slot,
      inputs:    sanitized,
      timestamp: packet.timestamp || Date.now(),
    });
  });

  //  Eventos de UI (solo P1 puede enviarlos)
  // El gamepad envía: { action: "start" | "selectPlayers" | "click", payload: any }
  socket.on("ui:action", (data) => {
    if (socket.slot !== 0) return; // solo P1

    console.log(`[UI] P1 acción:`, data);
    io.to("game-instance").emit("ui:action", data);
  });

  //  Desconexión 
  socket.on("disconnect", () => {
    if (socket.playerId) {
      releaseSlot(socket.id);
      delete playerInputs[socket.playerId];
      io.to("game-instance").emit("player:disconnected", {
        playerId: socket.playerId,
        slot:     socket.slot,
      });
      console.log(`[-] ${socket.playerId} desconectado ${socket.slot + 1} liberado`);
    } else {
      console.log(`[-] Desconectado : ${socket.id}`);
    }
  });
});

// Helpers 
function emptyInput() {
  return {  left: false, right: false, action: false, joystick: { x: 0, y: 0 } };
}

function sanitize(inputs) {
  return {
    left:    Boolean(inputs.left),
    right:   Boolean(inputs.right),
    action:  Boolean(inputs.action),
    joystick: {
      x: clamp(Number(inputs.joystick?.x ?? 0), -1, 1),
      y: clamp(Number(inputs.joystick?.y ?? 0), -1, 1),
    },
  };
}

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

//  Arrancar
const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, "0.0.0.0", () => {
  console.log(`\n🎮 Servidor en http://0.0.0.0:${PORT}`);
  console.log(`   Slots: P1-P4 auto-asignados por orden de conexión\n`);
});