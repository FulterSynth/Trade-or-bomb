import './style.css';
import { Camera } from './camera';
import { CELL_DEG, GRID_COLS, GRID_ROWS, MAX_MOUNTAIN_HEIGHT, SEA_DEPTH, TERRITORY_RADIUS } from './config';
import { BLOCKS_MIN_ZOOM } from './blocks';
import { type Cell, cellAtWorld, cellCenter, formatLatLon, sameCell } from './grid';
import { setupAuthUi } from './auth-ui';
import { Game } from './game';
import { GameUi, type MapView } from './game-ui';
import { attachMapInput } from './input';
import { type LandMask, loadLandMask } from './land';
import { Overlay } from './overlay';
import { FlatRenderer } from './flat-renderer';
import { type MapPainter, MapRenderer, type Palette, type Rgb } from './renderer';
import { wrapDx } from './territory';

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

let canvas = byId<HTMLCanvasElement>('map');
const statusBox = byId('status');
const hint = byId('hint');
const info = byId('info');
const infoKind = byId('info-kind');
const infoCoords = byId('info-coords');
const infoCell = byId('info-cell');
const infoBadge = byId('info-badge');
const infoOwner = byId('info-owner');
const infoOwnerDot = byId('info-owner-dot');
const infoOwnerName = byId('info-owner-name');
const authBox = byId('auth');

const BIOME_KEYS = ['sea', 'grass', 'desert', 'tundra'] as const;
const BIOME_NAMES = ['Вода', 'Земля', 'Пустеля', 'Тундра'] as const;
const MOUNTAIN_NAMES = ['Вода', 'Зелені гори', 'Пустельні гори', 'Засніжені гори'] as const;

interface Flight {
  start: number;
  duration: number;
  x0: number;
  dx: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}

function showStatus(text: string | null, isError = false): void {
  statusBox.hidden = text === null;
  statusBox.textContent = text ?? '';
  statusBox.classList.toggle('error', isError);
}

/** Parses #rgb, #rgba, #rrggbb or #rrggbbaa (alpha is ignored). Minifiers may shorten colours. */
function parseHex(value: string): Rgb {
  let hex = value.trim().replace(/^#/, '');
  if (!/^([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(hex)) return [1, 0, 1];
  if (hex.length <= 4) hex = [...hex].map((c) => c + c).join('');
  const n = parseInt(hex.slice(0, 6), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Map colours live in CSS custom properties, so light and dark themes are plain CSS. */
function readPalette(): Palette {
  const style = getComputedStyle(document.documentElement);
  const color = (name: string) => parseHex(style.getPropertyValue(name));
  return {
    space: color('--map-space'),
    sea: color('--map-sea'),
    grass: color('--map-grass'),
    desert: color('--map-desert'),
    tundra: color('--map-tundra'),
    hover: color('--map-hover'),
    selected: color('--map-selected'),
  };
}

/** Reads a view like `#50.45,30.52,24` (latitude, longitude, pixels per cell). */
function viewFromHash(): { x: number; y: number; zoom: number } | null {
  const parts = location.hash.slice(1).split(',').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const [lat, lon, zoom] = parts;
  return { x: (lon + 180) / CELL_DEG, y: (90 - lat) / CELL_DEG, zoom };
}

function writeHash(camera: Camera): void {
  const lat = 90 - camera.y * CELL_DEG;
  const lon = camera.x * CELL_DEG - 180; // camera.x is always within [0, GRID_COLS)
  try {
    history.replaceState(null, '', `#${lat.toFixed(2)},${lon.toFixed(2)},${camera.zoom.toFixed(2)}`);
  } catch {
    // Some embedded contexts block history changes; the view just isn't shareable there.
  }
}

async function main(): Promise<void> {
  let land: LandMask;
  try {
    land = await loadLandMask(`${import.meta.env.BASE_URL}world/`);
  } catch (error) {
    console.error(error);
    showStatus(error instanceof Error ? error.message : 'Не вдалося завантажити мапу', true);
    return;
  }

  // The 3D map needs WebGL 2 on the graphics card. Without it (old or weak
  // phones, some browsers) the flat 2D map takes over. ?flat asks for the flat
  // map, ?gl allows WebGL drawn without the graphics card (slow; for tests).
  const params = new URLSearchParams(location.search);
  let painter: MapPainter;
  let flat = false;
  try {
    if (params.has('flat')) throw new Error('The flat map was asked for');
    painter = new MapRenderer(canvas, land, params.has('gl'));
  } catch (error) {
    console.warn('Using the flat map:', error);
    // A canvas that has tried WebGL may refuse a 2D context: take a fresh one.
    const fresh = canvas.cloneNode(false) as HTMLCanvasElement;
    canvas.replaceWith(fresh);
    canvas = fresh;
    try {
      painter = new FlatRenderer(canvas, land);
      flat = true;
    } catch (error2) {
      console.error(error2);
      showStatus('Цей браузер не може намалювати мапу. Спробуйте свіжий Chrome, Firefox, Edge або Safari.', true);
      return;
    }
    hint.append(' Мапа спрощена, без 3D: браузер не дає WebGL 2.');
  }
  document.body.classList.toggle('flat-map', flat);

  const overlay = new Overlay(byId<HTMLCanvasElement>('overlay'));
  const camera = new Camera(GRID_COLS, GRID_ROWS);
  camera.flat = flat;
  // A full-detail tile arrived: redraw, and the cell under the pointer may have changed.
  land.onChange = () => {
    requestFrame();
    if (hover) {
      hover = null;
      updateHover();
    }
    updateInfo();
  };
  let palette = readPalette();
  let hover: Cell | null = null;
  let selected: Cell | null = null;
  let mouse: { x: number; y: number } | null = null;

  // Wheel and button zoom ease towards zoomTarget, keeping the anchor point still.
  let zoomTarget = camera.zoom;
  let anchorX = 0;
  let anchorY = 0;
  let flight: Flight | null = null;

  let frameId = 0;
  let lastFrame = 0;
  let inFrame = false;
  let hashTimer = 0;

  const clampZoom = (zoom: number) => Math.min(camera.maxZoom, Math.max(camera.minZoom, zoom));

  // Draw on demand: nothing runs while the map is still.
  const requestFrame = () => {
    if (frameId || inFrame) return;
    lastFrame = performance.now();
    frameId = requestAnimationFrame(frame);
  };
  painter.onRedraw = () => {
    if (!inFrame) requestFrame();
    else wantMore = true;
  };
  let wantMore = false;

  // Render scale. When frames come slowly while the map moves, the map is
  // drawn with fewer pixels (weak phones keep up instead of stuttering);
  // after a long smooth stretch it goes back up a step.
  const QUALITY = [1, 0.8, 0.65, 0.5];
  let quality = 0;
  let slowFrames = 0;
  let smoothFrames = 0;
  let prevFrameAt = 0;
  /** The camera moved since the last frame: only frames of a movement tell how fast drawing is. */
  let moving = false;
  let cssSize = { width: 1, height: 1, dpr: 1 };
  const applyPixelRatio = () => {
    const { width, height, dpr } = cssSize;
    painter.resize(width, height, Math.max(Math.min(dpr, 1), dpr * QUALITY[quality]));
  };
  const measureFrame = (now: number) => {
    const ms = now - prevFrameAt;
    // Only the second and later frames of one movement count.
    const counts = moving && prevFrameAt > 0 && ms <= 150;
    prevFrameAt = moving ? now : 0;
    moving = false;
    if (!counts) return;
    slowFrames = ms > 26 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
    smoothFrames = ms < 19 ? smoothFrames + 1 : 0;
    if (slowFrames >= 24 && quality < QUALITY.length - 1) {
      quality++;
    } else if (smoothFrames >= 300 && quality > 0) {
      quality--;
    } else return;
    slowFrames = 0;
    smoothFrames = 0;
    applyPixelRatio();
  };

  // The cell under a screen point. When mountains stand up as blocks, walk back
  // along the view ray from the ground and take the first block it passes through.
  // Over water the ray goes on down to the sea, or into a shore wall.
  const cellUnder = (x: number, y: number) => {
    const ground = camera.screenToWorld(x, y);
    const groundCell = cellAtWorld(ground.x, ground.y);
    if (camera.pitch === 0) return groundCell;
    const dist = camera.focal / camera.zoom;
    const eye = { x: camera.x, y: camera.y + dist * Math.sin(camera.pitch), z: dist * Math.cos(camera.pitch) };
    if (camera.zoom >= BLOCKS_MIN_ZOOM) {
      const sMax = Math.min(1, MAX_MOUNTAIN_HEIGHT / eye.z);
      const span = Math.hypot(eye.x - ground.x, eye.y - ground.y) * sMax;
      const steps = Math.min(4000, Math.ceil(span / 0.2) + 1);
      for (let i = steps; i > 0; i--) {
        const s = (sMax * i) / steps;
        const cell = cellAtWorld(ground.x + s * (eye.x - ground.x), ground.y + s * (eye.y - ground.y));
        if (cell && land.height(cell) > 0 && land.height(cell) >= s * eye.z) return cell;
      }
    }
    if (!groundCell || land.isLand(groundCell)) return groundCell;
    // Over water, follow the ray down to the sea as the ground shader does: a
    // land cell met on the way is the one whose shore wall is under the pointer.
    const dir = { x: (ground.x - eye.x) / eye.z, y: (ground.y - eye.y) / eye.z };
    let col = Math.floor(ground.x);
    let row = Math.floor(ground.y);
    let at = { x: ground.x - col, y: ground.y - row };
    let depth = 0;
    for (let i = 0; i < 8; i++) {
      const tx = dir.x > 0 ? (1 - at.x) / dir.x : dir.x < 0 ? at.x / -dir.x : Infinity;
      const ty = dir.y > 0 ? (1 - at.y) / dir.y : dir.y < 0 ? at.y / -dir.y : Infinity;
      const advance = Math.min(tx, ty);
      if (depth + advance >= SEA_DEPTH) break;
      depth += advance;
      at = { x: at.x + dir.x * advance, y: at.y + dir.y * advance };
      if (tx < ty) {
        col += Math.sign(dir.x);
        at.x = dir.x > 0 ? 0 : 1;
      } else {
        row += Math.sign(dir.y);
        at.y = dir.y > 0 ? 0 : 1;
      }
      const cell = cellAtWorld(col, row);
      if (cell && land.isLand(cell)) return cell;
    }
    return cellAtWorld(ground.x + dir.x * SEA_DEPTH, ground.y + dir.y * SEA_DEPTH);
  };

  function updateInfo(): void {
    const cell = hover ?? selected;
    if (!cell) {
      info.hidden = true;
      return;
    }
    const biome = land.biome(cell);
    const mountain = land.isMountain(cell);
    const { lat, lon } = cellCenter(cell);
    info.hidden = false;
    info.dataset.kind = BIOME_KEYS[biome];
    infoKind.textContent = mountain ? MOUNTAIN_NAMES[biome] : BIOME_NAMES[biome];
    infoCoords.textContent = formatLatLon(lat, lon);
    infoCell.textContent = `Клітинка ${cell.col} : ${cell.row}`;
    infoBadge.hidden = !sameCell(cell, selected);
    const owner = ui.ownerAt(cell);
    infoOwner.hidden = owner === null;
    if (owner) {
      infoOwnerDot.style.background = owner.inner;
      infoOwnerDot.style.boxShadow = `inset 0 0 0 3px ${owner.color}`;
      infoOwnerName.textContent = `${owner.onHall ? 'Ратуша · ' : ''}${owner.name} (${owner.nick})`;
    }
  }

  function updateHover(): void {
    const next = mouse ? cellUnder(mouse.x, mouse.y) : null;
    if (sameCell(next, hover)) return;
    hover = next;
    updateInfo();
    requestFrame();
  }

  function cameraMoved(): void {
    moving = true;
    updateHover();
    ui.cameraMoved();
    requestFrame();
    clearTimeout(hashTimer);
    hashTimer = window.setTimeout(() => writeHash(camera), 400);
  }

  function frame(now: number): void {
    frameId = 0;
    inFrame = true;
    wantMore = false;
    measureFrame(now);
    const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    let animating = false;
    let changed = false;

    if (flight) {
      const t = Math.min(1, (now - flight.start) / flight.duration);
      const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      camera.set(
        flight.x0 + flight.dx * e,
        flight.y0 + (flight.y1 - flight.y0) * e,
        flight.z0 * (flight.z1 / flight.z0) ** e,
      );
      changed = true;
      if (t < 1) animating = true;
      else {
        flight = null;
        zoomTarget = camera.zoom;
      }
    } else {
      zoomTarget = clampZoom(zoomTarget);
      const ratio = zoomTarget / camera.zoom;
      if (Math.abs(Math.log(ratio)) > 1e-3) {
        camera.zoomAt(anchorX, anchorY, ratio ** (1 - Math.exp(-dt / 0.07)));
        animating = true;
        changed = true;
      } else if (ratio !== 1) {
        camera.zoomAt(anchorX, anchorY, ratio);
        changed = true;
      }
    }

    if (changed) cameraMoved();
    draw();
    inFrame = false;
    if (animating || wantMore) frameId = requestAnimationFrame(frame);
  }

  function draw(): void {
    painter.render(camera, hover, selected, palette, ui.scene(hover));
    overlay.draw(camera, ui.markers());
  }

  function zoomBy(factor: number, x = camera.width / 2, y = camera.height / 2): void {
    flight = null;
    anchorX = x;
    anchorY = y;
    zoomTarget = clampZoom(zoomTarget * factor);
    hideHint();
    requestFrame();
  }

  function flyTo(x: number, y: number, zoom: number, duration = 650): void {
    let dx = x - camera.x;
    dx -= GRID_COLS * Math.round(dx / GRID_COLS); // the short way round the globe
    flight = { start: performance.now(), duration, x0: camera.x, dx, y0: camera.y, y1: y, z0: camera.zoom, z1: zoom };
    requestFrame();
  }

  const fitWorld = () => flyTo(GRID_COLS / 2, GRID_ROWS / 2, camera.minZoom);

  let hintHidden = false;
  function hideHint(): void {
    if (hintHidden) return;
    hintHidden = true;
    hint.classList.add('gone');
  }
  window.setTimeout(hideHint, 9000);

  const view: MapView = {
    zoom: () => camera.zoom,
    refresh() {
      updateInfo();
      requestFrame();
    },
    zoomInAt(x, y, zoom) {
      if (zoom > zoomTarget) zoomBy(zoom / zoomTarget, x, y);
    },
    flyTo(col, row, zoom, duration) {
      flyTo(col + 0.5, row + 0.5, zoom, duration);
    },
    reveal(col, row, cover) {
      // The part of the screen the panel leaves free: left of a side panel, or above a bottom sheet.
      let right = camera.width;
      let bottom = camera.height;
      if (cover.width > 0 && cover.height > 0) {
        if (cover.left > camera.width * 0.35) right = cover.left;
        else if (cover.top > camera.height * 0.25) bottom = cover.top;
      }
      const p = camera.worldToScreen(col + 0.5, row + 0.5);
      const margin = Math.min(TERRITORY_RADIUS * camera.zoom + 16, right / 3, bottom / 3);
      if (!p.behind && p.x >= margin && p.x <= right - margin && p.y >= margin && p.y <= bottom - margin) return;
      // Move the map as little as it takes: the place goes to the nearest spot
      // inside the free part, so it does not jump across the screen.
      const sx = p.behind ? right / 2 : Math.min(right - margin, Math.max(margin, p.x));
      const sy = p.behind ? bottom / 2 : Math.min(bottom - margin, Math.max(margin, p.y));
      const target = camera.screenToWorld(sx, sy);
      flyTo(camera.x + wrapDx(col + 0.5 - target.x), camera.y + (row + 0.5 - target.y), camera.zoom);
    },
  };
  const ui = new GameUi(game, land, view);

  attachMapInput(canvas, {
    pan(dx, dy, x, y) {
      flight = null;
      camera.panBy(dx, dy, x, y);
      canvas.classList.add('dragging');
      cameraMoved();
    },
    pinch(x, y, factor) {
      flight = null;
      camera.zoomAt(x, y, factor);
      zoomTarget = camera.zoom;
      cameraMoved();
    },
    wheel(x, y, delta, isPinch) {
      zoomBy(Math.exp(-delta * (isPinch ? 0.01 : 0.002)), x, y);
    },
    hover(x, y) {
      mouse = { x, y };
      updateHover();
    },
    leave() {
      mouse = null;
      updateHover();
    },
    tap(x, y) {
      const cell = cellUnder(x, y);
      if (ui.tap(cell, x, y)) return;
      selected = cell && !sameCell(cell, selected) ? cell : null;
      updateInfo();
      requestFrame();
    },
    interact: hideHint,
  });
  window.addEventListener('pointerup', () => canvas.classList.remove('dragging'));

  // iPhone: Safari scrolls the whole page up to keep a text field above the
  // keyboard, and may leave it scrolled once the keyboard is gone. Taps on the
  // map would then land off from the finger, so the page goes back in place.
  const unscroll = () => {
    const focused = document.activeElement;
    const typing = focused instanceof HTMLInputElement && focused.type !== 'range';
    if (!typing && (window.scrollX || window.scrollY)) window.scrollTo(0, 0);
  };
  document.addEventListener('focusout', () => setTimeout(unscroll, 100));
  window.visualViewport?.addEventListener('resize', unscroll);

  byId('zoom-in').addEventListener('click', () => zoomBy(2));
  byId('zoom-out').addEventListener('click', () => zoomBy(0.5));
  byId('zoom-fit').addEventListener('click', fitWorld);

  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape' && ui.escape()) {
      e.preventDefault();
      return;
    }
    // Keys typed into a form or a dialog are not map controls.
    const target = e.target instanceof Element ? e.target : null;
    if (ui.modalOpen || !authBox.hidden || target?.closest('input, textarea, select, .sheet, .modal, .auth')) return;
    const step = 140;
    switch (e.key) {
      case '+':
      case '=':
        zoomBy(2);
        break;
      case '-':
      case '_':
        zoomBy(0.5);
        break;
      case '0':
        fitWorld();
        break;
      case 'ArrowLeft':
        camera.panBy(step, 0);
        break;
      case 'ArrowRight':
        camera.panBy(-step, 0);
        break;
      case 'ArrowUp':
        camera.panBy(0, step);
        break;
      case 'ArrowDown':
        camera.panBy(0, -step);
        break;
      case 'Escape':
        selected = null;
        updateInfo();
        break;
      default:
        return;
    }
    e.preventDefault();
    hideHint();
    cameraMoved();
  });

  const refreshPalette = () => {
    palette = readPalette();
    requestFrame();
  };
  new MutationObserver(refreshPalette).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => {
    painter.init();
    requestFrame();
  });

  let firstLayout = true;
  const resize = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const wasFitted = camera.zoom <= camera.minZoom * 1.001;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    camera.resize(width, height);
    cssSize = { width, height, dpr };
    applyPixelRatio();
    overlay.resize(width, height, dpr);
    if (firstLayout) {
      firstLayout = false;
      const shared = viewFromHash();
      if (shared) camera.set(shared.x, shared.y, shared.zoom);
      // Landscape screens start with the whole world; tall phone screens start with it filling the height.
      else camera.set(GRID_COLS / 2, GRID_ROWS / 2, height > width ? height / GRID_ROWS : camera.minZoom);
    } else if (wasFitted) {
      camera.set(camera.x, camera.y, camera.minZoom);
    }
    zoomTarget = camera.zoom;
    updateHover();
    ui.cameraMoved();
    draw();
  };
  new ResizeObserver(resize).observe(canvas);

  ui.start();
  showStatus(null);
}

const game = new Game();
setupAuthUi();
void main();
