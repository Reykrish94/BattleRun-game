const introScreen = document.getElementById("introScreen");
const gameScreen = document.getElementById("gameScreen");
const playerForm = document.getElementById("playerForm");
const playerNameInput = document.getElementById("playerName");
const hudName = document.getElementById("hudName");
const hudScore = document.getElementById("hudScore");
const hudHealth = document.getElementById("hudHealth");
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const controlButtons = document.querySelectorAll(".control-btn");

const world = {
  width: 2600,
  gravity: 0.78,
  groundY: 430
};

const state = {
  running: false,
  startedAt: 0,
  playerName: "Guest",
  score: 0,
  health: 3,
  cameraX: 0,
  keys: {
    left: false,
    right: false
  },
  touchJumpQueued: false
};

const player = {
  x: 80,
  y: 0,
  w: 48,
  h: 64,
  vx: 0,
  vy: 0,
  speed: 4.2,
  jumpForce: -14.2,
  onGround: false,
  hurtUntil: 0
};

const platforms = [
  { x: 0, y: 430, w: 620, h: 120 },
  { x: 700, y: 390, w: 200, h: 28 },
  { x: 980, y: 350, w: 180, h: 28 },
  { x: 1220, y: 430, w: 380, h: 120 },
  { x: 1700, y: 390, w: 220, h: 28 },
  { x: 1980, y: 340, w: 190, h: 28 },
  { x: 2240, y: 430, w: 400, h: 120 }
];

const coins = [
  { x: 760, y: 330, r: 14, taken: false },
  { x: 860, y: 330, r: 14, taken: false },
  { x: 1030, y: 290, r: 14, taken: false },
  { x: 1110, y: 290, r: 14, taken: false },
  { x: 1760, y: 330, r: 14, taken: false },
  { x: 2050, y: 280, r: 14, taken: false },
  { x: 2130, y: 280, r: 14, taken: false }
];

const enemies = [
  { x: 520, y: 386, w: 52, h: 44, minX: 430, maxX: 590, vx: 1.2 },
  { x: 1380, y: 386, w: 52, h: 44, minX: 1300, maxX: 1490, vx: -1.1 },
  { x: 2330, y: 386, w: 52, h: 44, minX: 2280, maxX: 2470, vx: 1.45 }
];

function showScreen(screenToShow) {
  [introScreen, gameScreen].forEach((screen) => {
    screen.classList.toggle("screen-active", screen === screenToShow);
  });
}

function resetGame() {
  state.score = 0;
  state.health = 3;
  state.cameraX = 0;
  state.startedAt = performance.now();
  state.touchJumpQueued = false;

  player.x = 80;
  player.y = 300;
  player.vx = 0;
  player.vy = 0;
  player.onGround = false;
  player.hurtUntil = 0;

  coins.forEach((coin) => {
    coin.taken = false;
  });

  enemies[0].x = 520;
  enemies[1].x = 1380;
  enemies[2].x = 2330;

  updateHud();
}

function updateHud() {
  hudName.textContent = state.playerName;
  hudScore.textContent = String(state.score);
  hudHealth.textContent = String(state.health);
}

function createAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  return AudioContextClass ? new AudioContextClass() : null;
}

let audioContext = null;
let musicTimer = null;
let musicStep = 0;

const musicPattern = [
  { note: 392, bass: 196, length: 220 },
  { note: 440, bass: 220, length: 220 },
  { note: 494, bass: 247, length: 220 },
  { note: 587, bass: 294, length: 260 },
  { note: 494, bass: 247, length: 220 },
  { note: 440, bass: 220, length: 220 },
  { note: 392, bass: 196, length: 220 },
  { note: 330, bass: 165, length: 260 }
];

function playTone({ frequency, duration = 0.12, type = "square", volume = 0.04, slideTo }) {
  audioContext = audioContext || createAudioContext();
  if (!audioContext) {
    return;
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }

  const now = audioContext.currentTime;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, now);
  if (slideTo) {
    oscillator.frequency.linearRampToValueAtTime(slideTo, now + duration);
  }

  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + duration);
}

function stopMusic() {
  if (musicTimer) {
    clearTimeout(musicTimer);
    musicTimer = null;
  }
}

function scheduleMusicLoop() {
  if (!state.running) {
    stopMusic();
    return;
  }

  const step = musicPattern[musicStep % musicPattern.length];
  playTone({ frequency: step.note, duration: step.length / 1000, type: "square", volume: 0.032 });
  playTone({ frequency: step.bass, duration: Math.max(0.12, (step.length - 40) / 1000), type: "triangle", volume: 0.02 });

  if (musicStep % 2 === 0) {
    playTone({ frequency: step.note * 2, duration: 0.08, type: "triangle", volume: 0.012 });
  }

  musicStep += 1;
  musicTimer = setTimeout(scheduleMusicLoop, step.length);
}

function startMusic() {
  stopMusic();
  musicStep = 0;
  scheduleMusicLoop();
}

function soundJump() {
  playTone({ frequency: 420, slideTo: 640, duration: 0.14, type: "square", volume: 0.05 });
}

function soundCoin() {
  playTone({ frequency: 740, duration: 0.08, type: "triangle", volume: 0.045 });
  setTimeout(() => playTone({ frequency: 920, duration: 0.08, type: "triangle", volume: 0.04 }), 65);
}

function soundHit() {
  playTone({ frequency: 220, slideTo: 110, duration: 0.22, type: "sawtooth", volume: 0.045 });
}

function soundWin() {
  [660, 820, 980].forEach((frequency, index) => {
    setTimeout(() => playTone({ frequency, duration: 0.12, type: "square", volume: 0.05 }), index * 110);
  });
}

function handleInput() {
  player.vx = 0;
  if (state.keys.left) {
    player.vx = -player.speed;
  }
  if (state.keys.right) {
    player.vx = player.speed;
  }

  if (state.touchJumpQueued && player.onGround) {
    player.vy = player.jumpForce;
    player.onGround = false;
    state.touchJumpQueued = false;
    soundJump();
  }
}

function applyPhysics() {
  player.vy += world.gravity;
  player.x += player.vx;
  player.y += player.vy;
  player.onGround = false;

  for (const platform of platforms) {
    const nextBottom = player.y + player.h;
    const withinX = player.x + player.w > platform.x && player.x < platform.x + platform.w;
    const fallingOntoPlatform =
      withinX &&
      player.vy >= 0 &&
      nextBottom >= platform.y &&
      nextBottom <= platform.y + 26;

    if (fallingOntoPlatform) {
      player.y = platform.y - player.h;
      player.vy = 0;
      player.onGround = true;
    }
  }

  if (player.x < 0) {
    player.x = 0;
  }

  if (player.x + player.w > world.width) {
    player.x = world.width - player.w;
  }

  if (player.y > canvas.height + 220) {
    damagePlayer();
    player.x = Math.max(60, player.x - 120);
    player.y = 280;
    player.vy = 0;
  }
}

function circleRectCollision(circle, rect) {
  const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.h));
  const dx = circle.x - closestX;
  const dy = circle.y - closestY;
  return dx * dx + dy * dy < circle.r * circle.r;
}

function damagePlayer() {
  const now = performance.now();
  if (now < player.hurtUntil) {
    return;
  }

  state.health -= 1;
  player.hurtUntil = now + 1200;
  soundHit();
  updateHud();

  if (state.health <= 0) {
    state.running = false;
    stopMusic();
    setTimeout(() => {
      alert(`${state.playerName}, mission failed. Tap Start Mission to try again.`);
      showScreen(introScreen);
    }, 50);
  }
}

function updateObjects() {
  for (const coin of coins) {
    if (!coin.taken && circleRectCollision(coin, player)) {
      coin.taken = true;
      state.score += 10;
      updateHud();
      soundCoin();
    }
  }

  for (const enemy of enemies) {
    enemy.x += enemy.vx;
    if (enemy.x <= enemy.minX || enemy.x + enemy.w >= enemy.maxX) {
      enemy.vx *= -1;
    }

    const colliding =
      player.x + player.w > enemy.x &&
      player.x < enemy.x + enemy.w &&
      player.y + player.h > enemy.y &&
      player.y < enemy.y + enemy.h;

    if (colliding) {
      const stomped = player.vy > 2 && player.y + player.h - enemy.y < 24;
      if (stomped) {
        state.score += 20;
        player.vy = -8.5;
        enemy.x = enemy.minX;
        updateHud();
        soundCoin();
      } else {
        damagePlayer();
      }
    }
  }

  if (player.x + player.w >= world.width - 20) {
    state.running = false;
    stopMusic();
    state.score += 100;
    updateHud();
    soundWin();
    setTimeout(() => {
      alert(`${state.playerName}, extraction complete. Final score: ${state.score}`);
      showScreen(introScreen);
    }, 120);
  }
}

function updateCamera() {
  const target = player.x - canvas.width * 0.35;
  state.cameraX = Math.max(0, Math.min(target, world.width - canvas.width));
}

function drawBackground() {
  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, "#32452a");
  sky.addColorStop(0.5, "#86935b");
  sky.addColorStop(1, "#d9b878");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let i = 0; i < 6; i += 1) {
    const hillX = ((i * 220) - (state.cameraX * 0.2)) % 1400;
    ctx.fillStyle = i % 2 === 0 ? "#627348" : "#4d5f37";
    ctx.beginPath();
    ctx.moveTo(hillX, 350);
    ctx.quadraticCurveTo(hillX + 120, 190, hillX + 260, 350);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
  ctx.fillRect(0, 58, canvas.width, 4);

  for (let i = 0; i < 9; i += 1) {
    const towerX = ((i * 180) - (state.cameraX * 0.35)) % 1300;
    ctx.fillStyle = "#31362a";
    ctx.fillRect(towerX, 150, 28, 180);
    ctx.fillStyle = "#23291f";
    ctx.fillRect(towerX + 6, 120, 16, 30);
  }
}

function drawPlatforms() {
  platforms.forEach((platform) => {
    const x = platform.x - state.cameraX;
    ctx.fillStyle = platform.h > 50 ? "#735b2f" : "#88744b";
    ctx.fillRect(x, platform.y, platform.w, platform.h);
    ctx.fillStyle = "#b7a16b";
    ctx.fillRect(x, platform.y, platform.w, 12);
  });
}

function drawCoins() {
  coins.forEach((coin) => {
    if (coin.taken) {
      return;
    }
    const x = coin.x - state.cameraX;
    const bob = Math.sin((performance.now() + coin.x) * 0.01) * 4;
    ctx.fillStyle = "#ffd04c";
    ctx.beginPath();
    ctx.arc(x, coin.y + bob, coin.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff0a7";
    ctx.lineWidth = 3;
    ctx.stroke();
  });
}

function drawEnemies() {
  enemies.forEach((enemy) => {
    const x = enemy.x - state.cameraX;
    const clawLift = Math.sin((performance.now() + enemy.x * 3) * 0.01) * 4;
    ctx.fillStyle = "#aa3b25";
    ctx.beginPath();
    ctx.arc(x + enemy.w / 2, enemy.y + enemy.h / 2 + 4, 21, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#d85b33";
    ctx.fillRect(x + 6, enemy.y + 18, enemy.w - 12, 18);

    ctx.strokeStyle = "#aa3b25";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x + 10, enemy.y + enemy.h - 4);
    ctx.lineTo(x + 3, enemy.y + enemy.h + 8);
    ctx.moveTo(x + 18, enemy.y + enemy.h - 2);
    ctx.lineTo(x + 14, enemy.y + enemy.h + 10);
    ctx.moveTo(x + enemy.w - 10, enemy.y + enemy.h - 4);
    ctx.lineTo(x + enemy.w - 3, enemy.y + enemy.h + 8);
    ctx.moveTo(x + enemy.w - 18, enemy.y + enemy.h - 2);
    ctx.lineTo(x + enemy.w - 14, enemy.y + enemy.h + 10);
    ctx.stroke();

    ctx.fillStyle = "#c5482d";
    ctx.beginPath();
    ctx.arc(x + 6, enemy.y + 12 - clawLift, 8, 0, Math.PI * 2);
    ctx.arc(x + enemy.w - 6, enemy.y + 12 + clawLift, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fff2d2";
    ctx.fillRect(x + 13, enemy.y + 14, 8, 8);
    ctx.fillRect(x + enemy.w - 21, enemy.y + 14, 8, 8);
    ctx.fillStyle = "#111";
    ctx.fillRect(x + 16, enemy.y + 17, 3, 3);
    ctx.fillRect(x + enemy.w - 18, enemy.y + 17, 3, 3);
  });
}

function drawPlayer() {
  const blink = performance.now() < player.hurtUntil && Math.floor(performance.now() / 80) % 2 === 0;
  if (blink) {
    return;
  }

  const x = player.x - state.cameraX;
  const running = Math.abs(player.vx) > 0.1;
  const legSwing = running ? Math.sin(performance.now() * 0.02) * 7 : 0;
  const armSwing = running ? Math.sin(performance.now() * 0.02 + Math.PI) * 6 : 0;

  ctx.fillStyle = "#141a1d";
  ctx.beginPath();
  ctx.arc(x + 24, player.y + 12, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#f0c38b";
  ctx.beginPath();
  ctx.arc(x + 24, player.y + 20, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#182126";
  ctx.fillRect(x + 13, player.y + 8, 22, 6);
  ctx.fillRect(x + 10, player.y + 12, 28, 6);

  ctx.fillStyle = "#6f8f35";
  ctx.fillRect(x + 10, player.y + 30, 28, 20);
  ctx.fillStyle = "#1e2326";
  ctx.fillRect(x + 16, player.y + 30, 16, 8);

  ctx.strokeStyle = "#f0c38b";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x + 13, player.y + 34);
  ctx.lineTo(x + 7, player.y + 46 + armSwing * 0.25);
  ctx.moveTo(x + 35, player.y + 34);
  ctx.lineTo(x + 41, player.y + 46 - armSwing * 0.25);
  ctx.moveTo(x + 20, player.y + 50);
  ctx.lineTo(x + 15, player.y + 63 + legSwing * 0.35);
  ctx.moveTo(x + 28, player.y + 50);
  ctx.lineTo(x + 33, player.y + 63 - legSwing * 0.35);
  ctx.stroke();

  ctx.strokeStyle = "#101214";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 13, player.y + 62);
  ctx.lineTo(x + 9, player.y + 66 + legSwing * 0.2);
  ctx.moveTo(x + 35, player.y + 62);
  ctx.lineTo(x + 39, player.y + 66 - legSwing * 0.2);
  ctx.stroke();

  ctx.fillStyle = "#111";
  ctx.fillRect(x + 20, player.y + 19, 3, 3);
  ctx.fillRect(x + 27, player.y + 19, 3, 3);
}

function drawFinishMarker() {
  const x = world.width - 50 - state.cameraX;
  ctx.fillStyle = "#3a3328";
  ctx.fillRect(x, 180, 8, 250);
  ctx.fillStyle = "#ffcc53";
  ctx.beginPath();
  ctx.moveTo(x + 8, 190);
  ctx.lineTo(x + 74, 215);
  ctx.lineTo(x + 8, 240);
  ctx.closePath();
  ctx.fill();
}

function drawOverlay() {
  ctx.fillStyle = "rgba(10, 12, 8, 0.16)";
  ctx.fillRect(0, 0, canvas.width, 36);
  ctx.fillStyle = "#f5e6b8";
  ctx.font = '700 20px "Rajdhani"';
  ctx.fillText(`Mission Zone`, 18, 24);
}

function render() {
  drawBackground();
  drawPlatforms();
  drawFinishMarker();
  drawCoins();
  drawEnemies();
  drawPlayer();
  drawOverlay();
}

function gameLoop() {
  if (!state.running) {
    return;
  }

  handleInput();
  applyPhysics();
  updateObjects();
  updateCamera();
  render();
  requestAnimationFrame(gameLoop);
}

function queueJump() {
  state.touchJumpQueued = true;
}

function bindControls() {
  window.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      state.keys.left = true;
    } else if (event.key === "ArrowRight") {
      state.keys.right = true;
    } else if (event.key === " " || event.key === "ArrowUp") {
      event.preventDefault();
      queueJump();
    }
  });

  window.addEventListener("keyup", (event) => {
    if (event.key === "ArrowLeft") {
      state.keys.left = false;
    } else if (event.key === "ArrowRight") {
      state.keys.right = false;
    }
  });

  controlButtons.forEach((button) => {
    const control = button.dataset.control;
    const press = (event) => {
      event.preventDefault();
      if (control === "left") {
        state.keys.left = true;
      } else if (control === "right") {
        state.keys.right = true;
      } else if (control === "jump") {
        queueJump();
      }
    };

    const release = (event) => {
      event.preventDefault();
      if (control === "left") {
        state.keys.left = false;
      } else if (control === "right") {
        state.keys.right = false;
      }
    };

    button.addEventListener("touchstart", press, { passive: false });
    button.addEventListener("touchend", release, { passive: false });
    button.addEventListener("mousedown", press);
    button.addEventListener("mouseup", release);
    button.addEventListener("mouseleave", release);
  });
}

playerForm.addEventListener("submit", (event) => {
  event.preventDefault();
  state.playerName = playerNameInput.value.trim() || "Guest";
  showScreen(gameScreen);
  resetGame();
  state.running = true;
  audioContext = audioContext || createAudioContext();
  startMusic();
  render();
  requestAnimationFrame(gameLoop);
});

bindControls();
showScreen(introScreen);
