import './styles.css';

/* ===========================
   GAME STATE
   =========================== */

interface GameElement {
  id: string;
  type: 'food' | 'pollution' | 'algae';
  emoji: string;
  points: number;
  el: HTMLButtonElement;
  timeout: ReturnType<typeof setTimeout>;
}

let score = 0;
let timeLeft = 30;
let timerInterval: ReturnType<typeof setInterval> | null = null;
let spawnInterval: ReturnType<typeof setInterval> | null = null;
let activeElements: Map<string, GameElement> = new Map();
let elementCounter = 0;
let isPlaying = false;
let isHighContrast = false;

/* ===========================
   ELEMENT DEFINITIONS
   =========================== */

const ELEMENT_TYPES: {
  type: 'food' | 'pollution' | 'algae';
  emojis: string[];
  points: number;
  label: string;
}[] = [
  { type: 'food',      emojis: ['🐟', '🍃', '🐟', '🍃'], points: +10, label: '+10' },
  { type: 'pollution', emojis: ['💩', '🛢️', '💩', '🛢️'], points: +15, label: '+15' },
  { type: 'algae',     emojis: ['🦠'],                     points: -15, label: '-15' },
];

const WEIGHTS = [45, 35, 20]; // food, pollution, algae spawn weights

function pickRandomType() {
  const roll = Math.random() * 100;
  if (roll < WEIGHTS[0]) return ELEMENT_TYPES[0];
  if (roll < WEIGHTS[0] + WEIGHTS[1]) return ELEMENT_TYPES[1];
  return ELEMENT_TYPES[2];
}

/* ===========================
   DOM REFERENCES
   =========================== */

function getEl<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

/* ===========================
   SCREEN MANAGEMENT
   =========================== */

function showScreen(name: 'start' | 'game' | 'end') {
  document.querySelectorAll<HTMLElement>('.screen').forEach(s => {
    s.classList.remove('active');
  });
  getEl(`${name}-screen`).classList.add('active');
}

/* ===========================
   CONTRAST TOGGLE
   =========================== */

function setupContrastToggle() {
  const btn = getEl('contrast-btn');
  btn.addEventListener('click', () => {
    isHighContrast = !isHighContrast;
    document.body.classList.toggle('high-contrast', isHighContrast);
    btn.textContent = isHighContrast ? '🔆 Modo Normal' : '⬛ Alto Contraste';
    btn.setAttribute('aria-pressed', String(isHighContrast));
  });
}

/* ===========================
   TANK DECORATIONS
   =========================== */

function spawnBubbles(tank: HTMLElement) {
  for (let i = 0; i < 8; i++) {
    const b = document.createElement('div');
    b.className = 'bubble';
    const size = 4 + Math.random() * 10;
    b.style.cssText = `
      width: ${size}px;
      height: ${size}px;
      left: ${10 + Math.random() * 80}%;
      bottom: ${8 + Math.random() * 30}%;
      animation-duration: ${4 + Math.random() * 5}s;
      animation-delay: ${Math.random() * 4}s;
    `;
    tank.appendChild(b);
  }
}

function spawnSeaweed(tank: HTMLElement) {
  const positions = [8, 18, 30, 42, 58, 70, 82, 92];
  const colors = ['#2d7a4f', '#3a9660', '#256840', '#4aad78', '#1f5c3a', '#337a55'];
  positions.forEach((pos, i) => {
    const s = document.createElement('div');
    s.className = 'seaweed';
    const height = 40 + Math.random() * 60;
    s.style.cssText = `
      left: ${pos}%;
      height: ${height}px;
      background: ${colors[i % colors.length]};
      animation-delay: ${Math.random() * 2}s;
      animation-duration: ${2 + Math.random() * 2}s;
    `;
    tank.appendChild(s);
  });
}

function spawnDecoFish(tank: HTMLElement) {
  const fishEmojis = ['🐠', '🐡', '🦈', '🐬'];
  fishEmojis.forEach((emoji, i) => {
    const f = document.createElement('div');
    f.className = 'deco-fish';
    const top = 15 + Math.random() * 55;
    const duration = 18 + Math.random() * 20;
    const delay = -Math.random() * duration;
    const mirrored = Math.random() > 0.5;
    f.style.cssText = `
      top: ${top}%;
      font-size: ${1.2 + Math.random() * 0.8}rem;
      animation-duration: ${duration}s;
      animation-delay: ${delay}s;
      ${mirrored ? 'transform: scaleX(-1);' : ''}
    `;
    f.textContent = emoji;
    tank.appendChild(f);
  });
}

/* ===========================
   ELEMENT SPAWNING
   =========================== */

function getRandomPosition(tank: HTMLElement, elSize: number) {
  const tankW = tank.clientWidth;
  const tankH = tank.clientHeight;
  const margin = 10;
  const sandH = 48;

  const maxX = tankW - elSize - margin;
  const maxY = tankH - elSize - sandH - margin;

  return {
    x: margin + Math.random() * maxX,
    y: margin + Math.random() * maxY,
  };
}

function showFeedback(tank: HTMLElement, x: number, y: number, label: string, positive: boolean) {
  const pop = document.createElement('div');
  pop.className = `feedback-pop ${positive ? 'positive' : 'negative'}`;
  pop.textContent = label;
  pop.style.left = `${x}px`;
  pop.style.top = `${y}px`;
  tank.appendChild(pop);
  setTimeout(() => pop.remove(), 850);
}

function showToast(msg: string) {
  const toast = getEl('feedback-toast');
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2500);
}

function spawnElement() {
  if (!isPlaying) return;
  const tank = getEl<HTMLElement>('tank');

  if (activeElements.size >= 7) return;

  const def = pickRandomType();
  const emoji = def.emojis[Math.floor(Math.random() * def.emojis.length)];
  const id = `el-${elementCounter++}`;
  const pos = getRandomPosition(tank, 68);

  const btn = document.createElement('button');
  btn.className = `element-btn type-${def.type}`;
  btn.id = id;
  btn.setAttribute('aria-label',
    def.type === 'food' ? `Ração Ecológica — clique para alimentar (+10 pontos)` :
    def.type === 'pollution' ? `Sujeira/Poluição — clique para limpar (+15 pontos)` :
    `Alga Tóxica — NÃO clique! (-15 pontos)`
  );
  btn.textContent = emoji;
  btn.style.left = `${pos.x}px`;
  btn.style.top = `${pos.y}px`;

  const disappearDelay = 1800 + Math.random() * 1500;
  const timeout = setTimeout(() => removeElement(id, false), disappearDelay);

  const entry: GameElement = { id, type: def.type, emoji, points: def.points, el: btn, timeout };
  activeElements.set(id, entry);

  btn.addEventListener('click', () => handleClick(id));
  tank.appendChild(btn);
}

function removeElement(id: string, clicked: boolean) {
  const entry = activeElements.get(id);
  if (!entry) return;

  clearTimeout(entry.timeout);
  activeElements.delete(id);

  if (clicked) {
    entry.el.classList.add('clicked');
    setTimeout(() => entry.el.remove(), 300);
  } else {
    entry.el.remove();
  }
}

function handleClick(id: string) {
  if (!isPlaying) return;
  const entry = activeElements.get(id);
  if (!entry) return;

  const rect = entry.el.getBoundingClientRect();
  const tank = getEl<HTMLElement>('tank');
  const tankRect = tank.getBoundingClientRect();
  const cx = rect.left - tankRect.left + rect.width / 2 - 24;
  const cy = rect.top - tankRect.top;

  score += entry.points;
  if (score < 0) score = 0;
  updateHUD();

  const isPositive = entry.points > 0;
  const label = isPositive ? `+${entry.points}` : `${entry.points}`;
  showFeedback(tank, cx, cy, label, isPositive);

  if (!isPositive) {
    showToast('🦠 Algas tóxicas precisam de tratamento biológico, não remoção manual!');
  }

  removeElement(id, true);
}

/* ===========================
   HUD
   =========================== */

function updateHUD() {
  const scoreEl = getEl('score-display');
  const timerEl = getEl('timer-display');

  scoreEl.textContent = String(score);
  timerEl.textContent = String(timeLeft);

  if (timeLeft <= 8) {
    timerEl.classList.add('urgent');
  } else {
    timerEl.classList.remove('urgent');
  }
}

/* ===========================
   GAME LIFECYCLE
   =========================== */

function startGame() {
  score = 0;
  timeLeft = 30;
  isPlaying = true;
  activeElements.clear();
  elementCounter = 0;

  showScreen('game');
  updateHUD();

  const tank = getEl<HTMLElement>('tank');
  tank.querySelectorAll('.element-btn').forEach(el => el.remove());
  tank.querySelectorAll('.bubble').forEach(el => el.remove());
  tank.querySelectorAll('.seaweed').forEach(el => el.remove());
  tank.querySelectorAll('.deco-fish').forEach(el => el.remove());

  spawnBubbles(tank);
  spawnSeaweed(tank);
  spawnDecoFish(tank);

  spawnInterval = setInterval(spawnElement, 700);
  timerInterval = setInterval(() => {
    timeLeft--;
    updateHUD();
    if (timeLeft <= 0) endGame();
  }, 1000);
}

function endGame() {
  isPlaying = false;

  if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
  if (spawnInterval) { clearInterval(spawnInterval); spawnInterval = null; }

  activeElements.forEach((_, id) => removeElement(id, false));
  activeElements.clear();

  const finalEl = getEl('final-score');
  finalEl.textContent = String(score);

  const msgEl = getEl('score-msg');
  let trophy = '🐟';
  let msg = '';
  if (score >= 200) {
    trophy = '🏆';
    msg = 'Incrível! Você é um verdadeiro Guardião da Água!';
  } else if (score >= 120) {
    trophy = '🥇';
    msg = 'Ótimo trabalho! Os peixes agradecem!';
  } else if (score >= 60) {
    trophy = '🥈';
    msg = 'Bom começo! Continue cuidando do tanque!';
  } else {
    trophy = '🐠';
    msg = 'Continue praticando para dominar a piscicultura!';
  }

  getEl('end-trophy').textContent = trophy;
  msgEl.textContent = msg;

  showScreen('end');
}

/* ===========================
   INIT
   =========================== */

export function initGame() {
  document.body.innerHTML = `
    <!-- Top Bar -->
    <div id="top-bar" role="banner">
      <button id="contrast-btn" aria-pressed="false" aria-label="Alternar Modo de Alto Contraste">
        ⬛ Alto Contraste
      </button>
    </div>

    <!-- Main Wrapper -->
    <main id="game-wrapper">

      <!-- START SCREEN -->
      <section id="start-screen" class="screen active" aria-label="Tela Inicial">
        <div class="game-logo" aria-hidden="true">🐟</div>
        <h1 class="game-title">Guardiões da Água</h1>
        <p class="game-subtitle">Piscicultura Sustentável · Agrinho 2026</p>

        <div class="intro-card">
          <h2>Como Jogar</h2>
          <ul class="rules-list">
            <li>
              <span class="rule-icon">🐟</span>
              <span class="rule-text">
                <strong>Ração Ecológica</strong> (🐟 / 🍃): Clique para alimentar os peixes
                <strong>+10 pts</strong>
              </span>
            </li>
            <li>
              <span class="rule-icon">💩</span>
              <span class="rule-text">
                <strong>Sujeira / Poluição</strong> (💩 / 🛢️): Clique para limpar o tanque
                <strong>+15 pts</strong>
              </span>
            </li>
            <li class="rule-danger">
              <span class="rule-icon">🦠</span>
              <span class="rule-text">
                <strong>Algas Tóxicas</strong> (🦠): <strong>NÃO clique!</strong> Elas fazem parte do ecossistema
                <strong>−15 pts</strong>
              </span>
            </li>
          </ul>
        </div>

        <button id="start-btn" aria-label="Iniciar o jogo">🎮 Iniciar Jogo</button>
      </section>

      <!-- GAME SCREEN -->
      <section id="game-screen" class="screen" aria-label="Área do Jogo" aria-live="polite">
        <div class="hud" role="status" aria-label="Painel do jogo">
          <div class="hud-item">
            <span class="hud-label">Pontuação</span>
            <span class="hud-value" id="score-display" aria-label="Pontuação atual">0</span>
          </div>
          <div class="hud-item">
            <span class="hud-label" aria-hidden="true">🐟 Guardiões da Água</span>
          </div>
          <div class="hud-item">
            <span class="hud-label">Tempo</span>
            <span class="hud-value" id="timer-display" aria-label="Tempo restante em segundos">30</span>
          </div>
        </div>

        <div id="tank" role="application" aria-label="Tanque de peixes — clique nos elementos que aparecem"></div>
      </section>

      <!-- END SCREEN -->
      <section id="end-screen" class="screen" aria-label="Tela de Resultados">
        <div class="end-trophy" id="end-trophy" aria-hidden="true">🏆</div>
        <h2 class="end-title">Fim de Tempo!</h2>

        <div class="final-score-card">
          <div class="final-score-label">Sua Pontuação Final</div>
          <div class="final-score-number" id="final-score" aria-live="polite">0</div>
          <div class="score-msg" id="score-msg"></div>
        </div>

        <div class="educational-card">
          <h3>🌊 Sabia que...</h3>
          <p>
            A tecnologia na <strong>piscicultura sustentável</strong> utiliza sistemas de
            monitoramento inteligente para controlar a qualidade da água, o oxigênio e a
            alimentação dos peixes. Isso garante a produção de tilápias saudáveis, mantendo
            a água dos rios <strong>limpa e oxigenada</strong>, sem causar impactos ao
            meio ambiente. Sensores, drones e tratamento biológico substituem intervenções
            manuais agressivas — como na vida real, o equilíbrio do ecossistema é a chave!
          </p>
        </div>

        <div class="end-buttons">
          <button id="replay-btn" aria-label="Jogar novamente">🔄 Jogar Novamente</button>
        </div>
      </section>

    </main>

    <!-- Feedback Toast -->
    <div id="feedback-toast" role="alert" aria-live="assertive"></div>
  `;

  setupContrastToggle();
  getEl('start-btn').addEventListener('click', startGame);
  getEl('replay-btn').addEventListener('click', startGame);
}
