// ============================================================
// main.js — CON HUD DE JUGADORES
// ============================================================

(function () {

const { Engine, Render, Runner, Bodies, Body, Composite, Events } = Matter;

const engine = Engine.create();
const width  = 1200;
const height = 600;

const colores = ["#E53935", "#1E88E5", "#43A047", "#FB8C00"];

// ==================
// HUD
// ==================
function initHUD(playerCount) {
  const hud = document.getElementById('hud');
  if (!hud) return;
  hud.innerHTML = '';

  for (let i = 0; i < playerCount; i++) {
    const color = colores[i];
    const row = document.createElement('div');
    row.className = 'hud-player';
    row.id = `hud-p${i + 1}`;

    row.innerHTML = `
      <div class="hud-dot" style="background:${color}"></div>
      <span class="hud-name" style="color:${color}">P${i + 1}</span>
      <span class="hud-key" id="hud-key-p${i + 1}">🔑</span>
    `;
    hud.appendChild(row);
  }
}

// Marcar qué jugador tiene la llave
function setKeyHolder(playerIndex) {
  // Quitar llave de todos
  document.querySelectorAll('.hud-key').forEach(el => el.classList.remove('visible'));
  // Poner en el que la tiene
  if (playerIndex !== null && playerIndex >= 0) {
    const keyEl = document.getElementById(`hud-key-p${playerIndex + 1}`);
    if (keyEl) keyEl.classList.add('visible');
  }
}

// Tachar al jugador que terminó
function setPlayerFinished(playerIndex) {
  const row = document.getElementById(`hud-p${playerIndex + 1}`);
  if (row) row.style.opacity = '0.35';
}

// ==================
// PANTALLAS
// ==================
const startScreen = document.getElementById("startScreen");
const gameDiv     = document.getElementById("game");

const playerCountSaved = sessionStorage.getItem("players");
const level            = sessionStorage.getItem("level") || "1";

document.getElementById("startBtn").addEventListener("click", () => {
  const count = window.network?.getConnectedPlayerCount() ?? 1;
  sessionStorage.setItem("players", String(count));
  location.reload();
});

if (!playerCountSaved) {
  startScreen.style.display = "flex";
  gameDiv.style.display     = "none";
  window.network?.setPhase('startScreen');
} else {
  startScreen.style.display = "none";
  gameDiv.style.display     = "block";
  window.network?.setPhase('playing');
}

if (!playerCountSaved) return;

// ==================
// CONTROLES TECLADO
// ==================
const keys = {};
window.addEventListener("keydown", (e) => { keys[e.key.toLowerCase()] = true;  });
window.addEventListener("keyup",   (e) => { keys[e.key.toLowerCase()] = false; });

const keyboardControls = [
  { left: "a",         right: "d",          jump: "w"        },
  { left: "arrowleft", right: "arrowright",  jump: "arrowup"  },
  { left: "j",         right: "l",           jump: "i"        },
  { left: "f",         right: "h",           jump: "t"        },
];

function getControls(index) {
  const net = window.network?.getInputsForIndex(index);
  if (net) return net;
  const c = keyboardControls[index];
  if (!c) return { left: false, right: false, jump: false };
  return {
    left:  Boolean(keys[c.left]),
    right: Boolean(keys[c.right]),
    jump:  Boolean(keys[c.jump]),
  };
}

// ==================
// WIN SCREENS
// ==================
window.goToLevel2 = function () {
  sessionStorage.setItem("level", "2");
  location.reload();
};

window.reiniciarJuego = function () {
  sessionStorage.clear();
  location.reload();
};

function showWinScreen() {
  document.getElementById("game").style.display      = "none";
  document.getElementById("hud").style.display       = "none";
  document.getElementById("winScreen").style.display = "flex";
  window.network?.setPhase('winScreen');
}

function showWinScreenLevel2() {
  document.getElementById("game").style.display            = "none";
  document.getElementById("hud").style.display             = "none";
  document.getElementById("winScreenLevel2").style.display = "flex";
  window.network?.setPhase('winScreen2');
}

// ==================
// HELPER: crear jugador
// ==================
function crearJugador(x, color) {
  const p = Bodies.rectangle(x, height - 100, 50, 50, {
    render: { fillStyle: color },
  });
  Body.setInertia(p, Infinity);
  return { body: p, canJump: false, hasKey: false, finished: false };
}

const playerCount = parseInt(playerCountSaved) || 1;

// Iniciar HUD con los jugadores actuales
initHUD(playerCount);

// ==================
// 🟩 NIVEL 1
// ==================
if (level === "1") {
  const render = Render.create({
    element: gameDiv,
    engine,
    options: { width, height, wireframes: false, background: "#87CEEB" },
  });

  const players = [];
  for (let i = 0; i < playerCount; i++) {
    players.push(crearJugador(100 + i * 60, colores[i]));
  }

  const groundStart    = Bodies.rectangle(200,       height - 20,  400, 40,  { isStatic: true, render: { fillStyle: "#8B5A2B" } });
  const step1          = Bodies.rectangle(350,       height - 40,   60, 40,  { isStatic: true, render: { fillStyle: "#A0522D" } });
  const step2          = Bodies.rectangle(410,       height - 80,   60, 40,  { isStatic: true, render: { fillStyle: "#A0522D" } });
  const step3          = Bodies.rectangle(470,       height - 120,  60, 40,  { isStatic: true, render: { fillStyle: "#A0522D" } });
  const groundAfterGap = Bodies.rectangle(900,       height - 20,  400, 40,  { isStatic: true, render: { fillStyle: "#8B5A2B" } });
  const helperBox      = Bodies.rectangle(750,       height - 60,   60, 60,  { isStatic: true, render: { fillStyle: "#795548" } });
  const platform       = Bodies.rectangle(900,       height - 220, 200, 20,  { isStatic: true, render: { fillStyle: "#4CAF50" } });

  const keyHead   = Bodies.circle    (900, height - 260, 15,    { isStatic: true, isSensor: true, render: { fillStyle: "#FFD700" } });
  const keyBody   = Bodies.rectangle (900, height - 230, 10, 40,{ isStatic: true, isSensor: true, render: { fillStyle: "#FFD700" } });
  const keyTooth1 = Bodies.rectangle (895, height - 210, 10, 10,{ isStatic: true, isSensor: true, render: { fillStyle: "#FFD700" } });
  const keyTooth2 = Bodies.rectangle (905, height - 200, 10, 10,{ isStatic: true, isSensor: true, render: { fillStyle: "#FFD700" } });

  const door = Bodies.rectangle(width - 80, height - 100, 40, 80, {
    isStatic: true, isSensor: true, render: { fillStyle: "#2E7D32" },
  });

  Composite.add(engine.world, [
    ...players.map(p => p.body),
    groundStart, step1, step2, step3,
    groundAfterGap, helperBox, platform,
    keyHead, keyBody, keyTooth1, keyTooth2, door,
  ]);

  Render.run(render);
  Runner.run(Runner.create(), engine);

  Events.on(engine, "beforeUpdate", () => {
    const moveSpeed = 2.5;
    const maxSpeed  = 5;

    players.forEach((p, index) => {
      if (p.finished) return;
      const body = p.body;
      const c    = getControls(index);

      if (body.velocity.x >  maxSpeed) Body.setVelocity(body, { x:  maxSpeed, y: body.velocity.y });
      if (body.velocity.x < -maxSpeed) Body.setVelocity(body, { x: -maxSpeed, y: body.velocity.y });
      if (c.left)  Body.setVelocity(body, { x: -moveSpeed, y: body.velocity.y });
      if (c.right) Body.setVelocity(body, { x:  moveSpeed, y: body.velocity.y });

      if (c.jump && p.canJump) {
        Body.setVelocity(body, { x: body.velocity.x, y: -10 });
        p.canJump = false;
      }

      if (body.position.y > height + 100) {
        Body.setPosition(body, { x: 100 + index * 60, y: height - 100 });
        Body.setVelocity(body, { x: 0, y: 0 });
      }
    });

    const activePlayers = players.filter(p => !p.finished);
    if (activePlayers.length === 0) return;

    const xs         = activePlayers.map(p => p.body.position.x);
    const ys         = activePlayers.map(p => p.body.position.y);
    const centerX    = (Math.min(...xs) + Math.max(...xs)) / 2;
    const centerY    = (Math.min(...ys) + Math.max(...ys)) / 2;
    const viewWidth  = Math.max(width,  (Math.max(...xs) - Math.min(...xs)) + 300);
    const viewHeight = Math.max(height, (Math.max(...ys) - Math.min(...ys)) + 300);

    Render.lookAt(render, {
      min: { x: centerX - viewWidth  / 2, y: centerY - viewHeight / 2 },
      max: { x: centerX + viewWidth  / 2, y: centerY + viewHeight / 2 },
    });
  });

  let playersInDoor = new Set();

  Events.on(engine, "collisionStart", (event) => {
    event.pairs.forEach((pair) => {
      const bodies = [pair.bodyA, pair.bodyB];

      players.forEach((p, index) => {
        if (p.finished) return;
        if (!bodies.includes(p.body)) return;

        p.canJump = true;

        // Agarrar llave
        if (
          bodies.includes(keyHead)   || bodies.includes(keyBody) ||
          bodies.includes(keyTooth1) || bodies.includes(keyTooth2)
        ) {
          p.hasKey = true;
          Composite.remove(engine.world, keyHead);
          Composite.remove(engine.world, keyBody);
          Composite.remove(engine.world, keyTooth1);
          Composite.remove(engine.world, keyTooth2);
          // ✅ Actualizar HUD
          setKeyHolder(index);
        }

        // Entrar a la puerta
        if (bodies.includes(door)) {
          const alguienTieneLlave = players.some(pl => pl.hasKey);
          if (!alguienTieneLlave) return;

          p.finished = true;
          Composite.remove(engine.world, p.body);
          playersInDoor.add(index);
          door.render.fillStyle = "#66BB6A";
          // ✅ Atenuar en el HUD
          setPlayerFinished(index);

          if (playersInDoor.size === players.length) showWinScreen();
        }
      });
    });
  });
}

// ==================
// 🟥 NIVEL 2
// ==================
if (level === "2") {
  const render = Render.create({
    element: gameDiv,
    engine,
    options: { width, height, wireframes: false, background: "#1a1a2e" },
  });

  const players = [];
  for (let i = 0; i < playerCount; i++) {
    players.push(crearJugador(100 + i * 60, colores[i]));
  }

  const startGround = Bodies.rectangle(200, height - 20, 400, 40, {
    isStatic: true, render: { fillStyle: "#8B5A2B" },
  });

  const fallingTiles = [];
  const tileWidth  = 80;
  const tileCount  = 6;
  const tileStartX = 420;

  for (let i = 0; i < tileCount; i++) {
    const tile = Bodies.rectangle(
      tileStartX + i * tileWidth, height - 20, tileWidth - 4, 40,
      { isStatic: true, render: { fillStyle: "#A0522D" } }
    );
    fallingTiles.push({ body: tile, touched: false, falling: false });
  }

  const trampoline = Bodies.rectangle(
    tileStartX + tileCount * tileWidth + 60, height - 30, 100, 20,
    { isStatic: true, render: { fillStyle: "#FFD700" } }
  );
  const longPath = Bodies.rectangle(
    tileStartX + tileCount * tileWidth + 500, height - 20, 600, 40,
    { isStatic: true, render: { fillStyle: "#8B5A2B" } }
  );
  const highPlatform = Bodies.rectangle(
    tileStartX + tileCount * tileWidth + 300, height - 320, 180, 20,
    { isStatic: true, render: { fillStyle: "#4CAF50" } }
  );
  const box = Bodies.rectangle(
    tileStartX + tileCount * tileWidth + 300, height - 340, 60, 60,
    { friction: 0.8, frictionAir: 0.08, density: 0.15, render: { fillStyle: "#FF7043" } }
  );

  const buttonX     = tileStartX + tileCount * tileWidth + 300;
  const buttonY     = height - 35;
  const button      = Bodies.rectangle(buttonX, buttonY, 80, 30, {
    isStatic: true, isSensor: true, render: { fillStyle: "#2196F3" },
  });
  const buttonOriginalY = buttonY;

  const keyX = tileStartX + tileCount * tileWidth + 850;
  const keyY = height - 290;

  let keyParts    = null;
  let keyVisible  = false;
  let keyPickedUp = false;

  function crearKey() {
    return [
      Bodies.circle    (keyX,     keyY,      15,     { isStatic: true, isSensor: true, render: { fillStyle: "#FFD700" } }),
      Bodies.rectangle (keyX,     keyY + 30, 10, 40, { isStatic: true, isSensor: true, render: { fillStyle: "#FFD700" } }),
      Bodies.rectangle (keyX - 5, keyY + 50, 10, 10, { isStatic: true, isSensor: true, render: { fillStyle: "#FFD700" } }),
      Bodies.rectangle (keyX + 5, keyY + 60, 10, 10, { isStatic: true, isSensor: true, render: { fillStyle: "#FFD700" } }),
    ];
  }

  const doorX = tileStartX + tileCount * tileWidth + 750;
  const door  = Bodies.rectangle(doorX, height - 80, 40, 80, {
    isStatic: true, isSensor: true, render: { fillStyle: "#2E7D32" },
  });

  let buttonPressed  = false;
  let buttonPressers = new Set();

  function activarBoton() {
    if (!buttonPressed) {
      buttonPressed = true;
      button.render.fillStyle = "#0D47A1";
      Body.setPosition(button, { x: button.position.x, y: buttonOriginalY + 10 });

      if (!keyPickedUp && !keyVisible) {
        keyParts   = crearKey();
        keyVisible = true;
        Composite.add(engine.world, keyParts);
      }
    }
  }

  function desactivarBoton() {
    if (buttonPressers.size === 0 && buttonPressed) {
      buttonPressed = false;
      button.render.fillStyle = "#2196F3";
      Body.setPosition(button, { x: button.position.x, y: buttonOriginalY });

      if (keyVisible && !keyPickedUp) {
        keyParts.forEach(part => Composite.remove(engine.world, part));
        keyParts   = null;
        keyVisible = false;
      }
    }
  }

  Composite.add(engine.world, [
    ...players.map(p => p.body),
    startGround,
    ...fallingTiles.map(t => t.body),
    trampoline, longPath, highPlatform, box, button, door,
  ]);

  Render.run(render);
  Runner.run(Runner.create(), engine);

  let playersTouchingBox = new Set();

  Events.on(engine, "beforeUpdate", () => {
    players.forEach((p, index) => {
      if (p.finished) return;

      const body = p.body;
      const c    = getControls(index);

      if (body.position.y > height + 100) {
        Body.setPosition(body, { x: 100 + index * 60, y: height - 100 });
        Body.setVelocity(body, { x: 0, y: 0 });
        return;
      }

      const pushing = playersTouchingBox.has(index);
      const forceMultiplier = pushing
        ? (playersTouchingBox.size === 1 ? 0.0003 : 0.003)
        : 0;

      if (c.left) {
        Body.setVelocity(body, { x: -2.5, y: body.velocity.y });
        if (pushing) Body.applyForce(box, box.position, { x: -forceMultiplier, y: 0 });
      }
      if (c.right) {
        Body.setVelocity(body, { x: 2.5, y: body.velocity.y });
        if (pushing) Body.applyForce(box, box.position, { x: forceMultiplier, y: 0 });
      }
      if (c.jump && p.canJump) {
        Body.setVelocity(body, { x: body.velocity.x, y: -10 });
        p.canJump = false;
      }
    });

    const activePlayers = players.filter(p => !p.finished);
    if (activePlayers.length === 0) return;

    const xs        = activePlayers.map(p => p.body.position.x);
    const ys        = activePlayers.map(p => p.body.position.y);
    const centerX   = (Math.min(...xs) + Math.max(...xs)) / 2;
    const centerY   = (Math.min(...ys) + Math.max(...ys)) / 2;
    const viewWidth  = Math.max(width,  (Math.max(...xs) - Math.min(...xs)) + 300);
    const viewHeight = Math.max(height, (Math.max(...ys) - Math.min(...ys)) + 300);

    Render.lookAt(render, {
      min: { x: centerX - viewWidth  / 2, y: centerY - viewHeight / 2 },
      max: { x: centerX + viewWidth  / 2, y: centerY + viewHeight / 2 },
    });
  });

  Events.on(engine, "collisionStart", (event) => {
    event.pairs.forEach((pair) => {
      const bodies = [pair.bodyA, pair.bodyB];

      fallingTiles.forEach((tile) => {
        if (bodies.includes(tile.body) && !tile.touched && !tile.falling) {
          tile.touched = true;
          tile.body.render.fillStyle = "#FF5722";
          setTimeout(() => {
            tile.falling = true;
            Body.setStatic(tile.body, false);
            tile.body.render.fillStyle = "#BF360C";
          }, 1200);
        }
      });

      if (bodies.includes(box) && bodies.includes(button)) {
        buttonPressers.add("box");
        activarBoton();
      }

      players.forEach((p, index) => {
        if (p.finished) return;
        if (!bodies.includes(p.body)) return;

        const other = bodies.find(b => b !== p.body);
        p.canJump = true;

        if (other === trampoline) {
          Body.setVelocity(p.body, { x: p.body.velocity.x, y: -20 });
        }
        if (other === box) playersTouchingBox.add(index);
        if (other === button) { buttonPressers.add(index); activarBoton(); }

        // Agarrar llave
        if (keyVisible && keyParts && keyParts.includes(other)) {
          keyPickedUp = true;
          keyVisible  = false;
          players.forEach(pl => { pl.hasKey = true; });
          keyParts.forEach(part => Composite.remove(engine.world, part));
          keyParts = null;
          // ✅ Actualizar HUD — llave va al jugador que la tocó
          setKeyHolder(index);
        }

        // Entrar a la puerta
        if (other === door) {
          const alguienTieneLlave = players.some(pl => pl.hasKey);
          if (!alguienTieneLlave) return;

          p.finished = true;
          Composite.remove(engine.world, p.body);
          door.render.fillStyle = "#66BB6A";
          // ✅ Atenuar en el HUD
          setPlayerFinished(index);

          const totalFinished = players.filter(pl => pl.finished).length;
          if (totalFinished === players.length) showWinScreenLevel2();
        }
      });
    });
  });

  Events.on(engine, "collisionEnd", (event) => {
    event.pairs.forEach((pair) => {
      const bodies = [pair.bodyA, pair.bodyB];

      players.forEach((p, index) => {
        if (!bodies.includes(p.body)) return;
        const other = bodies.find(b => b !== p.body);
        if (other === box)    playersTouchingBox.delete(index);
        if (other === button) { buttonPressers.delete(index); desactivarBoton(); }
      });

      if (bodies.includes(box) && bodies.includes(button)) {
        buttonPressers.delete("box");
        desactivarBoton();
      }
    });
  });

  const RESPAWN_DELAY    = 4000;
  const RESPAWN_INTERVAL = 800;

  fallingTiles.forEach((tile, index) => {
    setInterval(() => {
      if (!tile.falling) return;
      setTimeout(() => {
        Composite.remove(engine.world, tile.body);
        const newBody = Bodies.rectangle(
          tileStartX + index * tileWidth, height - 20, tileWidth - 4, 40,
          { isStatic: true, render: { fillStyle: "#FFCCBC" } }
        );
        tile.body    = newBody;
        tile.touched = false;
        tile.falling = false;
        Composite.add(engine.world, newBody);
        setTimeout(() => { newBody.render.fillStyle = "#CD8B5A"; }, 300);
        setTimeout(() => { newBody.render.fillStyle = "#A0522D"; }, 600);
      }, index * RESPAWN_INTERVAL);
    }, RESPAWN_DELAY + tileCount * RESPAWN_INTERVAL + 1000);
  });
}

})();