import { ANNEXED_GRIEF } from './capture';
import { CAMEL, COW, GOAT, HANDS, HORSE, MUSKOX, PER_CELL, SHEEP } from './animals';
import { ARMY, BOSS, BUILDING, CATCH_FISH, CHOP_TREE, BUILD_ROAD, COMMANDER, DIG_MINE, GENERAL, MINE_STONE, STEWARD, TRANSPORT, UNEMPLOYED, WORKERS } from './work';
import { TERRITORY_RADIUS } from './config';
import { growText } from './crops';
import { BED_HOUR, DAY, RISE_HOUR } from './daytime';
import { MAX_AWAY } from './offline';
import { BIRTH_EVERY, FULL, GRACE, GROW_UP, HEAL, HEAL_HOME, HEALTH, STARVE } from './folk';
import { GROW_TREE } from './grove';
import { box, type Pen, PINK, RED, type Scene } from './guide-art';
import {
  BAKED_FISH,
  BAKED_MEAT,
  BAKED_POTATO,
  BREAD,
  COAL,
  FIR_LOG,
  FIR_SAPLING,
  FISH,
  FLOUR,
  GRAIN,
  BOW,
  IRON,
  IRON_ORE,
  ITEM_TITLES,
  LOG,
  MEAT,
  OAK_SAPLING,
  PALM_LOG,
  PALM_SAPLING,
  POTATO,
  SANDSTONE,
  SEED,
  STONE,
  STORE_STACK,
  SPEAR,
  STRAW,
  SWORD,
  WHEAT,
} from './items';
import { WEAPON_HARM } from './smithy';
import { CALLING_JOY, FOOD_JOY, FOOD_KINDS, FULL_JOY, HEALTH_JOY, HOME_JOY } from './mood';
import { WAR_DELAY } from './relations';
import { COAL_BURNS, LOG_BURNS } from './fuel';
import { OVEN_STONES } from './ovens';
import { MAX_STOREYS } from './storeys';
import { MAX_OFFERS } from './trade';
import { BROADLEAF, FIR, PALM } from './trees';
import { OFFICE_GRACE } from './districts';
import { SEAT_REACH } from './territory';
import { SURVEY_RADIUS, SURVEY_SECONDS } from './underground';
import { WALK_BEYOND } from './ways';
import { WORK_MAX } from './zones';

// What the guide says (its window is guide-ui.ts, its pictures' pen
// guide-art.ts): topics, each a few pictures with a short line under each.
// Numbers come from the game's own settings, so the guide keeps up with them;
// what a picture shows is painted by the map's own art.

/** Where in the interface something is done: buttons of the page by their id, or words on a button, a tab or a window, in the order they are pressed. */
export type Press = { button: string } | { say: string; color?: string };

export interface Step {
  scene: Scene;
  text: string;
  press?: readonly Press[];
}

/** A line of a list: a small picture, a name and a few words. */
export interface Entry {
  scene: Scene;
  name: string;
  text: string;
}

export interface Topic {
  id: string;
  title: string;
  cover: Scene;
  steps: readonly Step[];
  /** A list after the steps. */
  list?: readonly Entry[];
}

const hours = (seconds: number) => `${seconds / 3600} год`;
const minutes = (seconds: number) => `${seconds / 60} хв`;
const scene = (across: number, paint: (p: Pen) => void): Scene => ({ across, paint });

const PLUS: Press = { button: 'build-open' };
const GATHER: Press = { button: 'zone-gather' };
const HOMES: Press = { button: 'zone-home' };
const SURVEY: Press = { button: 'zone-survey' };
const GROWTH: Press = { say: 'Ріст', color: '#45a85a' };
const INDUSTRY: Press = { say: 'Промисловість', color: '#8a5a3c' };
const POLITICS: Press = { say: 'Політика', color: '#ffffff' };
const ECONOMY: Press = { say: 'Економіка', color: '#d9a514' };
const LOGISTICS: Press = { say: 'Логістика', color: '#7d8791' };
const WAR: Press = { say: 'Війна', color: '#df4549' };
const say = (text: string): Press => ({ say: text });

/** A town of a few homes, a road and a hall, for covers. */
const town = scene(9, (p) => {
  p.land();
  p.wood(BROADLEAF, 0, 0, 2, 2);
  p.zone(1, box(6, 1, 2, 4));
  p.road([...box(0, 4, 5, 1), [5, 4], [5, 3], [5, 2], [5, 1]]);
  p.hall(2, 1);
  p.homes([
    { x: 6, y: 1, w: 2, h: 2, wood: 1 },
    { x: 6, y: 3, w: 2, h: 1, wood: 2 },
    { x: 6, y: 4, w: 1, h: 1, wood: 3 },
  ]);
  p.people([
    { x: 1.4, y: 4.5, job: TRANSPORT, load: LOG },
    { x: 4.6, y: 4.6, job: WORKERS },
    { x: 5.5, y: 2.6, job: BUILDING },
  ]);
});

const founded = scene(38, (p) => {
  p.land();
  p.patch('sea', 0, 21, 38, 5);
  p.wood(BROADLEAF, 0, 0, 11, 7);
  p.wood(BROADLEAF, 25, 14, 13, 6);
  p.wood(FIR, 30, 0, 8, 6);
  p.border(19, 12.5, 11);
  p.hall(17.5, 11);
});

const jobsAtHall = scene(6, (p) => {
  p.land();
  p.hall(1.5, 0.2);
  p.people([
    { x: 1.5, y: 3.55, job: TRANSPORT },
    { x: 2.5, y: 3.6, job: BUILDING },
    { x: 3.5, y: 3.6, job: WORKERS },
    { x: 4.5, y: 3.55, job: UNEMPLOYED },
  ]);
});

const marking = scene(6, (p) => {
  p.land();
  p.wood(BROADLEAF, 0, 0, 4, 2);
  p.rocks([[4.4, 2.4], [4.75, 2.75], [3.4, 2.6], [5.4, 2.4]]);
  p.wildWheat([[0.4, 3.3], [0.8, 3.6], [1.4, 3.4], [1.7, 3.7]]);
  p.marked([...box(1, 0, 3, 2), ...box(3, 2, 3, 1)]);
  p.people([{ x: 1.4, y: 2.5, job: WORKERS }]);
});

const storing = scene(6, (p) => {
  p.land();
  p.trees(BROADLEAF, [[0.4, 0.4], [5.6, 0.5], [0.5, 3.4]]);
  p.store(box(2, 1, 3, 2), [[[LOG, 21]], [[STONE, 12]], [], [[WHEAT, 15]], [[BREAD, 9]]]);
  p.things([[LOG, 0.7, 2.2], [LOG, 1.1, 1.5]]);
  p.people([
    { x: 1.55, y: 2.4, job: TRANSPORT, load: LOG },
    { x: 4.6, y: 3.4, job: TRANSPORT },
  ]);
});

const housing = scene(6, (p) => {
  p.land();
  p.trees(BROADLEAF, [[0.4, 0.5], [0.5, 3.4]]);
  p.zone(1, box(1, 1, 4, 2));
  p.homes([{ x: 1, y: 1, w: 2, h: 2, wood: 1 }]);
  p.homeSite(3, 1, 2, 1, 0.55);
  p.people([
    { x: 3.7, y: 1.85, job: BUILDING, work: true },
    { x: 4.6, y: 3.35, job: BUILDING, load: LOG },
  ]);
});

const farming = scene(6, (p) => {
  p.land();
  p.farm(0.5, 0.5, 2, 2);
  p.beds(box(3, 0, 3, 2), 'ripe');
  p.beds(box(3, 2, 3, 1), 'growing');
  p.people([
    { x: 3.5, y: 3.35, job: WORKERS, load: WHEAT },
    { x: 1.5, y: 2.9, job: WORKERS },
  ]);
});

const breadChain = scene(6, (p) => {
  p.land();
  p.chain(1, 2, [[WHEAT, FLOUR, BREAD]]);
});

const pier = scene(6, (p) => {
  p.land('grass', 1);
  p.trees(BROADLEAF, [[0.5, 0.45], [5.4, 0.5]]);
  p.workshop('port', 2, 1, 2, 3, { shore: 0 });
  p.things([[FISH, 1.3, 0.4], [FISH, 1.7, 0.65]], 1.4);
  p.people([{ x: 3, y: 1.4, job: WORKERS, load: FISH }]);
});

const herd = scene(6, (p) => {
  p.land();
  p.trees(BROADLEAF, [[0.4, 0.4], [5.6, 3.5], [5.3, 0.4]]);
  p.animals([[COW, 1.6, 1.4, 0.3], [COW, 2.9, 0.9, -0.4], [COW, 2.5, 2.2, 2.8], [COW, 4.1, 1.7, 0.1], [COW, 3.6, 3, -2.6]]);
});

const pen = scene(6, (p) => {
  p.land();
  p.farm(0.3, 0.5, 2, 2);
  p.pasture(2.7, 0.5, 3, 3);
  p.animals([[COW, 3.4, 1.3, 0.4], [COW, 4.7, 1.1, 2.6], [COW, 4.4, 2.6, -0.5], [COW, 3.4, 2.6, 0.2, 0.6]]);
  p.people([{ x: 2.35, y: 3, job: WORKERS, load: STRAW }]);
});

const sawing = scene(6, (p) => {
  p.land();
  p.wood(BROADLEAF, 3, 0, 3, 3);
  p.sawmill(0.6, 0.7, 2, 2, 1);
  p.things([[LOG, 0.9, 3.2], [LOG, 1.5, 3.4], [LOG, 2, 3.15]]);
  p.people([{ x: 2.75, y: 2.6, job: WORKERS, load: LOG }]);
});

const mining = scene(6, (p) => {
  p.land();
  p.rocks([[0.5, 0.5], [0.8, 0.9], [5.4, 3.3], [5.1, 0.6]]);
  p.workshop('mine', 2, 0.8, 2, 2);
  p.things([[COAL, 4.5, 2.5], [IRON_ORE, 4.9, 2.1], [STONE, 1.4, 2.6]], 1.3);
  p.people([{ x: 3, y: 3.2, job: WORKERS, load: COAL }]);
});

const forging = scene(6, (p) => {
  p.land();
  p.trees(BROADLEAF, [[0.4, 0.4], [5.6, 3.5]]);
  p.workshop('smithy', 2, 0.8, 2, 2);
  p.things([[SWORD, 4.7, 1.2], [SPEAR, 5, 2], [BOW, 4.6, 2.7], [IRON, 1.3, 2.6]], 1.4);
  p.people([{ x: 3, y: 3.2, job: WORKERS, load: SWORD }]);
});

/** An office of the border by the edge of a city's land, with the square it adds. */
const growing = (on: boolean) =>
  scene(6, (p) => {
    p.land();
    p.trees(BROADLEAF, [[0.5, 0.5], [5.6, 0.6], [5.4, 3.5]]);
    p.officeLand(box(3, 0, 3, 4).filter(([x, y]) => x < 5 || y % 3), on);
    p.workshop('district', 1, 1, 2, 2);
    p.people([{ x: 2, y: 3.4, job: WORKERS }, ...(on ? [{ x: 4.4, y: 2.2, job: BUILDING }] : [])]);
  });

const rioting = scene(6, (p) => {
  p.land();
  p.hall(1.5, 0.5);
  p.people([{ x: 0.9, y: 3.9, flag: [RED, PINK], load: SPEAR }, { x: 2.1, y: 4.2, flag: [RED, PINK] }, { x: 3.4, y: 4.2, flag: [RED, PINK] }, { x: 4.6, y: 3.9, flag: [RED, PINK] }, { x: 5.2, y: 2.4, job: ARMY }]);
});

const night = scene(6, (p) => {
  p.land();
  p.trees(BROADLEAF, [[0.4, 0.5], [5.5, 3.4], [0.6, 3.3]]);
  p.zone(1, box(1, 1, 4, 2));
  p.homes([
    { x: 1, y: 1, w: 2, h: 2, wood: 1 },
    { x: 3, y: 1, w: 2, h: 1, wood: 2 },
    { x: 3, y: 2, w: 1, h: 1, wood: 1 },
    { x: 4, y: 2, w: 1, h: 1, wood: 2 },
  ], true);
  p.people([
    { x: 1.5, y: 1.6, zs: 2 },
    { x: 2.5, y: 1.6, zs: 2, size: 0.7 },
    { x: 3.5, y: 1.65, zs: 2 },
    { x: 4.5, y: 2.65, zs: 2 },
  ], false);
  p.night([[2, 2, 2.2], [4, 2, 2.2]]);
});

const leading = scene(6, (p) => {
  p.land();
  p.hall(0.3, 0.3, true);
  p.workshop('bakery', 3.8, 0.9, 2, 2);
  p.people([
    { x: 1.8, y: 2.1, job: STEWARD },
    { x: 4.8, y: 3.3, job: BOSS },
    { x: 4.3, y: 3.5, job: WORKERS },
  ]);
});

const trading = scene(6, (p) => {
  p.land();
  p.road(box(0, 3, 6, 1));
  p.store(box(2, 2, 3, 1), [[[WHEAT, 18]], [[WHEAT, 9]]]);
  p.board(3.5, 2, [{ gk: WHEAT, gn: 3, wk: STONE, wn: 2, deals: 9 }]);
  p.people([{ x: 1.4, y: 3.5, job: TRANSPORT, load: STONE, flag: [RED, PINK] }]);
});

const neighbours = scene(8, (p) => {
  p.land();
  p.hall(0.2, 1);
  p.hall(4.8, 1, false, RED, PINK);
  p.people([{ x: 3.6, y: 2.4 }, { x: 4.4, y: 2.4, flag: [RED, PINK] }]);
});

const guarding = scene(6, (p) => {
  p.land();
  p.workshop('barracks', 0.5, 0.6, 2, 2);
  p.store(box(4, 1, 1, 2), [[[BREAD, 12]], [[BREAD, 6]]]);
  p.people([
    { x: 3.35, y: 1.6, job: ARMY },
    { x: 3.3, y: 2.5, job: ARMY },
    { x: 5.5, y: 2.2, flag: [RED, PINK] },
  ]);
});

const assault = scene(8, (p) => {
  p.land();
  p.hall(4.8, 1, false, RED, PINK);
  p.people([
    { x: 1.6, y: 1.8, job: COMMANDER, load: SWORD },
    { x: 2.6, y: 1.4, job: ARMY, load: SWORD },
    { x: 2.6, y: 2.5, job: ARMY, load: SPEAR },
    { x: 1.2, y: 2.9, job: ARMY, load: BOW },
    { x: 4.1, y: 1.6, job: ARMY, load: SPEAR, flag: [RED, PINK] },
    { x: 4.1, y: 2.6, job: ARMY, flag: [RED, PINK] },
  ]);
});

const everything = scene(6, (p) => {
  p.land();
  p.store(box(0, 0, 6, 4), [
    [[LOG, 27]], [[STONE, 27]], [[WHEAT, 27]], [[FLOUR, 27]], [[BREAD, 27]], [[FISH, 27]],
    [[FIR_LOG, 27]], [[SANDSTONE, 27]], [[STRAW, 27]], [[GRAIN, 27]], [[BAKED_FISH, 27]], [[POTATO, 27]],
    [[PALM_LOG, 27]], [[COAL, 27]], [[SEED, 27]], [[MEAT, 27]], [[BAKED_MEAT, 27]], [[BAKED_POTATO, 27]],
    [[OAK_SAPLING, 27]], [[IRON_ORE, 27]], [[IRON, 27]], [[SWORD, 27]], [[SPEAR, 27]], [[BOW, 27]],
  ]);
});

/** Somebody by themselves, for the list of jobs. */
const person = (job: number) => scene(0.9, (p) => {
  p.land();
  p.people([{ x: 0.45, y: 0.34, job }], false);
});
/** A thing by itself, for the list of things. */
const thing = (kind: number, text: string): Entry => ({
  scene: scene(1.5, (p) => {
    p.land();
    p.plate(0.75, 0.5, kind, 0.92);
  }),
  name: ITEM_TITLES[kind],
  text,
});

export const TOPICS: readonly Topic[] = [
  {
    id: 'start',
    title: 'Перші кроки',
    cover: town,
    steps: [
      { scene: founded, text: `Натисніть на рівну землю й заснуйте країну. Вона займе ${TERRITORY_RADIUS} клітинок довкола ратуші.` },
      { scene: jobsAtHall, text: 'Відкрийте ратушу й роздайте людям роботу повзунками.', press: [say('Ратуша')] },
      { scene: marking, text: 'Позначте дерева й каміння: робітники їх добудуть.', press: [GATHER] },
      { scene: storing, text: 'Позначте склад. Туди зноситимуть усе, що лежить на землі.', press: [PLUS, ECONOMY, say('Склад')] },
      { scene: housing, text: 'Позначте житлову зону. Домівки люди зведуть самі.', press: [HOMES] },
      { scene: breadChain, text: `Подбайте про їжу: ферма, млин, пекарня. Перші ${hours(GRACE)} засновники ситі.`, press: [PLUS, GROWTH, say('Ферма')] },
    ],
  },
  {
    id: 'people',
    title: 'Люди й робота',
    cover: jobsAtHall,
    steps: [
      { scene: jobsAtHall, text: 'Скільки людей на якій роботі, вирішують повзунки в ратуші.', press: [say('Ратуша')] },
      { scene: town, text: 'Зверху показники всієї країни, а в ратуші цього міста. Натисніть на показник, і побачите, з чого він складається.', press: [say('Ратуша'), say('Щастя')] },
      { scene: trading, text: 'Під повзунком оберіть, що ці люди роблять спершу. Решту вони зроблять потім.', press: [say('Ратуша'), say('Спершу'), say('Торгівля')] },
      {
        scene: scene(6, (p) => {
          p.land();
          p.workshop('bakery', 2, 0.6, 2, 2);
          p.people([{ x: 3, y: 3.1, job: WORKERS }, { x: 2.4, y: 3.4, job: WORKERS }, { x: 3.6, y: 3.4, job: WORKERS }]);
        }),
        text: 'Нова будівля стоїть без людей. Натисніть на неї, тоді на «+», щоб найняти робітника.',
        press: [say('Робітники'), say('+')],
      },
    ],
    list: [
      { scene: person(UNEMPLOYED), name: 'Безробітний', text: 'Вільний. Його можуть найняти начальник, керівник чи командир.' },
      { scene: person(TRANSPORT), name: 'Транспортувальник', text: 'Зносить речі на склади.' },
      { scene: person(BUILDING), name: 'Будівельник', text: 'Зводить будівлі й прокладає дороги.' },
      { scene: person(WORKERS), name: 'Робітник', text: 'Працює в будівлі, а без неї добуває позначене.' },
      { scene: person(BOSS), name: 'Начальник', text: 'Робітник, який ще й керує своєю будівлею.' },
      { scene: person(STEWARD), name: 'Керівник', text: 'Сидить у ратуші й сам керує всім містом.' },
      { scene: person(ARMY), name: 'Солдат', text: 'Відганяє злодіїв.' },
      { scene: person(COMMANDER), name: 'Командир', text: 'Солдат, який сам набирає інших.' },
      { scene: person(GENERAL), name: 'Генерал', text: 'Керує військом і роздає зброю. Наймають його в ратуші.' },
    ],
  },
  {
    id: 'gather',
    title: 'Видобуток',
    cover: marking,
    steps: [
      { scene: marking, text: 'Проведіть по деревах, камінню чи дикій пшениці. Добувають робітники без будівлі.', press: [GATHER] },
      {
        scene: scene(4.5, (p) => {
          p.land();
          p.trees(BROADLEAF, [[1.2, 1.3], [0.5, 0.5], [0.4, 2.4]], 1.25);
          p.rocks([[3.2, 1.6], [3.7, 1.9], [3.5, 1.15]]);
          p.bar(1.2, 0.9, 0.6);
          p.bar(3.2, 1.25, 0.35, true);
          p.people([{ x: 1.65, y: 1.55, job: WORKERS, work: true }, { x: 2.8, y: 1.9, job: WORKERS, work: true }]);
          p.things([[LOG, 1.6, 2.4], [STONE, 3, 2.5]]);
        }),
        text: `Дерево рубають ${minutes(CHOP_TREE)}, з нього одна колода. Валун добувають ${minutes(MINE_STONE)}, з нього один камінь.`,
      },
      {
        scene: scene(4.5, (p) => {
          p.land();
          p.wildWheat([[0.5, 0.6], [1.1, 0.9], [0.6, 1.4], [1.4, 1.6], [0.8, 2.2], [1.6, 2.4], [1.7, 0.6]]);
          p.people([{ x: 2.5, y: 1.6, job: WORKERS, load: SEED }]);
          p.things([[SEED, 3.3, 1.3], [SEED, 3.6, 1.8]], 1.6);
        }),
        text: 'Дика пшениця дає насіння для ферми.',
      },
      {
        scene: scene(4.5, (p) => {
          p.land();
          p.trees(BROADLEAF, [[0.8, 0.9], [1.9, 0.9, 1], [3, 0.9, 3], [4, 0.9, 7]], 1.45);
          p.things([[OAK_SAPLING, 1.4, 2.2], [OAK_SAPLING, 2.2, 2.3], [OAK_SAPLING, 3, 2.2]], 1.5);
        }),
        text: 'З одного дерева можна зняти три саджанці. Потім лишиться голий стовбур.',
        press: [say('Дерево'), say('Збирати саджанці')],
      },
      {
        scene: scene(38, (p) => {
          p.land();
          p.wood(BROADLEAF, 28, 3, 7, 6);
          p.wood(FIR, 2, 15, 6, 6);
          p.border(17, 12.5, 11);
          p.hall(15.5, 11);
          p.marked(box(30, 4, 4, 4));
        }),
        text: `Добувати можна й за кордоном, до ${WALK_BEYOND} клітинок від нього.`,
      },
    ],
  },
  {
    id: 'homes',
    title: 'Домівки',
    cover: housing,
    steps: [
      { scene: housing, text: 'Позначте житлову зону. На людину треба одну клітинку, а хто не має дому, живе в ратуші.', press: [HOMES] },
      {
        scene: scene(6, (p) => {
          p.land();
          p.homes([
            { x: 0.4, y: 0.9, w: 1, h: 1, wood: 1 },
            { x: 1.45, y: 0.9, w: 1, h: 1, wood: 2 },
            { x: 2.5, y: 0.9, w: 1, h: 1, wood: 3 },
            { x: 3.55, y: 0.9, w: 1, h: 1, wood: 0, material: 4 },
            { x: 4.6, y: 0.9, w: 1, h: 1, wood: 0, material: 5, biome: 2 },
          ]);
          [LOG, FIR_LOG, PALM_LOG, STONE, SANDSTONE].forEach((kind, k) => p.plate(0.9 + k * 1.05, 2.6, kind, 0.8));
        }),
        text: 'З чого дім, такий у нього й вигляд. На клітинку йде одна колода чи камінь.',
      },
      {
        scene: scene(5.4, (p) => {
          p.land();
          const bed = (material: number, thing = 0) => ({ material, progress: 0, things: thing ? [thing] : [] });
          p.homes(
            [
              { x: 0.5, y: 0.4, w: 2, h: 2, wood: 1, beds: [bed(1), bed(2), bed(3), bed(0, LOG)] },
              { x: 2.9, y: 0.4, w: 2, h: 2, wood: 0, material: 4, beds: [bed(4), bed(4), bed(4), bed(0, STONE)] },
            ],
            true,
          );
        }),
        text: 'Ліжка будівельники роблять самі: по колоді чи каменю на кожне. З чого ліжко, така й обводка. Одне ліжко дає дім одній людині.',
      },
      {
        scene: scene(6, (p) => {
          p.land();
          p.homes([
            { x: 0.6, y: 1, w: 1, h: 1, wood: 1 },
            { x: 2.4, y: 1, w: 1, h: 1, wood: 1, storeys: 2 },
            { x: 4.2, y: 1, w: 1, h: 1, wood: 1, storeys: 3 },
          ]);
          p.arrows(1.65, 1.55, 2.35, 1.55, '#8a5a3c');
          p.arrows(3.45, 1.55, 4.15, 1.55, '#8a5a3c');
        }),
        text: `Дім можна добудувати вгору, до ${MAX_STOREYS} поверхів. Кожен дає ще стільки ж місця.`,
        press: [say('Домівка'), say('Добудувати поверх')],
      },
      {
        scene: scene(4.5, (p) => {
          p.land();
          p.zone(1, box(1, 0.4, 2, 2));
          p.homes([{ x: 1, y: 0.4, w: 2, h: 2, wood: 2 }], true);
          p.people([{ x: 1.5, y: 0.73 }, { x: 2.5, y: 0.73 }, { x: 1.5, y: 1.57, size: 0.62 }]);
        }),
        text: `Двоє дорослих у домівках мають дитину раз на ${hours(BIRTH_EVERY)}, якщо є місце. Вона росте ${hours(GROW_UP)}. Що вище щастя, то частіше: на 100% удвічі.`,
      },
    ],
  },
  {
    id: 'stores',
    title: 'Склади й дороги',
    cover: storing,
    steps: [
      { scene: storing, text: `Транспортувальники зносять на склад усе, що лежить. На клітинку вміщується ${STORE_STACK} речей.`, press: [PLUS, ECONOMY, say('Склад')] },
      {
        scene: scene(6, (p) => {
          p.land();
          p.trees(BROADLEAF, [[0.5, 0.5], [5.5, 3.5], [1.5, 0.6]]);
          p.road([...box(0, 2, 3, 1)], [[3, 2], [4, 2], [4, 1], [4, 0]]);
          p.people([{ x: 2.9, y: 2.5, job: BUILDING, work: true }]);
        }),
        text: `Накресліть дорогу, а будівельники її прокладуть: ${minutes(BUILD_ROAD)} на клітинку. Дорогою люди ходять швидше.`,
        press: [PLUS, LOGISTICS, say('Дорога')],
      },
      {
        scene: scene(6, (p) => {
          p.land();
          p.farm(0.4, 0.9, 2, 2);
          p.store(box(4, 1, 1, 2), [[[WHEAT, 18]], [[WHEAT, 6]]]);
          p.arrows(2.4, 1.9, 4, 1.9);
          p.people([{ x: 3.2, y: 2.4, job: WORKERS, load: WHEAT }]);
        }),
        text: 'Будівлю можна прив\'язати до складу. Тоді робітники самі несуть усе просто туди.',
        press: [say('Будівля'), say('Прив\'язати')],
      },
    ],
  },
  {
    id: 'farm',
    title: 'Ферма',
    cover: farming,
    steps: [
      {
        scene: scene(6, (p) => {
          p.land();
          p.trees(BROADLEAF, [[0.4, 3.5], [5.5, 0.4]]);
          p.farm(0.4, 1.2, 1, 1);
          p.farm(1.9, 0.7, 2, 2);
          p.people([{ x: 4.6, y: 2.4, job: BUILDING, load: LOG }]);
        }),
        text: `Натисніть на вільну землю й розтягніть ферму: від 1×1 до ${WORK_MAX}×${WORK_MAX}.`,
        press: [PLUS, GROWTH, say('Ферма')],
      },
      {
        scene: scene(6, (p) => {
          p.land();
          p.farm(0.5, 0.9, 2, 2);
          p.beds(box(3, 1, 3, 2), 'dug');
          p.people([{ x: 3.7, y: 1.6, job: WORKERS, work: true }]);
        }),
        text: 'У вікні ферми натисніть «Вскопати» й проведіть по землі: це будуть грядки.',
        press: [say('Ферма'), say('Вскопати')],
      },
      {
        scene: scene(6, (p) => {
          p.land();
          p.farm(0.3, 0.9, 2, 2);
          p.beds(box(4, 0, 2, 1), 'growing');
          p.beds(box(4, 2, 2, 2), 'growing', true);
          p.tiedBeds([...box(4, 0, 2, 1), ...box(4, 2, 2, 2)], 0.3, 0.9, 2, 2);
        }),
        text: 'Грядки прив’язані до своєї ферми. Натисніть на них або на ферму: зелена стрілка покаже, куди.',
        press: [say('Ферма')],
      },
      {
        scene: scene(6, (p) => {
          p.land();
          p.beds(box(0, 0.5, 3, 3), 'growing');
          p.beds(box(3, 0.5, 3, 3), 'growing', true);
        }),
        text: `Засійте їх пшеницею або картоплею. Достигає за ${growText()}.`,
        press: [say('Ферма'), say('Засіяти')],
      },
      {
        scene: scene(6, (p) => {
          p.land();
          p.beds(box(0.3, 0.3, 1, 1), 'ripe');
          p.arrows(1.4, 0.8, 2.2, 0.8, '#8a5a3c');
          p.plate(2.9, 0.8, WHEAT);
          p.plate(4.1, 0.8, SEED);
          p.beds(box(0.3, 2.3, 1, 1), 'ripe', true);
          p.arrows(1.4, 2.8, 2.2, 2.8, '#8a5a3c');
          p.plate(2.9, 2.8, POTATO);
          p.plate(4.1, 2.8, POTATO);
        }),
        text: 'Пшениця дає снопи й повертає насіння. З однієї картоплини виростає дві.',
      },
      {
        scene: scene(6, (p) => {
          p.land();
          p.patch('sea', 0, 0, 1, 4);
          p.patch('desert', 4, 0, 2, 4);
          p.beds(box(1, 1, 5, 2), 'dug');
          p.yields([[1, 1, 13, 1.45], [1, 2, 12, 1.35], [2, 1, 12, 1.4], [2, 2, 13, 1.45], [3, 1, 9, 1], [3, 2, 8, 0.9], [4, 1, 3, 0.35], [4, 2, 2, 0.25], [5, 1, 3, 0.3], [5, 2, 2, 0.25]]);
        }),
        text: 'Число на грядці: скільки снопів вона дасть. Найкраще родить трава біля води.',
      },
    ],
  },
  {
    id: 'bread',
    title: 'Млин і пекарня',
    cover: breadChain,
    steps: [
      { scene: breadChain, text: 'Млин меле снопи на борошно, пекарня пече з нього хліб.', press: [PLUS, INDUSTRY] },
      {
        scene: scene(4.5, (p) => {
          p.land();
          p.workshop('mill', 1.2, 0.4, 2, 2, {}, [{ k: 0, side: 2, state: 'built' }]);
          p.people([{ x: 1.7, y: 1.68, job: WORKERS }, { x: 3.6, y: 2.3, job: WORKERS, load: WHEAT }], false);
        }),
        text: `У млині збудуйте жорна: клітинка й ${OVEN_STONES} камені. Без них він не меле.`,
        press: [say('Млин'), say('Будувати'), say('Жорна')],
      },
      {
        scene: scene(4.5, (p) => {
          p.land();
          p.workshop('bakery', 1.2, 0.4, 2, 2, {}, [{ k: 0, side: 2, state: 'built' }, { k: 1, side: 2, state: 'built' }]);
          p.people([{ x: 1.7, y: 1.68, job: WORKERS }, { x: 2.7, y: 1.68, job: WORKERS }], false);
        }),
        text: 'У пекарні збудуйте піч. Більше печей, більше хліба.',
        press: [say('Пекарня'), say('Будувати'), say('Піч')],
      },
      {
        scene: scene(4.5, (p) => {
          p.land();
          p.workshop('bakery', 1.2, 0.4, 2, 2, {}, [{ k: 0, side: 2, state: 'built' }]);
          p.people([{ x: 1.7, y: 1.68, job: WORKERS }, { x: 3.5, y: 1.1, job: WORKERS, load: COAL }, { x: 3.7, y: 2.3, job: WORKERS, load: LOG }], false);
        }),
        text: `Піч горить на колодах або вугіллі, паливо приносять самі пекарі. Колоди вистачає на ${LOG_BURNS / 60} хвилин, вугілля на ${COAL_BURNS / 60}.`,
      },
      {
        scene: scene(6, (p) => {
          p.land();
          p.workshop('bakery', 2, 1.5, 2, 2);
          p.sign(3, 1.2, 'Бракує борошна', { thing: FLOUR });
        }),
        text: 'Щось не так? Напис над будівлею скаже що. Натисніть на нього, і побачите, як виправити.',
      },
    ],
  },
  {
    id: 'food',
    title: 'Їжа й голод',
    cover: pier,
    steps: [
      {
        scene: scene(6, (p) => {
          p.land();
          [BREAD, BAKED_FISH, BAKED_POTATO, BAKED_MEAT].forEach((kind, k) => p.plate(0.9 + k * 1.4, 1.2, kind, 1.1));
          p.people([{ x: 1.6, y: 3 }, { x: 3, y: 3.1 }, { x: 4.4, y: 3 }]);
        }),
        text: `Людина їсть раз на ${hours(FULL)}: сама йде до найближчої їжі. Годиться хліб, печена риба, картопля чи м'ясо.`,
      },
      {
        scene: scene(6, (p) => {
          p.land();
          p.chain(1.9, 0.75, [[FISH, BAKED_FISH], [POTATO, BAKED_POTATO], [MEAT, BAKED_MEAT]], 2.2);
        }),
        text: 'Сирого люди не їдять: спершу його печуть у пекарні.',
      },
      {
        scene: scene(3, (p) => {
          p.land();
          p.people([{ x: 0.6, y: 1.05 }, { x: 1.5, y: 1.05, hunger: 0.4, health: 60 }, { x: 2.4, y: 1.05, hunger: 0.9, health: 12 }]);
        }),
        text: `Обводка людини стає пунктирною, коли вона голодна. За ${hours(STARVE)} без їжі вона помирає.`,
      },
      { scene: pier, text: `Рибу ловлять з пірса, ${minutes(CATCH_FISH)} на рибину. Він стоїть на воді біля берега.`, press: [PLUS, GROWTH, say('Рибацький пірс')] },
    ],
  },
  {
    id: 'animals',
    title: 'Тварини',
    cover: herd,
    steps: [
      {
        scene: scene(4.5, (p) => {
          p.land();
          p.animals([[COW, 1.4, 1.5, 0.2], [COW, 2.9, 0.8, -0.3], [COW, 3.4, 2.1, 2.9]]);
          p.picked(1.4, 1.5);
        }),
        text: 'Натисніть на дику тварину: її можна забити на м\'ясо або заманити на пасовище.',
        press: [say('Тварина'), say('Заманити')],
      },
      { scene: pen, text: `Пасовище будують при фермі. На клітинці живе до ${PER_CELL} тварин. Одне пасовище для одного виду, а пасовищ може бути кілька.`, press: [say('Ферма'), say('Будувати'), say('Пасовище')] },
      {
        scene: scene(4.5, (p) => {
          p.land();
          p.pasture(0.75, 0.5, 3, 2);
          p.feeder(1.75, 0.6, [[STRAW, 21]]);
          p.animals([[SHEEP, 1.3, 1.7, -0.9], [SHEEP, 3.2, 1.7, -2.2], [SHEEP, 2.3, 2.05, -1.5, 0.6]]);
        }),
        text: 'Їдять тварини з годівниці: солому або снопи. Ситі пари дають приплід.',
        press: [say('Ферма'), say('Будувати'), say('Годівниця')],
      },
      {
        scene: scene(4.5, (p) => {
          p.land();
          p.animals([[COW, 1, 1.6, 0], [COW, 2.25, 1.6, 0], [COW, 3.5, 1.6, 0]]);
          p.hurtAnimal(1, 1.6, 90);
          p.hurtAnimal(2.25, 1.6, 55);
          p.hurtAnimal(3.5, 1.6, 20);
        }),
        text: `У кожної тварини до ${HEALTH} здоров'я. Щоб її забити, людина б'є: кожен удар знімає ${HANDS.harm}. Без корму тварина слабшає, а сита одужує.`,
      },
      {
        scene: scene(6, (p) => {
          p.land();
          p.road([[0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2]]);
          p.animals([[HORSE, 1.5, 2.5, 0], [CAMEL, 4.3, 2.5, 0]]);
          p.people([{ x: 1.5, y: 2.5, job: TRANSPORT, load: LOG }, { x: 4.3, y: 2.5, job: BUILDING }]);
        }),
        text: 'Коні, верблюди, олені й лами возять людей. Верхи перевозять речі або швидше дістаються туди, куди далеко йти.',
      },
      {
        scene: scene(6, (p) => {
          p.land();
          p.plate(1.2, 2, WHEAT);
          p.arrows(1.9, 1.8, 3.9, 1.2, '#8a5a3c');
          p.arrows(1.9, 2.2, 3.9, 2.8, '#8a5a3c');
          p.plate(4.6, 1.2, GRAIN);
          p.plate(4.6, 2.8, STRAW);
        }),
        text: 'Молотарка робить зі снопа зерно для млина й солому для тварин.',
        press: [say('Ферма'), say('Будувати'), say('Молотарка')],
      },
      {
        scene: scene(4.5, (p) => {
          p.land();
          p.road(box(0, 1, 5, 1));
          p.animals([[HORSE, 1.9, 1.5, 0]]);
          p.pack(1.9, 1.5, LOG, 4);
          p.people([{ x: 2.75, y: 1.5, job: TRANSPORT }]);
        }),
        text: 'Коні, верблюди, олені й лами возять речі: по кілька за раз.',
      },
    ],
    list: [
      { scene: beast(COW), name: 'Трава', text: 'Корова дає м\'ясо, кінь возить.' },
      { scene: beast(GOAT, 'desert'), name: 'Пустеля', text: 'Коза дає м\'ясо, верблюд возить.' },
      { scene: beast(MUSKOX, 'tundra'), name: 'Тундра', text: 'Вівцебик дає м\'ясо, олень возить.' },
      { scene: beast(SHEEP), name: 'Гори', text: 'Вівця дає м\'ясо, лама, як чи віслюк возить.' },
    ],
  },
  {
    id: 'wood',
    title: 'Лісопилка',
    cover: sawing,
    steps: [
      { scene: sawing, text: 'Ставте лісопилку біля лісу.', press: [PLUS, INDUSTRY, say('Лісопилка')] },
      {
        scene: scene(6, (p) => {
          p.land();
          p.wood(BROADLEAF, 3, 0, 3, 3);
          p.sawmill(0.6, 0.7, 2, 2, 1);
          p.zoneOf(box(3, 0, 3, 3), 0.6, 0.7, 2, 2, '#3f8f3a');
        }),
        text: 'Позначте робочу зону: лише там рубатимуть і садитимуть дерева.',
        press: [say('Лісопилка'), say('Робоча зона')],
      },
      {
        scene: scene(6, (p) => {
          p.land();
          p.things([[OAK_SAPLING, 0.9, 2]], 1.8);
          p.trees(BROADLEAF, [[2.3, 2]], 0.8);
          p.trees(BROADLEAF, [[3.7, 2]], 1.5);
          p.trees(BROADLEAF, [[5.2, 2]], 2.1);
          p.arrows(1.25, 2, 1.9, 2, '#8a5a3c');
          p.arrows(2.65, 2, 3.2, 2, '#8a5a3c');
          p.arrows(4.2, 2, 4.6, 2, '#8a5a3c');
        }),
        text: `Саджанці зі складу носять у робочу зону й садять першими. Дерево росте ${hours(GROW_TREE)}, зрубане дає два саджанці: на його місце й поруч.`,
      },
      {
        scene: scene(6, (p) => {
          p.land();
          p.patch('desert', 4, 0, 2, 4);
          p.trees(BROADLEAF, [[1, 1.2]], 2.1);
          p.trees(FIR, [[3, 1.2]], 2.1);
          p.trees(PALM, [[5, 1.2]], 2.1);
          [LOG, FIR_LOG, PALM_LOG].forEach((kind, k) => p.plate(1 + 2 * k, 2.8, kind));
        }),
        text: 'Дуб, ялина й пальма дають різні колоди.',
      },
    ],
  },
  {
    id: 'mine',
    title: 'Шахта',
    cover: mining,
    steps: [
      {
        scene: scene(9, (p) => {
          p.land();
          p.under(box(0, 0, 9, 6).map(([x, y]) => [x, y, x + y < 4 ? COAL : x > 5 && y > 2 ? 0 : x > 6 ? IRON_ORE : STONE] as const));
          p.people([{ x: 4.5, y: 3, work: true }]);
        }),
        text: `Спершу дізнайтеся, що під землею. Розвідка триває ${minutes(SURVEY_SECONDS)} і відкриває ${2 * SURVEY_RADIUS + 1}×${2 * SURVEY_RADIUS + 1} клітинок.`,
        press: [SURVEY],
      },
      { scene: mining, text: `Шахтар виносить одну брилу за ${minutes(DIG_MINE)}: камінь, вугілля або руду, залежно від місця.`, press: [PLUS, INDUSTRY, say('Шахта')] },
      {
        scene: scene(6, (p) => {
          p.land();
          p.under([...box(0, 0, 6, 1), ...box(0, 3, 6, 1), ...box(0, 1, 1, 2), ...box(1, 1, 1, 2), ...box(4, 1, 2, 2)].map(([x, y]) => [x, y, x < 2 ? STONE : 0] as const));
          p.workshop('mine', 2, 1, 2, 2, { flooded: true });
          p.sign(3, 0.75, 'Затоплено');
        }),
        text: 'Синій знак це вода. Вона може затопити шахту, і всі внизу потонуть.',
      },
    ],
  },
  {
    id: 'smithy',
    title: 'Кузня і зброя',
    cover: forging,
    steps: [
      { scene: forging, text: 'Без плавильні ковалі роблять списи з колоди й каменю та луки з колоди.', press: [PLUS, INDUSTRY, say('Кузня')] },
      {
        scene: scene(4.5, (p) => {
          p.land();
          p.workshop('smithy', 1.2, 0.4, 2, 2, {}, [{ k: 0, side: 2, state: 'built' }]);
          p.people([{ x: 1.7, y: 1.8, job: WORKERS }], false);
        }),
        text: `Поставте в кузні плавильню: клітинка й ${OVEN_STONES} камені. Міхи роздувають у ній вогонь.`,
        press: [say('Кузня'), say('Будувати'), say('Плавильня')],
      },
      {
        scene: scene(6, (p) => {
          p.land();
          p.chain(1, 1.2, [[IRON_ORE, IRON, SWORD]]);
          p.plate(1, 2.8, COAL);
          p.plate(3, 2.8, LOG);
        }),
        text: 'Руда й вугілля дають залізо, а залізо й колода меч. Ковалі самі все приносять.',
      },
      {
        scene: scene(6, (p) => {
          p.land();
          [SWORD, SPEAR, BOW].forEach((kind, k) => p.plate(1 + 2 * k, 1.9, kind, 1.2));
        }),
        text: `Меч забирає ${WEAPON_HARM[SWORD].harm} здоров'я, спис ${WEAPON_HARM[SPEAR].harm} через клітинку, лук ${WEAPON_HARM[BOW].harm} здалеку, а зблизька лише ${HANDS.harm}. Солдати беруть зброю зі складів.`,
      },
    ],
  },
  {
    id: 'border',
    title: 'Управа: ширший кордон',
    cover: growing(true),
    steps: [
      { scene: growing(false), text: `Поставте управу біля кордону. Світла земля це те, що вона додасть: усе в радіусі ${SEAT_REACH} клітинок.`, press: [PLUS, POLITICS, say('Управа')] },
      { scene: growing(true), text: 'Дайте їй керівника. Щойно він зайде всередину, земля ваша. Чужої землі управа не бере.', press: [say('Управа'), say('Керівник управи')] },
      {
        scene: scene(6, (p) => {
          p.land();
          p.officeLand(box(3, 0, 3, 4).filter(([x, y]) => x < 5 || y % 3), false);
          p.workshop('district', 1, 1, 2, 2);
          p.homes([{ x: 4, y: 1, w: 1, h: 2, wood: 1 }]);
        }),
        text: `Без керівника кордон тримається ще ${Math.round(OFFICE_GRACE / 60)} хв, а тоді земля знову нічия. Будівлі там засинають і прокидаються, коли він повернеться.`,
      },
    ],
  },
  {
    id: 'day',
    title: 'Сон, щастя, здоров\'я',
    cover: night,
    steps: [
      { scene: night, text: `Доба в грі триває ${hours(DAY)}. З ${BED_HOUR}:00 до ${RISE_HOUR}:00 люди сплять.` },
      {
        scene: scene(6, (p) => {
          p.land();
          p.zone(1, box(0.5, 1, 2, 2));
          p.homes([{ x: 0.5, y: 1, w: 2, h: 2, wood: 1 }]);
          [BREAD, BAKED_FISH, BAKED_POTATO, BAKED_MEAT].forEach((kind, k) => p.plate(3.7 + (k % 2) * 1.3, 1 + Math.floor(k / 2) * 1.2, kind));
          p.people([{ x: 3.6, y: 3.4 }, { x: 4.4, y: 3.45 }]);
        }),
        text: `Щастя, до 100: дім ${HOME_JOY}, ситість ${FULL_JOY}, здоров'я ${HEALTH_JOY}, різна їжа до ${FOOD_JOY * FOOD_KINDS}. Голод і смерті його забирають.`,
        press: [{ button: 'happy' }],
      },
      {
        scene: breadChain,
        text: `Кожен народжується зі схильністю до своєї справи. Робота за нею дає до ${CALLING_JOY} щастя. Хто куди піде, люди вирішують самі.`,
        press: [{ button: 'happy' }],
      },
      {
        scene: scene(3, (p) => {
          p.land();
          p.people([{ x: 0.7, y: 1.05, health: 25 }, { x: 1.5, y: 1.05, health: 55 }, { x: 2.3, y: 1.05, health: 90 }]);
        }),
        text: `Смужка над людиною це її здоров'я. Ситі одужують: ${HEAL} за годину, а в домівці ${HEAL_HOME}.`,
      },
    ],
  },
  {
    id: 'away',
    title: 'Коли вас немає',
    cover: leading,
    steps: [
      { scene: town, text: `Люди живуть і працюють і без вас, до ${MAX_AWAY / 86400} днів. Коли повернетеся, побачите, що сталося.` },
      { scene: leading, text: 'Керівник у ратуші керує всім містом: сам будує й розставляє людей. Що він зробив, видно в журналі, на вкладці «Керівники».', press: [say('Ратуша'), say('Керівник')] },
      { scene: breadChain, text: 'Ряд значків показує, чого скільки є. Червоне тримає решту: натисніть, і побачите чому.', press: [{ button: 'chains-open' }] },
      {
        scene: scene(6, (p) => {
          p.land();
          p.workshop('bakery', 2, 0.6, 2, 2);
          p.people([{ x: 3, y: 3.15, job: BOSS }, { x: 2.2, y: 3.4, job: WORKERS }, { x: 3.8, y: 3.4, job: WORKERS }]);
        }),
        text: 'Начальник керує однією будівлею: кличе людей, стежить, щоб не виробляли зайвого, і сам замовляє грядки, печі, жорна й годівниці.',
        press: [say('Будівля'), say('Начальник')],
      },
      {
        scene: scene(6, (p) => {
          p.land();
          p.chain(1, 1.4, [[WHEAT, FLOUR, BREAD]]);
          p.people([{ x: 2, y: 3.1, job: BOSS }, { x: 3, y: 3.2, job: BOSS }, { x: 4, y: 3.1, job: BOSS }]);
        }),
        text: 'Начальники замовляють усе потрібне на день: пекарня в млина, млин у ферми. Замовлення видно у вікні будівлі.',
        press: [say('Будівля')],
      },
      {
        scene: scene(6, (p) => {
          p.land();
          p.chain(1, 1.4, [[GRAIN, FLOUR, BREAD]]);
          p.people([{ x: 2, y: 3.1, job: WORKERS }, { x: 3, y: 3.2, job: WORKERS }, { x: 4, y: 3.1, job: WORKERS }]);
        }),
        text: 'Ліміти ставить або начальник, або ви. Кольорова кнопка показує, хто зараз.',
        press: [say('Будівля'), say('Хто ставить ліміти')],
      },
    ],
  },
  {
    id: 'trade',
    title: 'Торгівля й подарунки',
    cover: trading,
    steps: [
      {
        scene: scene(6, (p) => {
          p.land();
          p.trees(BROADLEAF, [[0.5, 0.5], [5.5, 3.4]]);
          p.store(box(2, 2, 3, 1), [[[WHEAT, 18]]]);
          p.board(3.5, 2, []);
        }),
        text: 'Під час позначення складу оберіть «Склад торгівлі».',
        press: [PLUS, ECONOMY, say('Склад'), say('Склад торгівлі')],
      },
      { scene: trading, text: `Вкажіть, що на що міняєте, до ${MAX_OFFERS} обмінів. На дошці: що принести, що за це дають і скільки разів.`, press: [say('Додати обмін')] },
      {
        scene: scene(6, (p) => {
          p.land();
          p.road(box(0, 2, 6, 1));
          p.hall(-1.6, 0.2, false, RED, PINK);
          p.store(box(4, 0.6, 2, 1), [[[WHEAT, 12]], [[STONE, 6]]]);
          p.people([
            { x: 2.2, y: 2.35, job: TRANSPORT, load: STONE, flag: [RED, PINK] },
            { x: 3.6, y: 2.65, job: TRANSPORT, load: WHEAT, flag: [RED, PINK] },
          ]);
        }),
        text: '«Купити» показує весь ринок. Оберіть ресурс і пропозицію, скільки разів її взяти, скільки людей піде і з якою твариною.',
        press: [{ button: 'buy-open' }],
      },
      {
        scene: scene(6, (p) => {
          p.land();
          p.road(box(0, 2, 6, 1));
          p.hall(4.4, 0.2, false, RED, PINK);
          p.people([
            { x: 1.2, y: 2.35, job: TRANSPORT, load: BREAD },
            { x: 2.4, y: 2.65, job: TRANSPORT, load: BREAD },
            { x: 3.6, y: 2.35, job: TRANSPORT, load: LOG },
          ]);
        }),
        text: 'Ресурси можна просто подарувати: натисніть на чужу ратушу чи склад. Віднесуть ваші транспортувальники.',
        press: [say('Чужа ратуша'), say('Подарувати')],
      },
    ],
  },
  {
    id: 'relations',
    title: 'Війна й союзи',
    cover: neighbours,
    steps: [
      { scene: neighbours, text: 'Натисніть на чужу країну, щоб оголосити війну, подарувати ресурси чи запропонувати союз.', press: [say('Чужа країна'), say('Відносини')] },
      {
        scene: scene(6, (p) => {
          p.land();
          p.hall(0.3, 0.2);
          p.people([
            { x: 3.7, y: 1.4, job: ARMY },
            { x: 3.7, y: 2.2, job: ARMY },
            { x: 5.2, y: 1.4, job: ARMY, flag: [RED, PINK] },
            { x: 5.2, y: 2.2, job: ARMY, flag: [RED, PINK] },
          ]);
        }),
        text: `Війна починається через ${WAR_DELAY / 3600_000} годину після оголошення. Закінчити її можна миром, на який згодні обидва.`,
      },
      {
        scene: scene(6, (p) => {
          p.land();
          p.store(box(1, 1, 2, 1), [[[BREAD, 9]], [[WHEAT, 12]]]);
          p.people([{ x: 3.6, y: 1.8 }, { x: 4.4, y: 1.8, flag: [RED, PINK] }]);
        }),
        text: 'Союз діє, коли погодились обидва. Союзники не крадуть одне в одного. Пропозиції чекають у журналі.',
        press: [{ button: 'log-open' }],
      },
    ],
  },
  {
    id: 'army',
    title: 'Військо й злодії',
    cover: guarding,
    steps: [
      {
        scene: scene(6, (p) => {
          p.land();
          p.store(box(1, 1, 2, 2), [[[BREAD, 9]], [[WHEAT, 12]], [[WHEAT, 6]]]);
          p.people([
            { x: 3.6, y: 1.8, load: BREAD, flag: [RED, PINK] },
            { x: 4.5, y: 2.3, load: WHEAT, flag: [RED, PINK] },
          ]);
        }),
        text: `Чужі речі можна вкрасти, якщо вони не далі ${WALK_BEYOND} клітинок від вашого кордону. Так само можуть красти й у вас.`,
        press: [say('Чужа річ'), say('Вкрасти')],
      },
      { scene: guarding, text: 'Збудуйте казарму й потягніть у ній лінію «Військо»: від нуля до всіх безробітних. Один солдат відганяє одного злодія.', press: [PLUS, WAR, say('Казарма')] },
      {
        scene: scene(4.5, (p) => {
          p.land();
          p.workshop('barracks', 0.4, 0.4, 2, 2);
          p.people([{ x: 3.1, y: 1.4, job: ARMY }, { x: 1.4, y: 2.65, job: ARMY, zs: 2 }]);
          p.night([[2.6, 1.4, 2]]);
        }),
        text: 'Тримайте хоча б двох: вони сплять по черзі. Єдиний солдат уночі спить, і варти немає.',
      },
      {
        scene: scene(4.5, (p) => {
          p.land();
          p.workshop('barracks', 1.2, 0.4, 2, 2, {}, [{ k: 0, side: 2, state: 'built', material: 1 }, { k: 1, side: 2, state: 'built', material: 4 }]);
          p.people([{ x: 1.7, y: 0.75, job: ARMY, zs: 2 }, { x: 3.8, y: 2, job: ARMY }], false);
        }),
        text: `Поставте в казармі койки: клітинка й ${OVEN_STONES} колоди чи камені на солдата. Там він живе, а домівка лишається іншим.`,
        press: [say('Казарма'), say('Будувати'), say('Койка')],
      },
      {
        scene: scene(6, (p) => {
          p.land();
          p.workshop('barracks', 0.5, 0.6, 2, 2);
          p.people([{ x: 3.4, y: 1.8, job: COMMANDER }, { x: 4.3, y: 1.5, job: ARMY }, { x: 4.3, y: 2.3, job: ARMY }]);
        }),
        text: 'Командир сам набирає двох солдатів, більше проти злодіїв, а у війну кожного десятого дорослого. Усі крадіжки записано в журналі.',
        press: [{ button: 'log-open' }],
      },
    ],
  },
  {
    id: 'battles',
    title: 'Генерал і бої',
    cover: assault,
    steps: [
      {
        scene: scene(6, (p) => {
          p.land();
          p.hall(0.4, 0.4);
          p.people([{ x: 4, y: 1.4, job: GENERAL }, { x: 4.9, y: 1, job: ARMY, load: SWORD }, { x: 4.9, y: 1.8, job: ARMY, load: BOW }]);
        }),
        text: 'Найміть у ратуші генерала. «Захист» тримає військо вдома, «Агресія» сама посилає його на слабших. Веде військо командир.',
        press: [say('Ратуша'), say('Генерал')],
      },
      {
        scene: assault,
        text: 'Під час війни натисніть місто ворога й схрещені мечі. Видно, скільки там захисників і яка в них зброя. Можна й без генерала.',
        press: [say('Місто ворога'), say('Напасти')],
      },
      {
        scene: scene(6, (p) => {
          p.land();
          [SWORD, SPEAR, BOW].forEach((kind, k) => p.people([{ x: 3.4 - 1.1 * k, y: 1.2, job: ARMY, load: kind }, { x: 3.4 - 1.1 * k, y: 2.4, job: ARMY, load: kind }]));
          p.people([{ x: 5, y: 1.8, job: ARMY, flag: [RED, PINK] }]);
        }),
        text: 'Мечники б\'ються попереду, списники з-за їхніх спин, лучники позаду. Поранені до 20 здоров\'я тікають додому, вбиті гинуть.',
      },
      {
        scene: scene(6, (p) => {
          p.land();
          p.hall(1.5, 0.5);
          p.people([{ x: 2.2, y: 3.5, job: ARMY }, { x: 3.1, y: 3.6, job: ARMY }, { x: 4, y: 3.5, job: ARMY, load: SPEAR }]);
        }),
        text: 'Нападники перемагають, коли прорвуться в ратушу. Захисники тримають її до останнього. Чим скінчився бій, пише журнал.',
        press: [{ button: 'log-open' }],
      },
      {
        scene: scene(6, (p) => {
          p.land();
          p.hall(1.5, 0.3);
          p.things([[SWORD, 2.2, 3.4], [SPEAR, 3.6, 3.6]], 1.4);
          p.people([{ x: 4.6, y: 3.2, job: TRANSPORT }]);
        }),
        text: 'Зброя вбитих нападників лежить біля ратуші, поки її не віднесуть на склад. Генерал на «Агресії» нападає, і коли вас немає.',
      },
      {
        scene: scene(6, (p) => {
          p.land();
          p.hall(2.6, 0.5);
          p.people([{ x: 0.7, y: 2.6, job: ARMY, load: SWORD }, { x: 1.6, y: 3.2, job: ARMY, load: SPEAR }]);
        }),
        text: 'Напад на союзника видно в журналі. Ви вирішуєте, чи послати солдатів на захист. Вони стоять там, доки не відкличете.',
        press: [{ button: 'log-open' }, say('Послати на захист')],
      },
    ],
  },
  {
    id: 'captures',
    title: 'Захоплені міста',
    cover: rioting,
    steps: [
      {
        scene: assault,
        text: 'Військо, що взяло ратушу, лишається в місті. Сателіт: власник грає далі, а загарбник теж керує всім і вирішує про війну.',
        press: [say('Ратуша'), say('Анексувати')],
      },
      {
        scene: scene(6, (p) => {
          p.land();
          p.hall(1.5, 0.6);
          p.people([{ x: 0.9, y: 4, flag: [RED, PINK] }, { x: 5, y: 3.8, flag: [RED, PINK] }]);
        }),
        text: `Анексоване місто повністю ваше, а його гравець засновує нову країну. Чужа влада забирає до ${ANNEXED_GRIEF} щастя, за три дні звикнуть.`,
      },
      {
        scene: rioting,
        text: 'За добу народ сателіта може повстати. Утримає ратушу 10 хвилин, і місто вільне. Програє, то чекатиме три дні.',
        press: [say('Ратуша'), say('Повстання')],
      },
      { scene: town, text: 'Маєте кілька міст? Натисніть на число людей угорі й оберіть місто: відкриється його ратуша.', press: [{ button: 'pop' }] },
      {
        scene: scene(6, (p) => {
          p.land();
          p.hall(0.4, 0.5);
          p.people([{ x: 4, y: 1.2, job: ARMY, load: SWORD }, { x: 4, y: 2.4, job: ARMY, load: SPEAR }, { x: 5, y: 1.8, job: ARMY, load: BOW }]);
        }),
        text: 'Між своїми містами військо можна переганяти. Воно стоїть біля ратуші, захищає місто й придушує повстання.',
        press: [say('Ратуша'), say('Перекинути військо')],
      },
    ],
  },
  {
    id: 'things',
    title: 'Усі ресурси',
    cover: everything,
    steps: [],
    list: [
      thing(LOG, 'З листяних дерев. Для будівництва й печей.'),
      thing(FIR_LOG, 'З ялин. Для будівництва й печей.'),
      thing(PALM_LOG, 'З пальм. Для будівництва й печей.'),
      thing(STONE, 'З валунів і шахти. Для будівництва, печей і жорен.'),
      thing(SANDSTONE, 'З валунів і шахт у пустелі. Годиться замість каменю.'),
      thing(COAL, 'З шахти. Паливо для печей і для плавильні.'),
      thing(IRON_ORE, 'З шахти. З неї в кузні плавлять залізо.'),
      thing(IRON, 'З кузні. З нього кують мечі.'),
      thing(SWORD, 'З кузні, із заліза й колоди.'),
      thing(SPEAR, 'З кузні, з колоди й каменю.'),
      thing(BOW, 'З кузні, з колоди. Б\'є здалеку.'),
      thing(SEED, 'З дикої пшениці та з урожаю. Його сіють.'),
      thing(WHEAT, 'З грядок. Для млина, молотарки й годівниці.'),
      thing(GRAIN, 'З молотарки. Мелеться вдвічі швидше за сніп.'),
      thing(STRAW, 'З молотарки. Її їдять тварини.'),
      thing(FLOUR, 'З млина. Для хліба.'),
      thing(BREAD, 'З пекарні. Їжа.'),
      thing(FISH, 'З пірса. Її треба спекти.'),
      thing(BAKED_FISH, 'З пекарні. Їжа.'),
      thing(POTATO, 'З грядок, а в Америці й дика. Її печуть або садять.'),
      thing(BAKED_POTATO, 'З пекарні. Їжа.'),
      thing(MEAT, 'Від тварин. Його треба спекти.'),
      thing(BAKED_MEAT, 'З пекарні. Їжа.'),
      thing(OAK_SAPLING, 'З листяних дерев. Їх садить лісопилка.'),
      thing(FIR_SAPLING, 'З ялин. Їх садить лісопилка.'),
      thing(PALM_SAPLING, 'З пальм. Їх садить лісопилка.'),
    ],
  },
];

/** An animal by itself, for the list of lands. */
function beast(species: number, land: 'grass' | 'desert' | 'tundra' = 'grass'): Scene {
  return scene(1.5, (p) => {
    p.land(land);
    p.animals([[species, 0.72, 0.5, 0]]);
  });
}
