// ═══════════════════════════════════════════════════════
// Template Catalog — script.js
// ═══════════════════════════════════════════════════════

const fullscreen = document.getElementById('fullscreen');
const topBar     = document.getElementById('topBar');
const dotCanvas  = document.getElementById('dotCanvas');

// ═══════════════════════════════════════════════════════
// Fullscreen — fade to black, then reveal template
// ═══════════════════════════════════════════════════════

function openTemplate() {
  fullscreen.classList.add('active');
  dotCanvas.style.opacity = '0';
}

function closeTemplate(e) {
  e.stopPropagation();
  fullscreen.classList.remove('active');
  topBar.classList.remove('visible');
  dotCanvas.style.opacity = '1';
}

// Show top bar only in fullscreen when cursor is near top
document.addEventListener('mousemove', (e) => {
  if (!fullscreen.classList.contains('active')) return;
  if (e.clientY <= 60) {
    topBar.classList.add('visible');
  } else {
    topBar.classList.remove('visible');
  }
});

// ═══════════════════════════════════════════════════════
// Interactive Dot Grid
// ═══════════════════════════════════════════════════════

class DotGrid {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dots = [];

    // Config
    this.spacing = 28;
    this.dotRadius = 1.5;
    this.baseOpacity = 0.12;
    this.dotColor = [155, 155, 155]; // RGB gray

    // Mouse state
    this.mouseX = -9999;
    this.mouseY = -9999;
    this.isMoving = false;
    this.settleTimer = null;

    // Grid bounds (vertical band)
    this.gridTop = 0;
    this.gridBottom = 0;

    // Pause when fullscreen is open
    this.paused = false;

    this._init();
  }

  _init() {
    this._resize();
    this._bindEvents();
    this._loop();
  }

  // ── Build / rebuild dot array ─────────────────────────
  _resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;

    this.gridTop = this.canvas.height * 0.55 - 2 * this.spacing;
    this.gridBottom = this.canvas.height * 0.55 + 2 * this.spacing;

    this._createDots();
  }

  _createDots() {
    this.dots = [];
    const cols = Math.ceil(this.canvas.width / this.spacing) + 1;
    const rows = Math.ceil((this.gridBottom - this.gridTop) / this.spacing) + 1;

    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const ox = c * this.spacing;
        const oy = this.gridTop + r * this.spacing;
        this.dots.push({
          ox, oy,          // original position
          y: oy,           // current rendered Y
          targetY: oy,     // target Y (lerped toward)
          opacity: this.baseOpacity,
          targetOpacity: this.baseOpacity,
        });
      }
    }
  }

  // ── Events ────────────────────────────────────────────
  _bindEvents() {
    document.addEventListener('mousemove', (e) => {
      if (this.paused) return;

      this.mouseX = e.clientX;
      this.mouseY = e.clientY;
      this.isMoving = true;

      clearTimeout(this.settleTimer);
      this.settleTimer = setTimeout(() => {
        this.isMoving = false;
      }, 3000);
    });

    window.addEventListener('resize', () => this._resize());
  }

  /** Call from outside to pause / resume */
  setPaused(v) { this.paused = v; }

  // ── Physics update ────────────────────────────────────
  _update() {
    const mouseIn = this.mouseY >= this.gridTop && this.mouseY <= this.gridBottom;

    for (let i = 0; i < this.dots.length; i++) {
      const d = this.dots[i];

      if (!this.isMoving || this.paused) {
        // ── Settled or paused → return to origin
        d.targetY = d.oy;
        d.targetOpacity = this.baseOpacity;

      } else if (mouseIn) {
        // ── Cursor inside the grid → fade nearby dots
        const dx = d.ox - this.mouseX;
        const dy = d.oy - this.mouseY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const radius = 90;

        if (dist < radius) {
          const t = dist / radius;
          d.targetOpacity = this.baseOpacity * t * t;
        } else {
          d.targetOpacity = this.baseOpacity;
        }
        d.targetY = d.oy;

      } else {
        // ── Cursor above / below the grid → wave
        const dx = d.ox - this.mouseX;
        const hDist = Math.abs(dx);

        // Horizontal Gaussian falloff
        const hSigma = 150;
        const hInfl = Math.exp(-(hDist * hDist) / (2 * hSigma * hSigma));

        let distFromEdge, direction, edgeY;
        if (this.mouseY < this.gridTop) {
          distFromEdge = this.gridTop - this.mouseY;
          direction = -1;   // pull dots UP
          edgeY = this.gridTop;
        } else {
          distFromEdge = this.mouseY - this.gridBottom;
          direction = 1;    // pull dots DOWN
          edgeY = this.gridBottom;
        }

        // Vertical falloff — dots nearest the edge deform most
        const vSigma = 70;
        const vDist = Math.abs(d.oy - edgeY);
        const vInfl = Math.exp(-(vDist * vDist) / (2 * vSigma * vSigma));

        // Wave height ∝ distance from grid, capped
        const waveH = Math.min(distFromEdge * 0.45, 130);

        d.targetY = d.oy + direction * waveH * hInfl * vInfl;
        d.targetOpacity = this.baseOpacity;
      }

      // Lerp
      d.y += (d.targetY - d.y) * 0.065;
      d.opacity += (d.targetOpacity - d.opacity) * 0.12;
    }
  }

  // ── Draw ──────────────────────────────────────────────
  _draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    const [r, g, b] = this.dotColor;
    const rad = this.dotRadius;

    for (let i = 0; i < this.dots.length; i++) {
      const d = this.dots[i];
      if (d.opacity < 0.004) continue;

      ctx.globalAlpha = d.opacity;
      ctx.beginPath();
      ctx.arc(d.ox, d.y, rad, 0, 6.2832);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fill();
    }

    ctx.globalAlpha = 1;
  }

  // ── Loop ──────────────────────────────────────────────
  _loop() {
    this._update();
    this._draw();
    requestAnimationFrame(() => this._loop());
  }
}

// ═══════════════════════════════════════════════════════
// Init
// ═══════════════════════════════════════════════════════

const grid = new DotGrid(dotCanvas);

// Sync dot grid pause with fullscreen state
const _origOpen = openTemplate;
const _origClose = closeTemplate;

window.openTemplate = function () {
  fullscreen.classList.add('active');
  dotCanvas.style.opacity = '0';
  grid.setPaused(true);
};

window.closeTemplate = function (e) {
  e.stopPropagation();
  fullscreen.classList.remove('active');
  topBar.classList.remove('visible');
  dotCanvas.style.opacity = '1';
  grid.setPaused(false);
};
