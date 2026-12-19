import { MAX_SLOTS, SLOTS, type WorkKind } from './zones';

// The town hall steward (керівник): one adult sitting in the town hall who
// dynamically reassigns the rest of the town's grown-ups while the player is
// away, without overwriting the player's own job sliders or workplace slots.
//
// Priorities:
//   1. Prevent starvation: unblock full food yards, staff bakeries/ports/mills/farms,
//      or finish planned food buildings when food is short.
//   2. Keep logistics flowing: carriers whenever yards are full or loose items pile up.
//   3. Build homes (so the town renews itself) and planned buildings/roads.
//   4. Forestry (sawmills) and marked gathering / ruin salvage.

export type StewardFocus = 'food' | 'storage' | 'build' | 'gather' | 'balanced';

export interface StewardWorkplace {
  anchor: number;
  kind: WorkKind;
  /** Whether this building currently has real work to do (inputs/trees/fields available and output room). */
  active: boolean;
  /** Whether its yard is currently full and needs carriers to clear it. */
  yardFull: boolean;
  /** Higher means more urgent within its category (e.g. ripe crops on a farm). */
  urgency: number;
  /** Workers it takes at most (SLOTS if not given; a bakery with ovens one at each). */
  slots?: number;
}

export interface StewardInput {
  /** Total living grown-ups (including the steward themselves). */
  adults: number;
  /** Total living population (adults + children). */
  living: number;
  /** Currently hungry people. */
  hungry: number;
  /** Bread + fish currently in stock. */
  food: number;
  /** Logs of all woods currently in stock. */
  logs: number;
  /** Stone + sandstone currently in stock. */
  stone: number;
  /** Whether warehouses exist with free space for loose items. */
  hasStoreRoom: boolean;
  /** Number of loose items lying outside warehouses. */
  looseItems: number;
  /** Built workplaces and their live readiness. */
  workplaces: StewardWorkplace[];
  /** Number of planned/in-progress food workplace sites that can be worked on. */
  foodSites: number;
  /** Number of home sites needed for unhoused people that can be worked on. */
  homeSites: number;
  /** Number of other buildable sites + planned road cells past the border. */
  otherSites: number;
  /** Whether any construction site is waiting on missing logs or stone. */
  needLogs: boolean;
  needStone: boolean;
  /** Number of marked gather/salvage cells with work left. */
  gatherCells: number;
  /** Number of marked salvage cells in ruins (picked up quickly and high value). */
  salvageCells: number;
}

export interface StewardPlan {
  carriers: number;
  builders: number;
  workers: number;
  /** Desired worker slots per workplace anchor (1 to its slots). */
  staff: Map<number, number>;
  focus: StewardFocus;
}

const FOOD_ORDER: Record<WorkKind, number> = {
  bakery: 0,
  port: 1,
  mill: 2,
  farm: 3,
  sawmill: 4,
};

const isFoodKind = (kind: WorkKind) => kind === 'bakery' || kind === 'port' || kind === 'mill' || kind === 'farm';

/**
 * Decides how the steward shares the remaining grown-ups (`adults - 1`)
 * across carriers, builders, workplace slots and free gatherers at a moment
 * during offline time.
 */
export function planSteward(input: StewardInput): StewardPlan {
  const pool = Math.max(0, input.adults - 1);
  const staff = new Map<number, number>();
  if (pool <= 0) return { carriers: 0, builders: 0, workers: 0, staff, focus: 'balanced' };

  let left = pool;
  let carriers = 0;
  let builders = 0;
  let slotted = 0;
  let freeWorkers = 0;

  const foodTarget = Math.max(4, input.living * 3);
  const foodCrisis = input.hungry > 0 || input.food < Math.max(2, input.living);
  const foodLow = foodCrisis || input.food < foodTarget;

  const foodPosts = input.workplaces
    .filter((w) => isFoodKind(w.kind))
    .sort((a, b) => FOOD_ORDER[a.kind] - FOOD_ORDER[b.kind] || b.urgency - a.urgency);
  const activeFood = foodPosts.filter((w) => w.active);
  const activeSawmills = input.workplaces.filter((w) => w.kind === 'sawmill' && w.active).sort((a, b) => b.urgency - a.urgency);

  const stalledFood = foodPosts.filter((w) => w.yardFull).length;
  const stalledOther = input.workplaces.filter((w) => !isFoodKind(w.kind) && w.yardFull).length;
  const stalledTotal = stalledFood + stalledOther;
  const totalSites = input.foodSites + input.homeSites + input.otherSites;

  const addCarrier = (n = 1) => {
    const k = Math.min(left, n);
    carriers += k;
    left -= k;
    return k;
  };
  const addBuilder = (n = 1) => {
    const k = Math.min(left, n);
    builders += k;
    left -= k;
    return k;
  };
  const most = new Map(input.workplaces.map((w) => [w.anchor, w.slots ?? SLOTS]));
  const addSlot = (anchor: number, cap = SLOTS) => {
    if (left <= 0) return false;
    const cur = staff.get(anchor) ?? 0;
    if (cur >= Math.min(cap, most.get(anchor) ?? SLOTS)) return false;
    staff.set(anchor, cur + 1);
    slotted++;
    left--;
    return true;
  };
  const addGatherer = (n = 1) => {
    const k = Math.min(left, n);
    freeWorkers += k;
    left -= k;
    return k;
  };

  let focus: StewardFocus = 'balanced';

  // 1. Food crisis: keep people alive above all else.
  if (foodCrisis) {
    focus = 'food';
    if (stalledFood > 0 && input.hasStoreRoom) addCarrier(1);
    for (const post of activeFood) addSlot(post.anchor, 1);
    // Double up on urgent food production while people are hungry or nearly out of food.
    for (let round = 2; round <= SLOTS && left > 0; round++) {
      for (const post of activeFood) addSlot(post.anchor, round);
    }
    if (!activeFood.length && input.foodSites > 0) addBuilder(Math.min(2, input.foodSites * 2));
  }

  // 2. Logistics: keep yards clear and haul loose items to warehouses.
  if (left > 0 && input.hasStoreRoom && (stalledTotal > 0 || input.looseItems > 0)) {
    const wantCarriers = Math.max(
      stalledTotal > 0 ? 1 : 0,
      input.looseItems > 0 ? 1 : 0,
      Math.min(Math.ceil(pool * 0.28), stalledTotal + Math.floor(input.looseItems / 18)),
    );
    if (wantCarriers > carriers) {
      addCarrier(wantCarriers - carriers);
      if (focus === 'balanced' && (stalledTotal > 0 || input.looseItems >= 18)) focus = 'storage';
    }
  }

  // 3. Steady food production when reserves are below comfort level.
  if (left > 0 && foodLow) {
    for (const post of activeFood) addSlot(post.anchor, 1);
    if (focus === 'balanced' && activeFood.length) focus = 'food';
  }

  // 4. Construction: finish food buildings, homes for unhoused people, and other sites.
  if (left > 0 && totalSites > 0) {
    const urgent = input.foodSites + input.homeSites;
    const wantBuilders = Math.max(1, Math.min(urgent > 0 ? Math.max(2, urgent) : 2, Math.ceil(pool * 0.35)));
    if (wantBuilders > builders) {
      addBuilder(wantBuilders - builders);
      if (focus === 'balanced' && urgent > 0) focus = 'build';
    }
  }

  // 5. Salvage & critical gathering (stone/logs needed by waiting construction sites).
  if (left > 0 && input.salvageCells > 0) {
    addGatherer(Math.min(2, input.salvageCells));
    if (focus === 'balanced') focus = 'gather';
  }
  if (left > 0 && (input.needLogs || input.logs < 6)) {
    for (const mill of activeSawmills) addSlot(mill.anchor, 1);
  }
  if (left > 0 && input.gatherCells > 0 && (input.needStone || input.needLogs || input.stone < 4)) {
    addGatherer(Math.min(2, input.gatherCells));
    if (focus === 'balanced') focus = 'gather';
  }

  // 6. Normal sawmills and gathering so the town keeps growing its stockpile.
  if (left > 0) {
    for (const mill of activeSawmills) addSlot(mill.anchor, 1);
  }
  if (left > 0 && input.gatherCells > 0 && freeWorkers === 0) {
    addGatherer(1);
    if (focus === 'balanced') focus = 'gather';
  }

  // 7. Distribute remaining adults across active backlogs so nobody sits idle if work exists.
  let progress = true;
  while (left > 0 && progress) {
    progress = false;
    // Extra food hands until reserves are generous (6 meals per person).
    if (input.food < Math.max(8, input.living * 6)) {
      for (const post of activeFood) {
        if (addSlot(post.anchor, MAX_SLOTS)) progress = true;
      }
    }
    // Extra builders when there is active building work.
    if (left > 0 && totalSites > 0 && builders < totalSites * 3) {
      addBuilder(1);
      progress = true;
    }
    // Extra sawmill hands (felling & forestry).
    for (const mill of activeSawmills) {
      if (addSlot(mill.anchor, MAX_SLOTS)) progress = true;
    }
    // Extra gatherers for marked areas.
    if (left > 0 && input.gatherCells > 0 && freeWorkers < input.gatherCells * 2) {
      addGatherer(1);
      progress = true;
    }
    // Extra carriers if warehouses still have loose items to bring in.
    if (left > 0 && input.hasStoreRoom && input.looseItems > carriers * 6) {
      addCarrier(1);
      progress = true;
    }
    // If reserves are already full, still staff idle food buildings (e.g. farms/ports) rather than waste hands.
    for (const post of activeFood) {
      if (addSlot(post.anchor, MAX_SLOTS)) progress = true;
    }
  }

  return { carriers, builders, workers: slotted + freeWorkers, staff, focus };
}
