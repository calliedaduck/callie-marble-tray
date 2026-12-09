(() => {
  'use strict';

  const canvas = document.getElementById('tray-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const LOGICAL_WIDTH = 720;
  const LOGICAL_HEIGHT = 480;
  const TRAY_PADDING = 30;
  const MARBLE_RADIUS = 18;
  const GRID_STEP = 48;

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
  const modeButtons = Array.from(document.querySelectorAll('.mode-toggle button, [data-mode]'));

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

  function snapToGrid(x, y) {
    const originX = (LOGICAL_WIDTH % GRID_STEP) / 2 + GRID_STEP / 2;
    const originY = (LOGICAL_HEIGHT % GRID_STEP) / 2 + GRID_STEP / 2;
    const gx = Math.round((x - originX) / GRID_STEP) * GRID_STEP + originX;
    const gy = Math.round((y - originY) / GRID_STEP) * GRID_STEP + originY;
    return clampToTray(gx, gy);
  }

  function resolveCollisions(x, y, ignoreIndex = -1) {
    let pos = clampToTray(x, y);
    const minDist = MARBLE_RADIUS * 2 + 1.5;

    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < state.marbles.length; i++) {
        if (i === ignoreIndex) continue;
        const other = state.marbles[i];
        let dx = pos.x - other.x;
        let dy = pos.y - other.y;
        let dist = Math.hypot(dx, dy);
        if (dist < minDist) {
          if (dist < 0.001) {
            dx = 1;
            dy = 0;
            dist = 1;
          }
          const push = minDist - dist;
          pos.x += (dx / dist) * push;
          pos.y += (dy / dist) * push;
          pos = clampToTray(pos.x, pos.y);
        }
      }
    }
    return pos;
  }

  function getCanvasPoint(evt) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = LOGICAL_WIDTH / rect.width;
    const scaleY = LOGICAL_HEIGHT / rect.height;
    return {
      x: (evt.clientX - rect.left) * scaleX,
      y: (evt.clientY - rect.top) * scaleY
    };
  }

  function findMarbleAt(x, y) {
    for (let i = state.marbles.length - 1; i >= 0; i--) {
      const m = state.marbles[i];
      if (Math.hypot(x - m.x, y - m.y) <= MARBLE_RADIUS + 2) {
        return i;
      }
    }
    return -1;
  }

  function getLightVector() {
    const azRad = (state.azimuth * Math.PI) / 180;
    const elRad = (state.elevation * Math.PI) / 180;
    const shadowLength = MARBLE_RADIUS / Math.tan(elRad);
    // Light comes FROM azimuth; shadow & caustic project opposite
    const dirX = -Math.cos(azRad);
    const dirY = -Math.sin(azRad);
    return {
      azRad,
      elRad,
      dirX,
      dirY,
      shadowLength
    };
  }

  function drawTrayBackground() {
    ctx.fillStyle = '#e5dccb';
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Subtle felt/linen paper grain lines
    ctx.strokeStyle = 'rgba(130, 112, 88, 0.045)';
    ctx.lineWidth = 1;
    for (let x = 24; x < LOGICAL_WIDTH; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, LOGICAL_HEIGHT);
      ctx.stroke();
    }

    if (state.placementMode === 'grid') {
      const originX = (LOGICAL_WIDTH % GRID_STEP) / 2 + GRID_STEP / 2;
      const originY = (LOGICAL_HEIGHT % GRID_STEP) / 2 + GRID_STEP / 2;
      ctx.fillStyle = 'rgba(110, 92, 68, 0.2)';
      for (let gx = originX; gx <= LOGICAL_WIDTH - TRAY_PADDING; gx += GRID_STEP) {
        for (let gy = originY; gy <= LOGICAL_HEIGHT - TRAY_PADDING; gy += GRID_STEP) {
          if (gx < TRAY_PADDING || gy < TRAY_PADDING) continue;
          ctx.beginPath();
          ctx.arc(gx, gy, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawShadowAndCaustic(marble, light) {
    const spec = MARBLE_TYPES[marble.type] || MARBLE_TYPES.seaglass;
    const shadowOffset = light.shadowLength * 0.92;
    const sx = marble.x + light.dirX * shadowOffset;
    const sy = marble.y + light.dirY * shadowOffset;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(light.azRad);

    const rx = MARBLE_RADIUS + light.shadowLength * 0.55;
    const ry = MARBLE_RADIUS * 0.88;
    const grad = ctx.createRadialGradient(0, 0, MARBLE_RADIUS * 0.25, 0, 0, rx);
    grad.addColorStop(0, 'rgba(46, 35, 22, 0.34)');
    grad.addColorStop(0.55, 'rgba(46, 35, 22, 0.16)');
    grad.addColorStop(1, 'rgba(46, 35, 22, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Contact shadow right under the sphere
    const contactGrad = ctx.createRadialGradient(marble.x, marble.y + 2, 2, marble.x, marble.y + 2, MARBLE_RADIUS * 1.05);
    contactGrad.addColorStop(0, 'rgba(38, 28, 16, 0.42)');
    contactGrad.addColorStop(1, 'rgba(38, 28, 16, 0)');
    ctx.fillStyle = contactGrad;
    ctx.beginPath();
    ctx.arc(marble.x, marble.y + 2, MARBLE_RADIUS * 1.05, 0, Math.PI * 2);
    ctx.fill();

    // Caustic focal spot refracted through the glass
    const causticDist = light.shadowLength * 1.08 + MARBLE_RADIUS * 0.2;
    const cx = marble.x + light.dirX * causticDist;
    const cy = marble.y + light.dirY * causticDist;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(cx, cy);
    ctx.rotate(light.azRad);

    const crx = MARBLE_RADIUS * 0.72 + light.shadowLength * 0.18;
    const cry = MARBLE_RADIUS * 0.46;
    const cGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, crx);
    cGrad.addColorStop(0, spec.causticCore);
    cGrad.addColorStop(0.45, spec.caustic);
    cGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, crx, cry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMarble(marble, light, isHovered) {
    const spec = MARBLE_TYPES[marble.type] || MARBLE_TYPES.seaglass;
    const { x, y } = marble;
    const r = MARBLE_RADIUS;

    // Light-facing offset for internal volume
    const lx = -light.dirX * (r * 0.36);
    const ly = -light.dirY * (r * 0.36);

    ctx.save();
    ctx.globalAlpha = spec.opacity;

    const bodyGrad = ctx.createRadialGradient(x + lx, y + ly, r * 0.12, x, y, r);
    bodyGrad.addColorStop(0, spec.core);
    bodyGrad.addColorStop(0.58, spec.mid);
    bodyGrad.addColorStop(1, spec.deep);

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Subtle internal bounce rim on the shadow side
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r - 1, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    // Crisp specular highlight
    const hx = x - light.dirX * (r * 0.42);
    const hy = y - light.dirY * (r * 0.42);
    const specGrad = ctx.createRadialGradient(hx, hy, 0.5, hx, hy, r * 0.38);
    specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    specGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.35)');
    specGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

    ctx.fillStyle = specGrad;
    ctx.beginPath();
    ctx.arc(hx, hy, r * 0.38, 0, Math.PI * 2);
    ctx.fill();

    if (isHovered) {
      ctx.strokeStyle = 'rgba(94, 116, 100, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, r + 3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function render() {
    const light = getLightVector();
    drawTrayBackground();

    for (let i = 0; i < state.marbles.length; i++) {
      drawShadowAndCaustic(state.marbles[i], light);
    }

    for (let i = 0; i < state.marbles.length; i++) {
      drawMarble(state.marbles[i], light, i === state.hoverIndex);
    }
  }

  function updateReadouts() {
    const count = state.marbles.length;
    if (marbleCountEl) {
      marbleCountEl.textContent = `${count} ${count === 1 ? 'marble' : 'marbles'}`;
    }
    if (azimuthValueEl) {
      azimuthValueEl.textContent = `${state.azimuth}°`;
    }
    if (elevationValueEl) {
      elevationValueEl.textContent = `${state.elevation}°`;
    }
    if (lightReadoutEl) {
      lightReadoutEl.textContent = `${state.azimuth}° · ${state.elevation}°`;
    }
  }

  function addMarble(x, y) {
    const target = state.placementMode === 'grid' ? snapToGrid(x, y) : clampToTray(x, y);
    const resolved = resolveCollisions(target.x, target.y);
    state.marbles.push({
      x: resolved.x,
      y: resolved.y,
      type: state.selectedType
    });
    updateReadouts();
    render();
  }

  function removeMarble(index) {
    if (index < 0 || index >= state.marbles.length) return;
    state.marbles.splice(index, 1);
    if (state.hoverIndex === index) state.hoverIndex = -1;
    updateReadouts();
    render();
  }

  function bindEvents() {
    canvas.addEventListener('pointerdown', (evt) => {
      const pt = getCanvasPoint(evt);
      const hit = findMarbleAt(pt.x, pt.y);

      if (evt.button === 2 || (evt.shiftKey && hit !== -1)) {
        if (hit !== -1) removeMarble(hit);
        return;
      }

      if (hit !== -1) {
        state.dragIndex = hit;
        state.dragOffsetX = state.marbles[hit].x - pt.x;
        state.dragOffsetY = state.marbles[hit].y - pt.y;
        state.hasDragged = false;
        canvas.setPointerCapture(evt.pointerId);
      } else {
        addMarble(pt.x, pt.y);
      }
    });

    canvas.addEventListener('pointermove', (evt) => {
      const pt = getCanvasPoint(evt);

      if (state.dragIndex !== -1) {
        state.hasDragged = true;
        let nx = pt.x + state.dragOffsetX;
        let ny = pt.y + state.dragOffsetY;
        if (state.placementMode === 'grid') {
          const snapped = snapToGrid(nx, ny);
          nx = snapped.x;
          ny = snapped.y;
        }
        const resolved = resolveCollisions(nx, ny, state.dragIndex);
        state.marbles[state.dragIndex].x = resolved.x;
        state.marbles[state.dragIndex].y = resolved.y;
        render();
        return;
      }

      const hit = findMarbleAt(pt.x, pt.y);
      if (hit !== state.hoverIndex) {
        state.hoverIndex = hit;
        canvas.style.cursor = hit !== -1 ? 'grab' : 'crosshair';
        render();
      }
    });

    canvas.addEventListener('pointerup', (evt) => {
      if (state.dragIndex !== -1) {
        state.dragIndex = -1;
        if (canvas.hasPointerCapture(evt.pointerId)) {
          canvas.releasePointerCapture(evt.pointerId);
        }
      }
    });

    canvas.addEventListener('contextmenu', (evt) => {
      evt.preventDefault();
    });

    canvas.addEventListener('dblclick', (evt) => {
      const pt = getCanvasPoint(evt);
      const hit = findMarbleAt(pt.x, pt.y);
      if (hit !== -1) {
        removeMarble(hit);
      }
    });

    swatchButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const type = btn.dataset.marble;
        if (!type || !MARBLE_TYPES[type]) return;
        state.selectedType = type;
        swatchButtons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-selected', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
      });
    });

    modeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.mode || (btn.textContent.toLowerCase().includes('grid') ? 'grid' : 'freeform');
        state.placementMode = mode;
        modeButtons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.classList.toggle('is-selected', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        render();
      });
    });

    if (azimuthInput) {
      azimuthInput.addEventListener('input', () => {
        state.azimuth = Number(azimuthInput.value);
        updateReadouts();
        render();
      });
    }

    if (elevationInput) {
      elevationInput.addEventListener('input', () => {
        state.elevation = Number(elevationInput.value);
        updateReadouts();
        render();
      });
    }

    const clearBtn = document.getElementById('clear-tray') || document.querySelector('[data-action="clear"]');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        state.marbles = [];
        state.hoverIndex = -1;
        updateReadouts();
        render();
      });
    }
  }

  function init() {
    setupCanvasResolution();
    bindEvents();
    updateReadouts();
    render();
  }

  init();
})();
