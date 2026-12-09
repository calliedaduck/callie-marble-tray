(() => {
  'use strict';

  const canvas = document.getElementById('tray-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const STORAGE_KEY = 'callie-marble-tray:v1';
  const LOGICAL_WIDTH = 720;
  const LOGICAL_HEIGHT = 480;
  const TRAY_PADDING = 30;
  const MARBLE_RADIUS = 18;
  const GRID_STEP = 48;

  const MARBLE_ORDER = ['seaglass', 'amber', 'cobalt', 'milk', 'moss', 'smoke'];

  const MARBLE_TYPES = {
    seaglass: {
      name: 'Sea Glass',
      core: '#8ec5b6',
      mid: '#5a9c8e',
      deep: '#2f6157',
      caustic: 'rgba(154, 232, 212, 0.52)',
      causticCore: 'rgba(232, 255, 248, 0.82)',
      opacity: 0.86
    },
    amber: {
      name: 'Amber',
      core: '#f2b857',
      mid: '#cc7c24',
      deep: '#783c0b',
      caustic: 'rgba(255, 188, 72, 0.56)',
      causticCore: 'rgba(255, 244, 206, 0.85)',
      opacity: 0.88
    },
    cobalt: {
      name: 'Cobalt',
      core: '#5c8df6',
      mid: '#2952b8',
      deep: '#102463',
      caustic: 'rgba(108, 162, 255, 0.54)',
      causticCore: 'rgba(218, 236, 255, 0.82)',
      opacity: 0.88
    },
    milk: {
      name: 'Milk Glass',
      core: '#f8f5ee',
      mid: '#dfd8ca',
      deep: '#a69d8e',
      caustic: 'rgba(255, 250, 238, 0.28)',
      causticCore: 'rgba(255, 253, 248, 0.44)',
      opacity: 0.96
    },
    moss: {
      name: 'Moss',
      core: '#89a874',
      mid: '#567544',
      deep: '#2b4020',
      caustic: 'rgba(164, 206, 134, 0.50)',
      causticCore: 'rgba(234, 250, 218, 0.78)',
      opacity: 0.87
    },
    smoke: {
      name: 'Smoked Quartz',
      core: '#a89f96',
      mid: '#6e655d',
      deep: '#38322d',
      caustic: 'rgba(212, 198, 182, 0.38)',
      causticCore: 'rgba(250, 242, 232, 0.65)',
      opacity: 0.84
    }
  };

  const state = {
    marbles: [],
    selectedType: 'seaglass',
    placementMode: 'freeform',
    azimuth: 135,
    elevation: 35,
    dragIndex: -1,
    dragOffsetX: 0,
    dragOffsetY: 0,
    hasDragged: false,
    hoverIndex: -1
  };

  const marbleCountEl = document.getElementById('marble-count');
  const lightReadoutEl = document.getElementById('light-readout');
  const azimuthInput = document.getElementById('light-azimuth');
  const elevationInput = document.getElementById('light-elevation');
  const azimuthValueEl = document.getElementById('azimuth-value');
  const elevationValueEl = document.getElementById('elevation-value');
  const swatchButtons = Array.from(document.querySelectorAll('.swatch[data-marble]'));
  const modeButtons = Array.from(document.querySelectorAll('[data-mode]'));
  const clearButton = document.getElementById('clear-tray');

  function setupCanvasResolution() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = LOGICAL_WIDTH * dpr;
    canvas.height = LOGICAL_HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function clampToTray(x, y) {
    const minX = TRAY_PADDING + MARBLE_RADIUS;
    const maxX = LOGICAL_WIDTH - TRAY_PADDING - MARBLE_RADIUS;
    const minY = TRAY_PADDING + MARBLE_RADIUS;
    const maxY = LOGICAL_HEIGHT - TRAY_PADDING - MARBLE_RADIUS;
    return {
      x: Math.max(minX, Math.min(maxX, x)),
      y: Math.max(minY, Math.min(maxY, y))
    };
  }

  function snapPosition(x, y) {
    if (state.placementMode !== 'grid') {
      return clampToTray(x, y);
    }
    const startX = TRAY_PADDING + GRID_STEP / 2;
    const startY = TRAY_PADDING + GRID_STEP / 2;
    const snappedX = Math.round((x - startX) / GRID_STEP) * GRID_STEP + startX;
    const snappedY = Math.round((y - startY) / GRID_STEP) * GRID_STEP + startY;
    return clampToTray(snappedX, snappedY);
  }

  function saveState() {
    try {
      const payload = {
        marbles: state.marbles.map((m) => ({
          x: Math.round(m.x * 10) / 10,
          y: Math.round(m.y * 10) / 10,
          type: m.type
        })),
        selectedType: state.selectedType,
        placementMode: state.placementMode,
        azimuth: state.azimuth,
        elevation: state.elevation
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (_) {
      // Ignore storage quota or privacy-mode errors
    }
  }

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        state.marbles = [
          { x: 240, y: 210, type: 'seaglass' },
          { x: 336, y: 258, type: 'amber' },
          { x: 420, y: 196, type: 'cobalt' }
        ];
        return;
      }
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.marbles)) {
        state.marbles = parsed.marbles
          .filter((m) => m && typeof m.x === 'number' && typeof m.y === 'number' && MARBLE_TYPES[m.type])
          .map((m) => {
            const pos = clampToTray(m.x, m.y);
            return { x: pos.x, y: pos.y, type: m.type };
          });
      }
      if (parsed && MARBLE_TYPES[parsed.selectedType]) {
        state.selectedType = parsed.selectedType;
      }
      if (parsed && (parsed.placementMode === 'freeform' || parsed.placementMode === 'grid')) {
        state.placementMode = parsed.placementMode;
      }
      if (parsed && typeof parsed.azimuth === 'number' && !Number.isNaN(parsed.azimuth)) {
        state.azimuth = ((Math.round(parsed.azimuth) % 360) + 360) % 360;
      }
      if (parsed && typeof parsed.elevation === 'number' && !Number.isNaN(parsed.elevation)) {
        state.elevation = Math.max(10, Math.min(80, Math.round(parsed.elevation)));
      }
    } catch (_) {
      // Fallback to default state
    }
  }

  function updateUI() {
    const count = state.marbles.length;
    if (marbleCountEl) {
      marbleCountEl.textContent = `${count} ${count === 1 ? 'marble' : 'marbles'}`;
    }
    if (lightReadoutEl) {
      lightReadoutEl.textContent = `${state.azimuth}\u00B0 \u00B7 ${state.elevation}\u00B0`;
    }
    if (azimuthInput) azimuthInput.value = String(state.azimuth);
    if (elevationInput) elevationInput.value = String(state.elevation);
    if (azimuthValueEl) azimuthValueEl.textContent = `${state.azimuth}\u00B0`;
    if (elevationValueEl) elevationValueEl.textContent = `${state.elevation}\u00B0`;

    swatchButtons.forEach((btn) => {
      const active = btn.dataset.marble === state.selectedType;
      btn.classList.toggle('is-selected', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    modeButtons.forEach((btn) => {
      const active = btn.dataset.mode === state.placementMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function getLightVector() {
    const azRad = (state.azimuth * Math.PI) / 180;
    const elRad = (state.elevation * Math.PI) / 180;
    const dx = -Math.cos(azRad);
    const dy = -Math.sin(azRad);
    const lengthScale = 1 / Math.tan(elRad);
    return { dx, dy, lengthScale, azRad, elRad };
  }

  function drawTrayBackground() {
    ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    const bgGrad = ctx.createLinearGradient(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    bgGrad.addColorStop(0, '#ebe3d3');
    bgGrad.addColorStop(1, '#dfd4c0');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    ctx.strokeStyle = 'rgba(116, 85, 50, 0.14)';
    ctx.lineWidth = 1;
    ctx.strokeRect(TRAY_PADDING - 8, TRAY_PADDING - 8, LOGICAL_WIDTH - (TRAY_PADDING - 8) * 2, LOGICAL_HEIGHT - (TRAY_PADDING - 8) * 2);

    if (state.placementMode === 'grid') {
      ctx.fillStyle = 'rgba(110, 100, 89, 0.24)';
      for (let gx = TRAY_PADDING + GRID_STEP / 2; gx <= LOGICAL_WIDTH - TRAY_PADDING; gx += GRID_STEP) {
        for (let gy = TRAY_PADDING + GRID_STEP / 2; gy <= LOGICAL_HEIGHT - TRAY_PADDING; gy += GRID_STEP) {
          ctx.beginPath();
          ctx.arc(gx, gy, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawShadowAndCaustic(marble, light) {
    const spec = MARBLE_TYPES[marble.type] || MARBLE_TYPES.seaglass;
    const dist = MARBLE_RADIUS * 0.9 * light.lengthScale;
    const sx = marble.x + light.dx * dist;
    const sy = marble.y + light.dy * dist;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(light.azRad + Math.PI);
    const stretch = Math.min(2.6, 1 + 0.45 * light.lengthScale);
    ctx.scale(stretch, 1);

    const shadowGrad = ctx.createRadialGradient(0, 0, MARBLE_RADIUS * 0.2, 0, 0, MARBLE_RADIUS * 1.15);
    shadowGrad.addColorStop(0, 'rgba(44, 34, 24, 0.30)');
    shadowGrad.addColorStop(0.6, 'rgba(44, 34, 24, 0.14)');
    shadowGrad.addColorStop(1, 'rgba(44, 34, 24, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.arc(0, 0, MARBLE_RADIUS * 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const causticDist = dist * 1.28;
    const cx = marble.x + light.dx * causticDist;
    const cy = marble.y + light.dy * causticDist;

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const cGrad = ctx.createRadialGradient(cx, cy, 1, cx, cy, MARBLE_RADIUS * 0.95);
    cGrad.addColorStop(0, spec.causticCore);
    cGrad.addColorStop(0.42, spec.caustic);
    cGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, MARBLE_RADIUS * 0.95, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMarble(marble, index, light) {
    const spec = MARBLE_TYPES[marble.type] || MARBLE_TYPES.seaglass;
    const { x, y } = marble;
    const hx = x - light.dx * (MARBLE_RADIUS * 0.36);
    const hy = y - light.dy * (MARBLE_RADIUS * 0.36);

    ctx.save();
    ctx.globalAlpha = spec.opacity;

    const bodyGrad = ctx.createRadialGradient(hx, hy, MARBLE_RADIUS * 0.12, x, y, MARBLE_RADIUS);
    bodyGrad.addColorStop(0, spec.core);
    bodyGrad.addColorStop(0.62, spec.mid);
    bodyGrad.addColorStop(1, spec.deep);

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(x, y, MARBLE_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.beginPath();
    ctx.arc(hx, hy, MARBLE_RADIUS * 0.22, 0, Math.PI * 2);
    ctx.fill();

    if (index === state.hoverIndex || index === state.dragIndex) {
      ctx.strokeStyle = 'rgba(44, 38, 32, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, MARBLE_RADIUS + 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  function render() {
    const light = getLightVector();
    drawTrayBackground();
    state.marbles.forEach((m) => drawShadowAndCaustic(m, light));
    state.marbles.forEach((m, i) => drawMarble(m, i, light));
  }

  function getCanvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = LOGICAL_WIDTH / rect.width;
    const scaleY = LOGICAL_HEIGHT / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY
    };
  }

  function findMarbleAt(x, y) {
    for (let i = state.marbles.length - 1; i >= 0; i -= 1) {
      const m = state.marbles[i];
      const dx = x - m.x;
      const dy = y - m.y;
      if (dx * dx + dy * dy <= (MARBLE_RADIUS + 3) * (MARBLE_RADIUS + 3)) {
        return i;
      }
    }
    return -1;
  }

  function setSelectedType(type) {
    if (!MARBLE_TYPES[type]) return;
    state.selectedType = type;
    updateUI();
    saveState();
  }

  function setPlacementMode(mode) {
    if (mode !== 'freeform' && mode !== 'grid') return;
    state.placementMode = mode;
    updateUI();
    render();
    saveState();
  }

  function clearTray() {
    state.marbles = [];
    state.hoverIndex = -1;
    state.dragIndex = -1;
    updateUI();
    render();
    saveState();
  }

  canvas.addEventListener('pointerdown', (event) => {
    const pt = getCanvasPoint(event);
    const hitIndex = findMarbleAt(pt.x, pt.y);

    if (event.button === 2 || event.shiftKey) {
      if (hitIndex !== -1) {
        state.marbles.splice(hitIndex, 1);
        state.hoverIndex = -1;
        updateUI();
        render();
        saveState();
      }
      return;
    }

    if (hitIndex !== -1) {
      state.dragIndex = hitIndex;
      state.dragOffsetX = pt.x - state.marbles[hitIndex].x;
      state.dragOffsetY = pt.y - state.marbles[hitIndex].y;
      state.hasDragged = false;
      canvas.setPointerCapture(event.pointerId);
      return;
    }

    const pos = snapPosition(pt.x, pt.y);
    state.marbles.push({ x: pos.x, y: pos.y, type: state.selectedType });
    updateUI();
    render();
    saveState();
  });

  canvas.addEventListener('pointermove', (event) => {
    const pt = getCanvasPoint(event);
    if (state.dragIndex !== -1) {
      const pos = snapPosition(pt.x - state.dragOffsetX, pt.y - state.dragOffsetY);
      state.marbles[state.dragIndex].x = pos.x;
      state.marbles[state.dragIndex].y = pos.y;
      state.hasDragged = true;
      render();
      return;
    }

    const hitIndex = findMarbleAt(pt.x, pt.y);
    if (hitIndex !== state.hoverIndex) {
      state.hoverIndex = hitIndex;
      canvas.style.cursor = hitIndex !== -1 ? 'grab' : 'crosshair';
      render();
    }
  });

  canvas.addEventListener('pointerup', () => {
    if (state.dragIndex !== -1) {
      state.dragIndex = -1;
      if (state.hasDragged) {
        saveState();
      }
      render();
    }
  });

  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
  });

  swatchButtons.forEach((btn) => {
    btn.addEventListener('click', () => setSelectedType(btn.dataset.marble));
  });

  modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => setPlacementMode(btn.dataset.mode));
  });

  if (azimuthInput) {
    azimuthInput.addEventListener('input', () => {
      state.azimuth = Number(azimuthInput.value);
      updateUI();
      render();
      saveState();
    });
  }

  if (elevationInput) {
    elevationInput.addEventListener('input', () => {
      state.elevation = Number(elevationInput.value);
      updateUI();
      render();
      saveState();
    });
  }

  if (clearButton) {
    clearButton.addEventListener('click', clearTray);
  }

  window.addEventListener('keydown', (event) => {
    const tag = event.target && event.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      return;
    }

    if (event.key >= '1' && event.key <= '6') {
      const type = MARBLE_ORDER[Number(event.key) - 1];
      if (type) setSelectedType(type);
      return;
    }

    const lower = event.key.toLowerCase();
    if (lower === 'g') {
      setPlacementMode(state.placementMode === 'grid' ? 'freeform' : 'grid');
    } else if (lower === 'c') {
      clearTray();
    } else if (lower === 'r') {
      state.azimuth = 135;
      state.elevation = 35;
      updateUI();
      render();
      saveState();
    } else if (event.key === 'Backspace' || event.key === 'Delete') {
      if (state.hoverIndex !== -1) {
        state.marbles.splice(state.hoverIndex, 1);
        state.hoverIndex = -1;
      } else if (state.marbles.length > 0) {
        state.marbles.pop();
      }
      updateUI();
      render();
      saveState();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      state.azimuth = (state.azimuth - 5 + 360) % 360;
      updateUI();
      render();
      saveState();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      state.azimuth = (state.azimuth + 5) % 360;
      updateUI();
      render();
      saveState();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      state.elevation = Math.min(80, state.elevation + 3);
      updateUI();
      render();
      saveState();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      state.elevation = Math.max(10, state.elevation - 3);
      updateUI();
      render();
      saveState();
    }
  });

  window.addEventListener('resize', () => {
    setupCanvasResolution();
    render();
  });

  setupCanvasResolution();
  loadState();
  updateUI();
  render();
})();
