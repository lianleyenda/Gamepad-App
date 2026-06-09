// ==================
// 🎮 PANTALLAS
// ==================

const startScreen = document.getElementById("startScreen");
const playerSelectScreen = document.getElementById("playerSelectScreen");
const playerOptions = document.getElementById("playerOptions");
const gameDiv = document.getElementById("game");

// Ocultar juego al inicio
gameDiv.style.display = "none";

// Mostrar selector
window.showPlayerSelect = function () {
  startScreen.style.display = "none";
  playerSelectScreen.style.display = "flex";

  crearOpcionesJugadores();
};

// Crear botones 1–4 jugadores
function crearOpcionesJugadores() {
  playerOptions.innerHTML = "";

  for (let i = 1; i <= 4; i++) {
    const btn = document.createElement("button");
    btn.innerText = i + " Jugador" + (i > 1 ? "es" : "");

    btn.onclick = () => {
      sessionStorage.setItem("players", i);
      iniciarJuego();
    };

    playerOptions.appendChild(btn);
  }
}

// Iniciar juego
function iniciarJuego() {
  playerSelectScreen.style.display = "none";
  gameDiv.style.display = "block";

  // 🚀 acá arranca tu juego (recargar o ejecutar init)
  location.reload();
}