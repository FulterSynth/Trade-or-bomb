import { JOB_COLORS } from './art';
import { ColorWheel } from './color-wheel';
import { CODES, HALL_SIZE } from './config';
import { type BorderColors, hexToHsv, hexToRgb, hsvToHex, randomBorderColors } from './colors';
import type { Game } from './game';
import type { Cell } from './grid';
import type { LandMask } from './land';
import type { Marker } from './overlay';
import type { HallDraw, Scene } from './renderer';
import { type Jobs, jobCounts, MAX_PEOPLE, PEOPLE_PER_HOME, population } from './people';
import { type Hall, type MapLookup, hallAt, ownerOf, placementProblem, wrapDx } from './territory';
import { applyRoads, applyZones, cellsBetween, COMMERCIAL, RESIDENTIAL, ROAD, ROAD_COST, sameZones, type ZoneGrid, zoneAt } from './zones';

/** From this zoom (CSS pixels per cell) on, a tap on the map picks the place for a new country. */
export const CHOOSE_MIN_ZOOM = 1.5;
/** Farther out, a tap first zooms in to this around the tapped point. */
const CHOOSE_ZOOM = 4;
/** Zoom to look at a town hall from. */
const HALL_VIEW_ZOOM = 12;

// The database rules allow country names of 2 to 24 UTF-16 code units.
const NAME_MIN = 2;
const NAME_MAX = 24;
const TOAST_MS = 3600;

const ZONE_NAMES = { [RESIDENTIAL]: 'Житлова', [COMMERCIAL]: 'Комерційна' } as const;

/** Jobs in the town hall window, in the order of JOB_COLORS; the first is whoever is left over. */
const JOBS: { name: string; key: keyof Jobs | null; icon: string }[] = [
  { name: 'Безробітні', key: null, icon: '<circle cx="12" cy="7.5" r="3.4"/><path d="M5.5 20.5c0-4 2.9-6.8 6.5-6.8s6.5 2.8 6.5 6.8"/>' },
  {
    name: 'Транспортування',
    key: 'transport',
    icon: '<path d="M4 8h10v8H4z"/><path d="M14 11h3.5l2.5 2.8V16h-6"/><circle cx="7.5" cy="17.5" r="1.6" fill="currentColor"/><circle cx="16.5" cy="17.5" r="1.6" fill="currentColor"/>',
  },
  { name: 'Будівництво', key: 'build', icon: '<path d="M4 20l8.5-8.5"/><path d="M11 6.5l3-3 6.5 6.5-3 3z"/>' },
  { name: 'Робітники', key: 'work', icon: '<path d="M4 20V11l5 3v-3l5 3V8h2V4h3v16z"/>' },
];

/** Ukrainian word for "people" after a number. */
function peopleWord(n: number): string {
  const d = n % 10;
  const dd = n % 100;
  if (d === 1 && dd !== 11) return 'людина';
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return 'людини';
  return 'людей';
}

/**
 * Building categories of the build window, each with its own colour that its
 * buildings will share. Buildings themselves come later.
 */
const CATEGORIES: { name: string; color: string; ink: string; ring: string; icon: string }[] = [
  {
    name: 'Ріст',
    color: '#45a85a',
    ink: '#ffffff',
    ring: '#45a85a',
    icon: '<path d="M12 20.5V12"/><path d="M12 12c0-4.2 2.9-6.8 7-6.8 0 4.2-2.9 6.8-7 6.8z"/><path d="M12 14.5c0-3.1-2.3-5.2-5.5-5.2 0 3.1 2.3 5.2 5.5 5.2z"/>',
  },
  {
    name: 'Промисловість',
    color: '#8a5a3c',
    ink: '#ffffff',
    ring: '#8a5a3c',
    icon: '<path d="M4 20V11l5 3v-3l5 3V8h2V4h3v16z"/>',
  },
  {
    name: 'Економіка',
    color: '#f2c12e',
    ink: '#18324a',
    ring: '#d9a514',
    icon:
      '<ellipse cx="12" cy="6.5" rx="7" ry="2.6"/><path d="M5 6.5v5c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6v-5"/>' +
      '<path d="M5 11.5v5c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6v-5"/>',
  },
  {
    name: 'Логістика',
    color: '#7d8791',
    ink: '#ffffff',
    ring: '#7d8791',
    // A lorry: cargo box, cab and two wheels.
    icon:
      '<path d="M2.5 6.5h11v9h-11z"/><path d="M13.5 9.5h3.8l3.2 3.4v2.6h-7"/>' +
      '<circle cx="7" cy="17.6" r="1.9" fill="currentColor"/><circle cx="17" cy="17.6" r="1.9" fill="currentColor"/>',
  },
  {
    name: 'Дипломатія',
    color: '#ffffff',
    ink: '#18324a',
    ring: '#9aa8b4',
    icon: '<path d="M6 3.5h9l3 3v14H6z"/><path d="M9 9h6M9 12.5h6"/><circle cx="14.5" cy="16.8" r="1.8"/>',
  },
  {
    name: 'Війна',
    color: '#df4549',
    ink: '#ffffff',
    ring: '#df4549',
    // A sword, blade up to the right: blade, cross guard, grip and pommel.
    icon:
      '<path d="M20.5 3.5l-1.06 3.18-9.58 9.58-2.12-2.12 9.58-9.58z" fill="currentColor" stroke="none"/>' +
      '<path d="M6.4 12.8l4.8 4.8" stroke-width="2.2"/><path d="M8.4 15.6l-2.8 2.8" stroke-width="2.4"/>' +
      '<circle cx="4.6" cy="19.4" r="1.5" fill="currentColor" stroke="none"/>',
  },
  {
    name: 'Наука',
    color: '#3b7dd8',
    ink: '#ffffff',
    ring: '#3b7dd8',
    icon: '<path d="M9.5 3.5h5"/><path d="M10.5 3.5v5.2l-5 8.8a2 2 0 0 0 1.7 3h9.6a2 2 0 0 0 1.7-3l-5-8.8V3.5"/><path d="M8 14.5h8"/>',
  },
  {
    name: 'Культура',
    color: '#8c58cf',
    ink: '#ffffff',
    ring: '#8c58cf',
    icon: '<path d="M4 9l8-4.5L20 9z"/><path d="M6.5 11.5v6M10 11.5v6M14 11.5v6M17.5 11.5v6"/><path d="M4 20h16"/>',
  },
];

/** What the game UI needs from the map view. */
export interface MapView {
  /** CSS pixels per cell. */
  zoom(): number;
  /** Redraws the map and refreshes the info card. */
  refresh(): void;
  /** Zooms in to `zoom` around a screen point. */
  zoomInAt(x: number, y: number, zoom: number): void;
  /** Flies to a cell's centre at `zoom`. */
  flyTo(col: number, row: number, zoom: number, duration?: number): void;
  /** Pans so a cell shows clear of a panel that covers part of the screen. */
  reveal(col: number, row: number, cover: DOMRect): void;
}

/** Who holds a cell. */
export interface Owner {
  name: string;
  nick: string;
  color: string;
  inner: string;
  /** The cell is under the country's town hall. */
  onHall: boolean;
}

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/**
 * The game around the map: choosing a place and founding a country, the gold
 * counter, the build window and the admin's wipe. Map drawing and input stay
 * in main.ts, which asks this for the scene and passes taps on.
 */
export class GameUi {
  private readonly lookup: MapLookup;
  private readonly banner = byId('banner');
  private readonly gold = byId('gold');
  private readonly goldAmount = byId('gold-amount');
  private readonly dock = byId('dock');
  private readonly wipeButton = byId<HTMLButtonElement>('player-wipe');
  private readonly sheet = byId<HTMLFormElement>('found');
  private readonly wheel: ColorWheel;
  private readonly targets = [...document.querySelectorAll<HTMLButtonElement>('[data-color-target]')];
  private readonly sample = byId('found-sample');
  private readonly nameInput = byId<HTMLInputElement>('found-name');
  private readonly foundError = byId('found-error');
  private readonly foundSubmit = byId<HTMLButtonElement>('found-submit');
  private readonly buildModal = byId('build');
  private readonly wipeModal = byId('wipe');
  private readonly wipeConfirm = byId<HTMLButtonElement>('wipe-confirm');
  private readonly toastBox = byId('toast');
  private readonly zoneButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-zone]')];
  private readonly hallModal = byId('hall');
  private readonly hallJobs: { row: HTMLElement; input: HTMLInputElement | null; meter: HTMLElement; value: HTMLElement }[] = [];
  /** The hall whose window is open. */
  private hallShown: Hall | null = null;
  /** Jobs the player has set and not yet seen come back from the server. */
  private pendingJobs: Jobs | null = null;
  private jobsTimer = 0;

  /** Where the new country's hall will stand, while the found sheet is open. */
  private candidate: Cell | null = null;
  /** A refused place, shown in red while its toast is up (touch screens have no hover). */
  private refused: Cell | null = null;
  /** The new country's border colours, and which side the wheel is editing. */
  private colors: BorderColors = randomBorderColors();
  private editing: keyof BorderColors = 'outer';
  private halls: HallDraw[] = [];
  private markerList: Marker[] = [];
  private founding = false;
  private uid: string | null = null;
  private welcomed = false;
  private toastTimer = 0;
  private lastFocus: HTMLElement | null = null;
  /** Which zone a drag on the map marks (3: lays road), or 0 when the map moves as usual. */
  private zoneMode: 0 | 1 | 2 | 3 = 0;
  /**
   * The rectangle being dragged out, and whether it clears the zone (it
   * started on a cell that has it); for road, every cell the drag went over.
   */
  private dragZone: { start: Cell; end: Cell; erase: boolean; cells: Cell[] } | null = null;

  constructor(
    private readonly game: Game,
    land: LandMask,
    private readonly view: MapView,
  ) {
    this.lookup = {
      code: (col, row) => land.byte(col, row) % CODES,
      isDetailed: (col, row) => land.isDetailed(col, row),
    };
    this.wheel = new ColorWheel(byId<HTMLCanvasElement>('found-wheel'), byId<HTMLInputElement>('found-light'), (hsv) => {
      this.colors = { ...this.colors, [this.editing]: hsvToHex(hsv) };
      this.showColors();
      this.view.refresh();
    });
    for (const target of this.targets) {
      target.addEventListener('click', () => this.editSide(target.dataset.colorTarget as keyof BorderColors));
    }
    this.editSide('outer');
    this.buildCategories();

    this.sheet.addEventListener('submit', (e) => {
      e.preventDefault();
      void this.found();
    });
    byId('found-cancel').addEventListener('click', () => this.closeSheet());
    this.nameInput.addEventListener('input', () => (this.foundError.hidden = true));

    byId('build-open').addEventListener('click', () => {
      this.setZoneMode(0);
      this.openModal(this.buildModal);
    });
    for (const button of this.zoneButtons) {
      const kind = Number(button.dataset.zone) as 1 | 2 | 3;
      button.addEventListener('click', () => this.setZoneMode(this.zoneMode === kind ? 0 : kind));
    }
    byId('build-close').addEventListener('click', () => this.closeModal(this.buildModal));
    this.wipeButton.addEventListener('click', () => this.openModal(this.wipeModal));
    byId('wipe-cancel').addEventListener('click', () => this.closeModal(this.wipeModal));
    this.wipeConfirm.addEventListener('click', () => void this.wipe());
    byId('hall-close').addEventListener('click', () => this.closeHall());
    // Jobs set just before the page closes are still stored.
    window.addEventListener('pagehide', () => this.flushJobs());
    this.buildJobs();
    for (const modal of [this.buildModal, this.wipeModal, this.hallModal]) {
      modal.addEventListener('click', (e) => {
        if (e.target !== modal) return;
        if (modal === this.hallModal) this.closeHall();
        else this.closeModal(modal);
      });
    }
  }

  /** Starts following the game state. */
  start(): void {
    this.game.subscribe(() => this.sync());
    this.sync();
  }

  /** Signed in, connected, and without a country yet: the next tap picks a place. */
  get choosing(): boolean {
    return this.game.status === 'ready' && this.game.me === null;
  }

  /** A dialog that takes the keyboard is open. */
  get modalOpen(): boolean {
    return !this.buildModal.hidden || !this.wipeModal.hidden || !this.hallModal.hidden;
  }

  /** Handles a tap on the map; true if the game used it. */
  tap(cell: Cell | null, x: number, y: number): boolean {
    if (!this.choosing && cell && this.game.status === 'ready' && !this.zoneMode) {
      // A tap on a town hall opens its window.
      const hall = hallAt(this.game.halls.values(), cell.col, cell.row);
      if (hall && this.game.countryOf(hall)) {
        this.openHall(hall);
        return true;
      }
    }
    if (!this.choosing || this.founding) return false;
    // On a phone, people tap the map to put the keyboard away while naming the
    // country: that tap only closes the keyboard and leaves the place alone.
    // (A mouse click has already taken the focus off the field by now.) Only a
    // text field brings the keyboard up; after the colour wheel or the slider a
    // tap picks a new place as usual.
    const focused = document.activeElement;
    if (!this.sheet.hidden && focused instanceof HTMLInputElement && focused.type === 'text' && this.sheet.contains(focused)) {
      focused.blur();
      return true;
    }
    if (this.view.zoom() < CHOOSE_MIN_ZOOM) {
      this.view.zoomInAt(x, y, CHOOSE_ZOOM);
      return true;
    }
    if (!cell) return true;
    // A tap on the chosen town hall itself keeps the place as it is.
    if (this.candidate && onHallFootprint(cell, this.candidate)) return true;
    const problem = this.problemAt(cell);
    if (problem) {
      this.refused = this.candidate ? null : cell;
      this.toast(problem, true);
      this.view.refresh();
      return true;
    }
    this.openSheet(cell);
    return true;
  }

  /** Escape closes the topmost dialog; true if there was one. */
  escape(): boolean {
    if (!this.wipeModal.hidden) this.closeModal(this.wipeModal);
    else if (!this.hallModal.hidden) this.closeHall();
    else if (!this.buildModal.hidden) this.closeModal(this.buildModal);
    else if (!this.sheet.hidden && !this.founding) this.closeSheet();
    else if (this.dragZone) {
      this.dragZone = null;
      this.view.refresh();
    } else if (this.zoneMode) this.setZoneMode(0);
    else return false;
    return true;
  }

  /** Town halls to draw, and the place being picked (under the mouse, or chosen). */
  scene(hover: Cell | null): Scene {
    let place: Cell | null = null;
    if (this.choosing) {
      if (this.candidate) place = this.candidate;
      else if (this.view.zoom() >= CHOOSE_MIN_ZOOM) place = hover ?? this.refused;
    }
    // While a zone rectangle is dragged out, the player's hall shows the zones as they would be.
    const drag = this.dragZone;
    const hall = this.game.myHall;
    let halls = this.halls;
    if (drag && hall && this.zoneMode) {
      const grid = this.zonesAfterDrag(hall, drag);
      halls = halls.map((h) => (h.key === hall.key ? { ...h, zones: grid } : h));
    }
    return {
      halls,
      preview: place && {
        ...place,
        color: hexToRgb(this.colors.outer),
        inner: hexToRgb(this.colors.inner),
        valid: this.problemAt(place) === null,
      },
      selection:
        drag && this.zoneMode && this.zoneMode !== ROAD
          ? { col0: drag.start.col, row0: drag.start.row, col1: drag.end.col, row1: drag.end.row, kind: this.zoneMode as 1 | 2, erase: drag.erase }
          : null,
    };
  }

  // Zones

  /** True while a drag on the map marks a zone instead of moving the map. */
  get zoning(): boolean {
    return this.zoneMode !== 0;
  }

  /** A drag (or a tap) on the map starts marking a zone from a cell. */
  zoneStart(cell: Cell | null): void {
    const hall = this.game.myHall;
    if (!cell || !hall || !this.zoneMode) return;
    this.dragZone = { start: cell, end: cell, erase: zoneAt(this.game.zonesOf(hall), hall, cell.col, cell.row) === this.zoneMode, cells: [cell] };
    this.updateBanner();
    this.view.refresh();
  }

  zoneMove(cell: Cell | null): void {
    const drag = this.dragZone;
    if (!drag || !cell) return;
    if (cell.col === drag.end.col && cell.row === drag.end.row) return;
    // A road goes over every cell the finger passed, side by side.
    const cells = this.zoneMode === ROAD ? [...drag.cells, ...cellsBetween(drag.end, cell)] : drag.cells;
    this.dragZone = { ...drag, end: cell, cells };
    this.updateBanner();
    this.view.refresh();
  }

  /** The drag ended: mark (or clear) the zone and store it. */
  zoneEnd(): void {
    const drag = this.dragZone;
    this.dragZone = null;
    const hall = this.game.myHall;
    if (!drag || !hall || !this.zoneMode) return;
    if (this.zoneMode === ROAD) {
      this.roadEnd(hall, drag);
      return;
    }
    const before = this.game.zonesOf(hall);
    const after = this.zonesAfterDrag(hall, drag);
    this.view.refresh();
    if (sameZones(before, after)) {
      if (!drag.erase) this.toast('Зону можна позначити лише на рівній землі своєї країни, поза ратушею.', true);
      return;
    }
    if (!this.game.zonesReady) {
      this.toast('Зони поки не зберігаються: сервер гри ще не оновлено.', true);
      return;
    }
    this.game.saveZones(hall, after).catch((error) => {
      console.error(error);
      this.toast('Сервер не зберіг зону. Спробуйте ще раз.', true);
    });
  }

  zoneCancel(): void {
    if (!this.dragZone) return;
    this.dragZone = null;
    this.updateBanner();
    this.view.refresh();
  }

  /** A road drag ended: lay (or clear) the road, paying for it, and store it. */
  private roadEnd(hall: Hall, drag: { start: Cell; end: Cell; erase: boolean; cells: Cell[] }): void {
    const before = this.game.zonesOf(hall);
    const wanted = this.roadsAfterDrag(hall, drag, Infinity).added;
    const { grid, added } = this.roadsAfterDrag(hall, drag, this.roadBudget());
    this.updateBanner();
    this.view.refresh();
    if (sameZones(before, grid)) {
      if (drag.erase) return;
      this.toast(wanted > 0 ? 'Не вистачає золота на дорогу.' : 'Дорогу можна прокласти лише по суші своєї країни, поза ратушею.', true);
      return;
    }
    if (!this.game.zonesReady) {
      this.toast('Дороги поки не зберігаються: сервер гри ще не оновлено.', true);
      return;
    }
    if (added < wanted) this.toast(`Золота вистачило на ${added} з ${wanted} клітинок дороги.`, true);
    this.game.saveRoads(hall, grid, added).catch((error) => {
      console.error(error);
      this.toast('Сервер не зберіг дорогу: правила бази ще не оновлено, або забракло золота.', true);
    });
  }

  /** New road cells the treasury pays for. */
  private roadBudget(): number {
    return Math.max(0, Math.floor((this.game.me?.gold ?? 0) / ROAD_COST));
  }

  private roadsAfterDrag(hall: Hall, drag: { erase: boolean; cells: Cell[] }, budget: number): { grid: ZoneGrid; added: number } {
    return applyRoads(this.game.zonesOf(hall), hall, drag.cells, drag.erase, budget, this.lookup.code);
  }

  private zonesAfterDrag(hall: Hall, drag: { start: Cell; end: Cell; erase: boolean; cells: Cell[] }): ZoneGrid {
    if (this.zoneMode === ROAD) return this.roadsAfterDrag(hall, drag, this.roadBudget()).grid;
    const rect = { col0: drag.start.col, row0: drag.start.row, col1: drag.end.col, row1: drag.end.row };
    return applyZones(this.game.zonesOf(hall), hall, rect, this.zoneMode as 1 | 2, drag.erase, this.lookup.code);
  }

  private setZoneMode(kind: 0 | 1 | 2 | 3): void {
    if (kind === this.zoneMode) return;
    this.zoneMode = kind;
    this.dragZone = null;
    for (const button of this.zoneButtons) button.setAttribute('aria-pressed', String(Number(button.dataset.zone) === kind));
    document.body.classList.toggle('zoning', kind !== 0);
    this.updateBanner();
    this.view.refresh();
  }

  /** Countries to mark on the overlay. */
  markers(): Marker[] {
    return this.markerList;
  }

  /** The country a cell (land or water) belongs to, if any. */
  ownerAt(cell: Cell): Owner | null {
    const halls = this.game.halls;
    const onHall = hallAt(halls.values(), cell.col, cell.row);
    const hall = onHall ?? ownerOf(halls.values(), cell.col, cell.row);
    const country = hall && this.game.countryOf(hall);
    if (!country) return null;
    return { name: country.name, nick: country.nick, color: country.color, inner: country.inner ?? country.color, onHall: onHall !== null };
  }

  /** Keeps the banner in step with the zoom; call when the camera moves. */
  cameraMoved(): void {
    this.updateBanner();
  }

  private problemAt(cell: Cell): string | null {
    return placementProblem(cell.col, cell.row, this.game.halls.values(), this.lookup);
  }

  /** Brings everything in line with the game state after any change. */
  private sync(): void {
    const { game } = this;
    const uid = game.user?.uid ?? null;
    if (uid !== this.uid) {
      this.uid = uid;
      this.welcomed = false;
      this.closeModal(this.buildModal);
      this.closeModal(this.wipeModal);
      this.closeHall();
    }

    const me = game.me;
    this.halls = [];
    this.markerList = [];
    for (const hall of game.halls.values()) {
      const country = game.countryOf(hall);
      const outer = country?.color ?? '';
      const inner = country?.inner ?? outer;
      const jobs = (hall.uid === uid && this.pendingJobs) || country?.jobs || null;
      this.halls.push({ key: hall.key, col: hall.col, row: hall.row, color: hexToRgb(outer), inner: hexToRgb(inner), zones: game.zonesOf(hall), jobs });
      if (country) {
        this.markerList.push({ col: hall.col, row: hall.row, name: country.name, color: outer, inner, mine: hall.uid === uid });
      }
    }

    document.body.classList.toggle('has-country', me !== null);
    this.gold.hidden = me === null;
    this.goldAmount.textContent = me ? Math.floor(me.gold).toLocaleString('uk-UA') : '0';
    this.dock.hidden = me === null;
    if (me === null) {
      this.closeModal(this.buildModal);
      this.setZoneMode(0);
    }
    if (this.hallShown) {
      const hall = game.halls.get(this.hallShown.key);
      if (hall && game.countryOf(hall)) this.showHall(hall);
      else this.closeHall();
    }
    this.wipeButton.hidden = !(uid && game.isAdmin);
    if (this.wipeButton.hidden) this.closeModal(this.wipeModal);

    // The sheet stays open while the founding write is out: the local copy of
    // the data already shows the new country before the server has said yes.
    if (!this.choosing && !this.founding) {
      this.closeSheet();
      this.refused = null;
    }

    if (!this.welcomed && game.status === 'ready') {
      this.welcomed = true;
      const hall = game.myHall;
      if (hall && this.view.zoom() < CHOOSE_MIN_ZOOM) this.view.flyTo(hall.col, hall.row, HALL_VIEW_ZOOM, 1400);
    }

    this.updateBanner();
    this.view.refresh();
  }

  private updateBanner(): void {
    let text = '';
    let warning = false;
    if (this.game.status === 'offline') {
      text = 'Сервер гри не дає доступу до країн. Якщо ви адмін, опублікуйте правила бази даних.';
      warning = true;
    } else if (this.zoneMode === ROAD) {
      const drag = this.dragZone;
      const hall = this.game.myHall;
      if (drag && hall && !drag.erase) {
        const n = this.roadsAfterDrag(hall, drag, Infinity).added;
        text = `Нова дорога: ${n} кл., ${n * ROAD_COST} золота${n > this.roadBudget() ? ' (не вистачає)' : ''}.`;
      } else if (drag) text = 'Прибираєте дорогу.';
      else text = `Дорога: ведіть по своїй землі клітинка за клітинкою, ${ROAD_COST} золото за клітинку. Почніть на дорозі, щоб прибрати.`;
    } else if (this.zoneMode) {
      text = `${ZONE_NAMES[this.zoneMode]} зона: проведіть по своїй землі, щоб позначити клітинки. Почніть на позначеній, щоб стерти.`;
    } else if (this.choosing && this.sheet.hidden) {
      text =
        this.view.zoom() < CHOOSE_MIN_ZOOM
          ? 'Оберіть, де буде ваша країна: натисніть на мапу, щоб наблизитися.'
          : 'Натисніть на рівну землю, щоб поставити там ратушу.';
    }
    if (this.banner.textContent !== text) this.banner.textContent = text;
    this.banner.hidden = text === '';
    this.banner.classList.toggle('warning', warning);
    document.body.classList.toggle('has-banner', text !== '');
  }

  // Town hall window

  private buildJobs(): void {
    const box = byId('hall-jobs');
    JOBS.forEach(({ name, key, icon }, job) => {
      const row = document.createElement('div');
      row.className = 'job';
      row.style.setProperty('--job', JOB_COLORS[job]);
      const id = `job-${job}`;
      row.innerHTML =
        '<span class="job-icon"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" ' +
        `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg></span>` +
        `<label class="job-name" for="${id}"></label><output class="job-value" for="${id}">0</output>` +
        '<div class="job-track"><div class="job-meter"></div></div>';
      row.querySelector('label')!.textContent = name;
      const meter = row.querySelector<HTMLElement>('.job-meter')!;
      const value = row.querySelector<HTMLElement>('.job-value')!;
      let input: HTMLInputElement | null = null;
      if (key) {
        input = document.createElement('input');
        input.type = 'range';
        input.id = id;
        input.min = '0';
        input.step = '1';
        input.addEventListener('input', () => this.jobInput(key, input!));
        row.querySelector('.job-track')!.append(input);
      } else {
        row.classList.add('job-rest');
        row.querySelector('label')!.removeAttribute('for');
      }
      box.append(row);
      this.hallJobs.push({ row, input, meter, value });
    });
  }

  private openHall(hall: Hall): void {
    this.setZoneMode(0);
    this.showHall(hall);
    this.openModal(this.hallModal);
  }

  private closeHall(): void {
    this.flushJobs();
    this.hallShown = null;
    this.closeModal(this.hallModal);
  }

  /** The jobs of a hall's country as the window should show them. */
  private jobsOf(hall: Hall): Jobs {
    const mine = hall.uid === this.game.user?.uid;
    const jobs = (mine && this.pendingJobs) || this.game.countryOf(hall)?.jobs;
    return { transport: jobs?.transport ?? 0, build: jobs?.build ?? 0, work: jobs?.work ?? 0 };
  }

  /** Fills the window in for a hall: its people and what they do. */
  private showHall(hall: Hall): void {
    this.hallShown = hall;
    const country = this.game.countryOf(hall);
    const mine = hall.uid === this.game.user?.uid;
    const total = population(this.game.zonesOf(hall));
    byId('hall-country').textContent = country ? `${country.name} (${country.nick})` : '';
    byId('hall-pop').textContent = String(total);
    byId('hall-pop-word').textContent = peopleWord(total);
    byId('hall-pop-note').textContent =
      total >= MAX_PEOPLE
        ? `Найбільше людей, що може жити в країні: ${MAX_PEOPLE}.`
        : `Кожен житловий будинок додає ${PEOPLE_PER_HOME} людей.${mine ? '' : ' Розподіляти людей може лише господар.'}`;
    const counts = jobCounts(total, this.jobsOf(hall));
    this.hallJobs.forEach(({ input, meter, value }, job) => {
      value.textContent = String(counts[job]);
      meter.style.width = `${total ? (100 * counts[job]) / total : 0}%`;
      if (!input) return;
      input.max = String(total);
      input.disabled = !mine;
      // Leave a slider alone while the player is dragging it.
      if (document.activeElement !== input || !mine) input.value = String(counts[job]);
      input.setAttribute('aria-valuetext', `${counts[job]} з ${total}`);
    });
  }

  /** A job slider moved: at most as many people as are not busy with the other two jobs. */
  private jobInput(key: keyof Jobs, input: HTMLInputElement): void {
    const hall = this.hallShown;
    if (!hall || hall.uid !== this.game.user?.uid) return;
    const total = population(this.game.zonesOf(hall));
    const jobs = { ...this.jobsOf(hall) };
    // Shown counts, so jobs asked for beyond the people there are do not block the others.
    const counts = jobCounts(total, jobs);
    jobs.transport = counts[1];
    jobs.build = counts[2];
    jobs.work = counts[3];
    const others = jobs.transport + jobs.build + jobs.work - jobs[key];
    const next = Math.max(0, Math.min(Number(input.value), total - others));
    input.value = String(next);
    if (next === jobs[key]) return;
    jobs[key] = next;
    this.pendingJobs = jobs;
    this.showHall(hall);
    this.sync();
    clearTimeout(this.jobsTimer);
    this.jobsTimer = window.setTimeout(() => this.flushJobs(), 400);
  }

  /** Stores the jobs the player set, if any are waiting. */
  private flushJobs(): void {
    clearTimeout(this.jobsTimer);
    const jobs = this.pendingJobs;
    if (!jobs) return;
    this.game
      .saveJobs(jobs)
      .catch((error) => {
        console.error(error);
        this.toast('Сервер не зберіг розподіл людей: правила бази ще не оновлено.', true);
      })
      .finally(() => {
        if (this.pendingJobs === jobs) {
          this.pendingJobs = null;
          this.sync();
        }
      });
  }

  // Founding a country

  /** Points the colour wheel at one side of the border. */
  private editSide(side: keyof BorderColors): void {
    this.editing = side;
    for (const target of this.targets) {
      target.setAttribute('aria-checked', String(target.dataset.colorTarget === side));
    }
    this.wheel.set(hexToHsv(this.colors[side]));
    this.showColors();
  }

  private showColors(): void {
    for (const target of this.targets) {
      const side = target.dataset.colorTarget as keyof BorderColors;
      target.style.setProperty('--swatch', this.colors[side]);
    }
    this.sample.style.setProperty('--outer', this.colors.outer);
    this.sample.style.setProperty('--inner', this.colors.inner);
  }

  private openSheet(cell: Cell): void {
    this.candidate = cell;
    this.refused = null;
    if (this.sheet.hidden) {
      this.sheet.hidden = false;
      this.foundError.hidden = true;
      // On touch screens the keyboard would cover the map, so it waits for a tap on the field.
      if (matchMedia('(pointer: fine)').matches) this.nameInput.focus({ preventScroll: true });
    }
    this.updateBanner();
    this.view.reveal(cell.col, cell.row, this.sheet.getBoundingClientRect());
    this.view.refresh();
  }

  private closeSheet(): void {
    if (this.sheet.hidden) return;
    this.sheet.hidden = true;
    this.candidate = null;
    this.updateBanner();
    this.view.refresh();
  }

  private showFoundError(text: string): void {
    this.foundError.textContent = text;
    this.foundError.hidden = false;
  }

  private async found(): Promise<void> {
    const place = this.candidate;
    if (this.founding || !place) return;
    const name = this.nameInput.value.trim().replace(/\s+/g, ' ');
    if (name.length < NAME_MIN || name.length > NAME_MAX) {
      this.showFoundError(`Назва країни має бути від ${NAME_MIN} до ${NAME_MAX} символів.`);
      this.nameInput.focus();
      return;
    }
    const problem = this.problemAt(place);
    if (problem) {
      this.showFoundError(problem);
      return;
    }
    this.founding = true;
    this.foundSubmit.disabled = true;
    this.foundError.hidden = true;
    let founded = false;
    try {
      await this.game.found(place.col, place.row, name, this.colors.outer, this.colors.inner);
      founded = true;
    } catch (error) {
      console.error(error);
      this.showFoundError(foundErrorText(error));
    } finally {
      this.founding = false;
      this.foundSubmit.disabled = false;
    }
    if (founded) {
      this.nameInput.value = '';
      this.closeSheet();
      this.toast(`Країну «${name}» засновано. Ратуша вже стоїть!`);
      this.view.flyTo(place.col, place.row, Math.max(this.view.zoom(), HALL_VIEW_ZOOM), 900);
    }
    this.sync();
  }

  // Build window and wipe

  private buildCategories(): void {
    const tabs = byId('build-tabs');
    const list = byId('build-list');
    const buttons = CATEGORIES.map(({ name, color, ink, ring, icon }, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('role', 'tab');
      button.style.setProperty('--cat', color);
      button.style.setProperty('--cat-ink', ink);
      button.style.setProperty('--cat-ring', ring);
      button.innerHTML =
        '<span class="cat-icon"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" ' +
        `stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg></span>`;
      button.append(name);
      button.addEventListener('click', () => select(i));
      return button;
    });
    const select = (index: number) => {
      buttons.forEach((b, i) => {
        b.setAttribute('aria-selected', String(i === index));
        b.tabIndex = i === index ? 0 : -1;
      });
      const empty = document.createElement('p');
      empty.className = 'build-empty';
      empty.textContent = `Будівлі категорії «${CATEGORIES[index].name}» з’являться згодом.`;
      list.replaceChildren(empty);
      list.setAttribute('aria-label', CATEGORIES[index].name);
      list.style.setProperty('--cat-ring', CATEGORIES[index].ring);
    };
    tabs.append(...buttons);
    tabs.addEventListener('keydown', (e) => {
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      e.preventDefault();
      const at = buttons.findIndex((b) => b.getAttribute('aria-selected') === 'true');
      const next = (at + step + buttons.length) % buttons.length;
      select(next);
      buttons[next].focus();
    });
    select(0);
  }

  private openModal(modal: HTMLElement): void {
    if (!modal.hidden) return;
    this.lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modal.hidden = false;
    modal.querySelector<HTMLElement>('[aria-selected="true"], .button.secondary, button')?.focus();
  }

  private closeModal(modal: HTMLElement): void {
    if (modal.hidden) return;
    modal.hidden = true;
    this.lastFocus?.focus({ preventScroll: true });
    this.lastFocus = null;
  }

  private async wipe(): Promise<void> {
    this.wipeConfirm.disabled = true;
    try {
      await this.game.wipe();
      this.closeModal(this.wipeModal);
      this.toast('Мапу скинуто: усі країни, ратуші й зони видалено.');
    } catch (error) {
      console.error(error);
      this.closeModal(this.wipeModal);
      this.toast('Сервер не дозволив скинути мапу.', true);
    } finally {
      this.wipeConfirm.disabled = false;
    }
  }

  private toast(text: string, error = false): void {
    const box = this.toastBox;
    box.textContent = text;
    box.classList.toggle('error', error);
    box.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      box.hidden = true;
      if (this.refused) {
        this.refused = null;
        this.view.refresh();
      }
    }, TOAST_MS);
  }
}

/** Whether a cell lies under a town hall centred on `hall`. */
function onHallFootprint(cell: Cell, hall: Cell): boolean {
  const half = (HALL_SIZE - 1) / 2;
  return Math.abs(wrapDx(cell.col - hall.col)) <= half && Math.abs(cell.row - hall.row) <= half;
}

function foundErrorText(error: unknown): string {
  const code = String((error as { code?: string })?.code ?? (error as Error)?.message ?? '').toLowerCase();
  if (code.includes('permission')) {
    return 'Сервер не прийняв країну: це місце щойно зайняли, або правила бази ще не оновлені.';
  }
  if (code.includes('network') || code.includes('disconnect')) return 'Немає зв’язку із сервером. Перевірте інтернет.';
  return 'Не вдалося заснувати країну. Спробуйте ще раз.';
}
