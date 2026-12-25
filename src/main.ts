import './style.css';
import { Camera, START_PITCH, START_YAW, TOP_DOWN, TURN_STEP } from './camera';
import { CELL_DEG, GRID_COLS, GRID_ROWS, TERRITORY_RADIUS } from './config';
import { type Cell, cellAtWorld, cellCenter, formatLatLon, sameCell } from './grid';
import { setupAuthUi } from './auth-ui';
import { clockText, hourAt } from './daytime';
import { useEmulator } from './firebase';
import { Game } from './game';
import { Gpu } from './gpu';
import { GameUi, type MapView } from './game-ui';
import { attachMapInput } from './input';
import { type LandMask, loadLandMask } from './land';
import { Overlay } from './overlay';
import { Pace } from './pace';
import { FINGER_NEAR, MapRenderer, type Palette, type Rgb, TAP_NEAR } from './renderer';
import type { World3D } from './world3d';
import { wrapDx } from './territory';
import { watchUpdates } from './update';
import { setCrowd } from './work';

// Testing against the emulators, `&crowd=400` gives every country that many people (to see how the game copes with crowds).
if (useEmulator) {
  const crowd = Number(new URLSearchParams(location.search).get('crowd'));
  if (crowd > 0) setCrowd(crowd);
}

/** Whether to draw what stands on the map in 3D (world3d.ts): off, the user wants the flat map's own look. */
const USE_3D = false;
const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const canvas = byId<HTMLCanvasElement>('map');
/** The map again, drawn by the graphics chip (see gpu.ts); hidden where there is none, and the canvas under it shows. */
const gpuCanvas = byId<HTMLCanvasElement>('map-gpu');
/** Laid over the map: the people and whatever follows the pointer, drawn every frame (the map under them only when it changes). */
const topCanvas = byId<HTMLCanvasElement>('map-top');
/** Between them: buildings, trees and people standing in 3D (see world3d.ts). */
const solidCanvas = byId<HTMLCanvasElement>('map-3d');
const statusBox = byId('status');
const hint = byId('hint');
const cellBar = byId('cell-actions');
const info = byId('info');
const infoKind = byId('info-kind');
const infoCoords = byId('info-coords');
const infoCell = byId('info-cell');
const infoDetail = byId('info-detail');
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

// The opening screen: how far the page has got, until the game can be played.
const loadingBox = byId('loading');
const loadingBar = byId('loading-bar');
const loadingText = byId('loading-text');
let loadingEnded = false;

function showLoading(share: number, text: string): void {
  if (loadingEnded) return;
  loadingBar.style.width = `${Math.round(share * 100)}%`;
  if (loadingText.textContent !== text) loadingText.textContent = text;
}

function endLoading(): void {
  if (loadingEnded) return;
  loadingEnded = true;
  loadingBar.style.width = '100%';
  loadingBox.classList.add('done');
  window.setTimeout(() => (loadingBox.hidden = true), 400);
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
  };
}

/** Reads a view like `#50.45,30.52,24` (latitude, longitude, pixels per cell). */
function viewFromHash(): { x: number; y: number; zoom: number; pitch?: number; yaw?: number } | null {
  const parts = location.hash.slice(1).split(',').map(Number);
  if ((parts.length !== 3 && parts.length !== 5) || parts.some((n) => !Number.isFinite(n))) return null;
  const [lat, lon, zoom, pitch, yaw] = parts;
  const rad = Math.PI / 180;
  return { x: (lon + 180) / CELL_DEG, y: (90 - lat) / CELL_DEG, zoom, ...(parts.length === 5 ? { pitch: pitch * rad, yaw: yaw * rad } : {}) };
}

function writeHash(camera: Camera): void {
  const lat = 90 - camera.y * CELL_DEG;
  const lon = camera.x * CELL_DEG - 180; // camera.x is always within [0, GRID_COLS)
  try {
    // How the camera leans and turns, in degrees, when it does.
    const deg = 180 / Math.PI;
    const lean = camera.pitch < TOP_DOWN - 1e-3 || Math.abs(camera.yaw) > 1e-3 ? `,${Math.round(camera.pitch * deg)},${Math.round(camera.yaw * deg)}` : '';
    history.replaceState(null, '', `#${lat.toFixed(2)},${lon.toFixed(2)},${camera.zoom.toFixed(2)}${lean}`);
  } catch {
    // Some embedded contexts block history changes; the view just isn't shareable there.
  }
}

async function main(): Promise<void> {
  let land: LandMask;
  showLoading(0.1, 'Завантаження мапи світу…');
  try {
    land = await loadLandMask(`${import.meta.env.BASE_URL}world/`);
  } catch (error) {
    console.error(error);
    endLoading();
    showStatus(error instanceof Error ? error.message : 'Не вдалося завантажити мапу', true);
    return;
  }

  let painter: MapRenderer;
  try {
    painter = new MapRenderer(canvas, topCanvas, land);
  } catch (error) {
    console.error(error);
    endLoading();
    showStatus('Цей браузер не може намалювати мапу. Спробуйте свіжий Chrome, Firefox, Edge або Safari.', true);
    return;
  }

  // What stands on the map: the flat map draws it all, from straight above. The 3D view (world3d.ts) is kept but off.
  let world: World3D | null = null;
  // Its code, and three.js, are loaded only when it is on.
  if (USE_3D) {
    try {
      const { canDraw3D, World3D } = await import('./world3d');
      if (canDraw3D()) {
        world = new World3D(solidCanvas);
        painter.solid = true;
      }
    } catch (error) {
      console.warn('No 3D:', error);
      world = null;
    }
  }
  if (!world) solidCanvas.hidden = true;

  // The graphics chip draws the flat map where there is one. `?gl=0` leaves it to the plain canvas, to compare;
  // `?gl=1` draws with WebGL even where the processor stands in for the chip (tests).
  const wantsGl = new URLSearchParams(location.search).get('gl');
  const gpu = world || wantsGl === '0' ? null : Gpu.on(gpuCanvas, wantsGl === '1');
  const drawByGpu = (on: boolean) => {
    painter.useGpu(on ? gpu : null);
    gpuCanvas.hidden = !on;
    // Still there for taps, but never to be seen past the edges of what lies over it.
    canvas.style.opacity = on ? '0' : '';
  };
  if (gpu) {
    drawByGpu(true);
    // While the system has the chip for something else the plain canvas draws.
    gpu.onLost = () => {
      drawByGpu(false);
      requestFrame();
    };
    gpu.onBack = () => {
      drawByGpu(true);
      requestFrame();
    };
  }

  const overlay = new Overlay(topCanvas);
  const camera = new Camera(GRID_COLS, GRID_ROWS);
  // In 3D the camera leans over the map close up (far out it looks straight down anyway).
  if (world) {
    camera.pitch = START_PITCH;
    camera.yaw = START_YAW;
  }
  // Testing against the emulators: the camera, the flat map and the 3D scene, for scripts that tap on places and look at what stands.
  if (useEmulator) (window as unknown as { camera: Camera }).camera = camera;
  if (useEmulator) Object.assign(window, { painter, world });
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
  /** Where the buttons turn and lean the camera to. */
  let turning: { yaw: number; pitch: number } | null = null;

  let frameId = 0;
  let lastFrame = 0;
  let inFrame = false;
  let hashTimer = 0;

  const clampZoom = (zoom: number) => Math.min(camera.maxZoom, Math.max(camera.minZoom, zoom));

  // Draw on demand: nothing runs while the map is still.
  const requestFrame = () => {
    peopleOnly = false;
    if (frameId || inFrame) return;
    lastFrame = performance.now();
    frameId = requestAnimationFrame(frame);
  };
  painter.onRedraw = () => {
    if (!inFrame) requestFrame();
    else wantMore = true;
  };
  let wantMore = false;
  /** The frame asked for is only for people walking. */
  let peopleOnly = false;
  const pace = new Pace();

  // Render scale. When frames come slowly while the map moves, the map is
  // drawn with fewer pixels (weak phones keep up instead of stuttering);
  // after a long smooth stretch it goes back up a step.
  const QUALITY = [1, 0.8, 0.65, 0.5];
  let quality = 0;
  let slowFrames = 0;
  let smoothFrames = 0;
  /** Smooth frames it takes to go up a step: more each time that turned out too much, so that it does not go up and down all the time (all is painted anew each time). */
  let smoothNeeded = 300;
  let raised = false;
  let prevFrameAt = 0;
  /** The camera moved since the last frame: only frames of a movement tell how fast drawing is. */
  let moving = false;
  let cssSize = { width: 1, height: 1, dpr: 1 };
  /** Device pixels of the map per CSS pixel at a step of QUALITY: never blurrier than one, so that on an ordinary screen all steps are the same. */
  const ratioAt = (step: number) => Math.max(Math.min(cssSize.dpr, 1), cssSize.dpr * QUALITY[step]);
  const applyPixelRatio = () => {
    const { width, height } = cssSize;
    painter.resize(width, height, ratioAt(quality));
    world?.resize(width, height, ratioAt(quality));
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
    if (slowFrames >= 24 && quality < QUALITY.length - 1 && ratioAt(quality + 1) < ratioAt(quality)) {
      quality++;
      if (raised) smoothNeeded = Math.min(30_000, smoothNeeded * 4);
      raised = false;
    } else if (smoothFrames >= smoothNeeded && quality > 0) {
      quality--;
      raised = true;
    } else return;
    slowFrames = 0;
    smoothFrames = 0;
    applyPixelRatio();
  };

  const cellUnder = (x: number, y: number) => {
    const p = camera.screenToWorld(x, y);
    return cellAtWorld(p.x, p.y);
  };

  /** The buttons beside the picked cell: rebuilt when what can be done there changes, and kept beside it as the map moves. */
  let barKey = '';
  function updateBar(): void {
    const { animal } = ui;
    const actions = ui.modalOpen ? [] : animal ? ui.animalActions(animal) : selected ? ui.cellActions(selected) : [];
    const key = animal ? `${animal.key}:${actions.map((a) => a.label).join('|')}` : selected ? `${selected.col}:${selected.row}:${actions.map((a) => a.label).join('|')}` : '';
    if (key !== barKey) {
      barKey = key;
      cellBar.replaceChildren(
        ...actions.map((action) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = `cell-action${action.primary ? ' primary' : ''}`;
          button.textContent = action.label;
          button.addEventListener('click', () => {
            action.run();
            updateBar();
            requestFrame();
          });
          return button;
        }),
      );
    }
    cellBar.hidden = actions.length === 0;
    placeBar();
  }
  function placeBar(): void {
    if (cellBar.hidden) return;
    const spot = ui.animal && painter.animalSpot(ui.animal.key);
    if (!spot && !selected) return;
    // Right of the cell or the animal, or left of it near the right edge of the screen; kept on screen.
    const left = spot ? { x: spot.x - spot.r, y: spot.y } : camera.worldToScreen(selected!.col, selected!.row + 0.5);
    const size = spot ? 2 * spot.r : camera.zoom;
    const w = cellBar.offsetWidth;
    const h = cellBar.offsetHeight;
    const gap = 8;
    let x = left.x + size + gap;
    if (x + w > camera.width - 8) x = left.x - gap - w;
    x = Math.min(camera.width - w - 8, Math.max(8, x));
    const y = Math.min(camera.height - h - 8, Math.max(8, left.y - h / 2));
    cellBar.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }

  // The card is folded to what stands there and whose it is: a tap opens the rest.
  info.addEventListener('click', () => info.classList.toggle('open'));

  function updateInfo(): void {
    updateBar();
    const cell = hover ?? selected;
    if (!cell) {
      info.hidden = true;
      return;
    }
    const biome = land.biome(cell);
    const mountain = land.isMountain(cell);
    const { lat, lon } = cellCenter(cell);
    // What is on the cell (the land itself when nothing is), and more about it.
    const ground = mountain ? MOUNTAIN_NAMES[biome] : BIOME_NAMES[biome];
    const about = ui.cellInfo(cell);
    // Bare land under the pointer says nothing new: the map shows it. Tapped, it does.
    const tapped = sameCell(cell, selected);
    info.hidden = !about.what && !tapped;
    if (info.hidden) return;
    info.dataset.kind = BIOME_KEYS[biome];
    infoKind.textContent = about.what ?? ground;
    infoDetail.hidden = !about.detail;
    infoDetail.textContent = about.detail ?? '';
    // The rest opens at a tap on the card, for a cell that was tapped.
    info.classList.toggle('tapped', tapped);
    infoCoords.textContent = `${about.what ? `${ground} · ` : ''}${formatLatLon(lat, lon)} · ${clockText(hourAt(cell.col, game.now() / 1000))}`;
    infoCell.textContent = `Клітинка ${cell.col} : ${cell.row}`;
    // Whose it is, when it is another player's.
    const owner = about.owner?.mine ? null : about.owner;
    infoOwner.hidden = !owner;
    if (!owner) return;
    infoOwnerDot.style.background = owner.inner;
    infoOwnerDot.style.boxShadow = `inset 0 0 0 3px ${owner.color}`;
    infoOwnerName.textContent = `${owner.name} (${owner.nick})`;
  }

  // Night goes round the map slowly: a still map is drawn again now and then for it.
  setInterval(() => {
    if (!document.hidden) requestFrame();
  }, 2000);

  // What is on a cell changes as people work (trees felled, things put down, road laid): the panel keeps up.
  setInterval(() => {
    if (!info.hidden && !document.hidden) updateInfo();
  }, 1000);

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
    pace.tick(now);
    // Only people move: on quick screens not every refresh is needed.
    if (peopleOnly && pace.skips()) {
      frameId = requestAnimationFrame(frame);
      return;
    }
    peopleOnly = false;
    pace.drawn();
    inFrame = true;
    wantMore = false;
    measureFrame(now);
    const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    let animating = false;
    let changed = false;

    // The founding cutscene steers the camera: it glides after the jeep.
    const shot = ui.shot(camera.width, camera.height);
    if (shot) {
      flight = null;
      const k = 1 - Math.exp(-dt / 0.5);
      camera.set(camera.x + wrapDx(shot.x - camera.x) * k, camera.y + (shot.y - camera.y) * k, camera.zoom * (shot.zoom / camera.zoom) ** k);
      zoomTarget = camera.zoom;
      changed = true;
      animating = true;
    } else if (flight) {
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

    // The buttons turn and lean the camera smoothly.
    if (turning) {
      const k = 1 - Math.exp(-dt / 0.12);
      let dyaw = turning.yaw - camera.yaw;
      dyaw -= 2 * Math.PI * Math.round(dyaw / (2 * Math.PI));
      const dpitch = turning.pitch - camera.pitch;
      if (Math.abs(dyaw) < 1e-3 && Math.abs(dpitch) < 1e-3) {
        camera.turnAt(camera.width / 2, camera.height / 2, dyaw);
        camera.leanTo(turning.pitch);
        turning = null;
      } else {
        camera.turnAt(camera.width / 2, camera.height / 2, dyaw * k);
        camera.leanTo(camera.pitch + dpitch * k);
        animating = true;
      }
      changed = true;
    }

    if (changed) cameraMoved();
    draw();
    inFrame = false;
    if (animating || wantMore) frameId = requestAnimationFrame(frame);
    else if (painter.animating) {
      // People keep walking: a frame every screen refresh, for smooth steps.
      peopleOnly = true;
      frameId = requestAnimationFrame(frame);
    }
  }

  function draw(): void {
    // While an oven is being placed its own cell is what is picked.
    const markers = ui.markers();
    painter.labels = markers;
    painter.pickedAnimal = ui.animal?.key ?? null;
    painter.render(camera, hover, ui.placingOven ? null : selected, palette, ui.scene(hover, selected));
    if (world?.render(camera, painter.solids, performance.now() / 1000)) painter.onRedraw();
    if (painter.drewTop) overlay.draw(camera, markers);
    // Gone, led off or out of sight: nothing is picked any more.
    const { pickedAnimal } = painter;
    const picked = ui.animal && pickedAnimal ? painter.animalSpot(pickedAnimal) : null;
    if (picked) ui.animal = picked;
    else if (ui.animal) {
      ui.dropAnimal();
      updateInfo();
      wantMore = true;
    }
    // What can be done with an animal changes as soon as it was picked for something.
    if (ui.animal) updateBar();
    else placeBar();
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
    animalSpot: (key) => painter.animalSpot(key),
    zoom: () => camera.zoom,
    worldAt: (x, y) => camera.screenToWorld(x, y),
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
      if (p.x >= margin && p.x <= right - margin && p.y >= margin && p.y <= bottom - margin) return;
      // Move the map as little as it takes: the place goes to the nearest spot
      // inside the free part, so it does not jump across the screen.
      const sx = Math.min(right - margin, Math.max(margin, p.x));
      const sy = Math.min(bottom - margin, Math.max(margin, p.y));
      const target = camera.screenToWorld(sx, sy);
      flyTo(camera.x + wrapDx(col + 0.5 - target.x), camera.y + (row + 0.5 - target.y), camera.zoom);
    },
  };
  const ui = new GameUi(game, land, view);
  saveNow = () => ui.saveNow();

  attachMapInput(canvas, {
    pan(dx, dy) {
      flight = null;
      camera.panBy(dx, dy);
      canvas.classList.add('dragging');
      cameraMoved();
    },
    pinch(x, y, factor) {
      flight = null;
      camera.zoomAt(x, y, factor);
      zoomTarget = camera.zoom;
      cameraMoved();
    },
    turn(x, y, angle) {
      if (!world || camera.tilt <= 0 || angle === 0) return;
      flight = null;
      turning = null;
      camera.turnAt(x, y, angle);
      cameraMoved();
    },
    lean(dy) {
      if (!world || camera.tilt <= 0 || dy === 0) return;
      turning = null;
      camera.leanTo(camera.pitch - dy * 0.006);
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
    tap(x, y, finger) {
      const cell = cellUnder(x, y);
      if (ui.tap(cell, x, y)) return;
      // The board of a trade warehouse opens it.
      const board = painter.boardAt(x, y);
      if (board && ui.openAt(board)) return;
      // An animal, unless a person stands there: what can be done with it shows beside it.
      // A finger need not hit it exactly, unless it hit something else.
      let near = painter.animalAt(x, y, finger ? FINGER_NEAR : TAP_NEAR);
      if (near && near.off > TAP_NEAR && ui.holds(cell, near.animal)) near = null;
      const animal = painter.tapPerson(x, y, near?.off) ? null : (near?.animal ?? null);
      const other = animal && animal.key !== ui.animal?.key ? animal : null;
      ui.animal = other && ui.animalActions(other).length ? other : null;
      if (animal && (ui.animal || !other)) {
        selected = null;
        updateInfo();
        requestFrame();
        return;
      }
      selected = cell && !sameCell(cell, selected) ? cell : null;
      updateInfo();
      requestFrame();
    },
    interact: hideHint,
    selecting: () => ui.zoning,
    select(phase, x, y) {
      const cell = cellUnder(x, y);
      if (phase === 'start') ui.zoneStart(cell, x, y);
      else if (phase === 'move') ui.zoneMove(cell);
      else if (phase === 'end') {
        ui.zoneMove(cell);
        ui.zoneEnd();
      } else ui.zoneCancel();
    },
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

  // iPhone: a pinch that begins on a button or a panel would zoom the page itself, and leave the buttons past the edges of the screen.
  for (const type of ['gesturestart', 'gesturechange']) document.addEventListener(type, (event) => event.preventDefault(), { passive: false });

  // Turning and leaning the camera: buttons, and keys Q and E (turn), T (lean or look straight down).
  const turnBy = (angle: number) => {
    if (!world) return;
    const from = turning ?? { yaw: camera.yaw, pitch: camera.pitch };
    turning = { yaw: from.yaw + angle, pitch: from.pitch };
    hideHint();
    requestFrame();
  };
  const toggleLean = () => {
    if (!world) return;
    const from = turning ?? { yaw: camera.yaw, pitch: camera.pitch };
    const flat = from.pitch >= TOP_DOWN - 0.01;
    // Back to the isometric view, or straight down with north up.
    turning = { yaw: flat ? START_YAW : 0, pitch: flat ? START_PITCH : TOP_DOWN };
    hideHint();
    requestFrame();
  };
  byId('turn-left').addEventListener('click', () => turnBy(-TURN_STEP));
  byId('turn-right').addEventListener('click', () => turnBy(TURN_STEP));
  byId('lean').addEventListener('click', toggleLean);
  for (const id of ['turn-left', 'turn-right', 'lean']) byId(id).hidden = !world;

  byId('zoom-in').addEventListener('click', () => zoomBy(2));
  byId('zoom-out').addEventListener('click', () => zoomBy(0.5));
  byId('zoom-fit').addEventListener('click', fitWorld);

  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape' && ui.escape()) {
      e.preventDefault();
      return;
    }
    // Keys typed into a form or a dialog are not map controls, nor are any while the cutscene plays.
    const target = e.target instanceof Element ? e.target : null;
    if (ui.directing || ui.modalOpen || !authBox.hidden || target?.closest('input, textarea, select, .sheet, .modal, .auth')) return;
    // R (whatever the keyboard layout): roofs off and on again.
    if (e.code === 'KeyR') {
      e.preventDefault();
      ui.toggleRoofs();
      return;
    }
    // Q and E turn the map, T leans the camera over or looks straight down.
    if (e.code === 'KeyQ' || e.code === 'KeyE') {
      e.preventDefault();
      turnBy(e.code === 'KeyQ' ? -TURN_STEP : TURN_STEP);
      return;
    }
    if (e.code === 'KeyT') {
      e.preventDefault();
      toggleLean();
      return;
    }
    // L: logistics overlay (all dashed links, warehouse fill, stalled yards) on and off.
    if (e.code === 'KeyL') {
      e.preventDefault();
      ui.toggleLogistics();
      return;
    }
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
        ui.animal = null;
        updateInfo();
        break;
      default:
        return;
    }
    e.preventDefault();
    hideHint();
    cameraMoved();
  });

  // A canvas may lose what was drawn on it while the page is away (the system took the memory back): draw the map again.
  const redrawAll = () => {
    painter.invalidate();
    requestFrame();
  };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) redrawAll();
  });
  canvas.addEventListener('contextrestored', redrawAll);
  topCanvas.addEventListener('contextrestored', redrawAll);

  // Names and numbers on the map are written anew once their letters have loaded.
  document.fonts?.addEventListener('loadingdone', () => {
    painter.lettersLoaded();
    requestFrame();
  });

  const refreshPalette = () => {
    palette = readPalette();
    requestFrame();
  };
  new MutationObserver(refreshPalette).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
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
    if (firstLayout) {
      firstLayout = false;
      const shared = viewFromHash();
      if (shared?.pitch !== undefined && world) camera.leanTo(shared.pitch);
      if (shared?.yaw !== undefined && world) camera.yaw = shared.yaw;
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

  // The opening screen stays while the page signs in, loads the countries, lets
  // the player's people live through the time away and paints the map under
  // it; never longer than OPENING_MS, nor PAINTING_MS just for the painting.
  const OPENING_MS = 20000;
  const PAINTING_MS = 4000;
  const opened = performance.now();
  let paintingSince = 0;
  const opening = window.setInterval(() => {
    const now = performance.now();
    const wait = ui.opening();
    if (wait === 'auth') showLoading(0.3, 'Вхід…');
    else if (wait === 'countries') showLoading(0.5, 'Завантаження країн…');
    else if (wait === 'town') {
      const prog = ui.openingProgress();
      if (prog) showLoading(0.58 + prog.share * 0.28, prog.text);
      else showLoading(0.75, 'Ваше місто оживає…');
    } else {
      paintingSince ||= now;
      if ((flight || painter.painting) && now - paintingSince < PAINTING_MS) showLoading(0.92, 'Малюємо мапу…');
      else {
        endLoading();
        window.clearInterval(opening);
        return;
      }
    }
    if (now - opened > OPENING_MS) {
      endLoading();
      window.clearInterval(opening);
    }
  }, 100);
}

const game = new Game();
/** Stores what is not on the server yet; nothing to store until the game is on. */
let saveNow = () => {};
setupAuthUi();
// Before the game itself: a version that fails to start still gets the next one.
watchUpdates(() => saveNow());
void main();
