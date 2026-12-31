import { ANY_STONE, BAKED_FISH, BAKED_MEAT, BAKED_POTATO, BREAD, COAL, FISH, FLOUR, FOODS, GRAIN, BOW, IRON, IRON_ORE, SPEAR, SWORD, isStone, isWood, ITEM_ACC, ITEM_OF, MEAT, POTATO, STRAW, WHEAT, WOOD } from './items';
import { type FoodLacks, type Market, type Shop } from './market';
import { FORGED } from './smithy';
import type { WorkKind } from './zones';

// The country's chains of production as their window shows them: what is
// made of what, how much there is of each thing and how much is needed (see
// market.ts), and in each chain the one place that holds up the rest, with
// the reason. A thing that is short only because what it is made of is
// missing holds nothing up itself: the reason is further back.

export interface Step {
  /** The kind of thing (WOOD, ANY_STONE: of any kind together). */
  kind: number;
  have: number;
  need: number;
  /** How much is still to be made (0: there is enough for now). */
  left: number;
  /** What keeps more of it from being made ('': nothing). */
  why: string;
  /** The step before it that it waits for: a kind of thing (0: none). */
  waits: number;
  /** Whether none of it is ripe yet. */
  grows: boolean;
  /** Whether it is what holds up its chain. */
  narrow: boolean;
}
export type Chain = Step[];

const DISH_CHAINS: readonly (readonly number[])[] = [
  [FISH, BAKED_FISH],
  [POTATO, BAKED_POTATO],
  [MEAT, BAKED_MEAT],
];

/** What makes a kind of thing, and what is said where there is none. */
const makerOf = (kind: number): [WorkKind, string] =>
  FORGED.includes(kind) ? ['smithy', 'Немає кузні'] :
  FOODS.includes(kind) ? ['bakery', 'Немає пекарні']
  : kind === FLOUR ? ['mill', 'Немає млина']
  : kind === FISH ? ['port', 'Немає рибацького пірса']
  : kind === WOOD ? ['sawmill', 'Немає лісопилки']
  : kind === ANY_STONE || kind === COAL || kind === IRON_ORE ? ['mine', 'Немає шахти']
  : ['farm', 'Немає ферми'];

/** What is said where the building stands, but can make none of it as it is. */
const cannot = (kind: number): string =>
  kind === WHEAT || kind === POTATO ? 'Немає грядок'
  : kind === GRAIN || kind === STRAW ? 'Немає молотарки'
  : kind === IRON || kind === SWORD ? 'Бракує плавильні'
  : kind === MEAT ? 'Немає тварин на пасовищі'
  : kind === WOOD ? 'Немає дерев у робочій зоні'
  : `Тут немає ${ITEM_OF[kind]}`;

const same = (kind: number, made: number): boolean => made === kind || (kind === WOOD && isWood(made)) || (kind === ANY_STONE && isStone(made)) || (kind === STRAW && made === GRAIN);

/** Why no more of a thing that is short is made; '' when it is being made, or waits only for what it is made of. */
function whyShort(kind: number, market: Market, shops: readonly Shop[], hands: (anchor: number) => number, lacks: FoodLacks | null): string {
  const [maker, none] = makerOf(kind);
  const there = shops.filter((s) => s.kind === maker);
  if (!there.length) return none;
  const able = there.filter((s) => s.makes.some((made) => same(kind, made)));
  if (!able.length) return cannot(kind);
  const open = able.filter((s) => s.makes.some((made) => same(kind, made) && s.allows(made) > 0));
  if (!open.length) return 'Стоїть через ваш ліміт';
  const tasks = open.map((s) => ({ s, task: market.tasks.get(s.anchor)! }));
  if (tasks.every(({ task }) => task.unbuilt)) return maker === 'mill' ? 'Бракує жорен' : maker === 'bakery' ? 'Бракує печі' : '';
  if (tasks.some(({ task }) => task.cold)) return 'Бракує палива для печі';
  if (tasks.every(({ task }) => task.lacks > 0)) return '';
  const people = tasks.reduce((n, { s, task }) => n + Math.max(0, task.hands - hands(s.anchor)), 0);
  if (people) return `Бракує людей: ${people}`;
  if (kind === WHEAT && lacks?.beds) return `Бракує грядок: ще ${lacks.beds}`;
  if (FOODS.includes(kind) && lacks?.ovens) return `Бракує печей: ще ${lacks.ovens}`;
  return '';
}

/**
 * The chains of a country: bread's always, the others where it has or makes
 * anything of them, and what it builds with, burns and feeds its animals
 * with, each on its own. `hands` is how many people work in a building.
 */
export function chainsOf(market: Market, shops: readonly Shop[], hands: (anchor: number) => number, lacks: FoodLacks | null = null): Chain[] {
  const good = (kind: number) => market.goods.get(kind);
  const known = (kind: number): boolean => !!good(kind) && (good(kind)!.have > 0 || good(kind)!.need > 0 || shops.some((s) => s.makes.some((made) => same(kind, made))));
  const makes = (kind: number) => shops.some((s) => s.makes.includes(kind));
  const idle = (kind: number): boolean => shops.every((s) => !s.makes.includes(kind) || !market.tasks.get(s.anchor)!.left.get(kind) || market.tasks.get(s.anchor)!.lacks > 0);
  const green = (kind: number): boolean => {
    const from = shops.filter((s) => s.makes.some((made) => same(kind, made) && s.allows(made) > 0));
    return from.length > 0 && from.every((s) => !s.makes.some((made) => same(kind, made) && s.ripe?.(made) !== false));
  };
  /** `raw`: a thing the country may do without, as it has other food; with nobody to bring any in, nothing is wrong. */
  const chain = (kinds: readonly number[], raw = 0): Chain => {
    const steps = kinds.map((kind, k): Step => {
      let { have = 0, need = 0, left = 0 } = good(kind) ?? {};
      if (kind === raw && !makes(kind)) [need, left] = [Math.min(need, have), 0];
      const why = left > 0 ? whyShort(kind, market, shops, hands, lacks) : '';
      return { kind, have, need, left, why, waits: k && left > 0 && !why && idle(kind) ? kinds[k - 1] : 0, grows: left > 0 && !why && green(kind), narrow: false };
    });
    // Where there is least of all that is needed, and of those alike the first: the rest wait for it.
    const held = steps.filter((s) => s.why).sort((a, b) => a.have / a.need - b.have / b.need)[0];
    if (held) held.narrow = true;
    return steps;
  };
  const out = [chain(makes(GRAIN) || known(GRAIN) ? [WHEAT, GRAIN, FLOUR, BREAD] : [WHEAT, FLOUR, BREAD])];
  for (const [raw, dish] of DISH_CHAINS) {
    if (makes(raw) || (good(raw)?.have ?? 0) > 0 || (good(dish)?.have ?? 0) > 0) out.push(chain([raw, dish], raw));
  }
  // Where there is a smithy, ore leads on to iron and swords.
  const forge = shops.some((s) => s.kind === 'smithy');
  for (const kind of [WOOD, COAL, ANY_STONE, IRON_ORE, STRAW]) {
    if (kind === IRON_ORE && forge) out.push(chain([IRON_ORE, IRON, SWORD]));
    else if (known(kind)) out.push(chain([kind]));
  }
  for (const kind of forge ? [SPEAR, BOW] : [IRON, SWORD, SPEAR, BOW]) if (known(kind)) out.push(chain([kind]));
  return out;
}

/** What is said of a step that was tapped: how much there is, and why there is no more. */
export function stepSays(s: Step): string {
  const count = s.need > s.have ? `є ${s.have}, треба ${s.need}` : `є ${s.have}, цього досить`;
  const doing = s.why || (s.left > 0 ? (s.waits ? `Чекає на ${ITEM_ACC[s.waits]}` : s.grows ? 'Ще росте' : 'Поповнюють') : '');
  return `${count}.${doing ? ` ${doing}.` : ''}`;
}
