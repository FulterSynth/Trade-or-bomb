// Writes database.rules.json, the Firebase Realtime Database security rules,
// from the game settings in src/config.ts. Run with `npm run rules`, then paste
// the file into Firebase console → Realtime Database → Rules → Publish.
//
// The rules are the only thing standing between players and the data, so they
// enforce the game's founding rules on their own:
// - a player founds exactly one country, together with its first town hall;
// - a hall's claim chunk key matches its position, and no other hall stands in
//   the same chunk or close enough in the 8 chunks around it for territories
//   to touch;
// - a player marks zones and plans roads only around their own town halls,
//   paying ROAD_COST gold for each new cell of road in the same write;
// - builders finish planned road, homes, farms and sawmills one at a time, and
//   a farm's workers sow its fields one cell at a time;
// - trees are felled one at a time, only where a sawmill stands, and never
//   come back; a working building's slots take 0 to SLOTS workers;
// - gold only ever goes down (by building), and jobs are whole numbers;
// - only the admin player may wipe the map.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ADMIN_NICK, CHUNK_COLS, CHUNK_ROWS, CLAIM_CHUNK, MIN_HALL_DIST2, START_GOLD } from '../src/config';
import { nickToEmail } from '../src/nick';
import { MAX_PEOPLE } from '../src/people';
import { ROAD_COST, SLOTS, ZONE_CELLS } from '../src/zones';

const C = CLAIM_CHUNK;
const admin = `auth != null && auth.token.email === '${nickToEmail(ADMIN_NICK)}'`;
const v = (field: string) => `newData.child('${field}').val()`;
const col = v('col');
const row = v('row');
const cx = v('cx');
const cy = v('cy');

/** The neighbouring chunk (dx, dy) is empty, or its hall is far enough away. */
function neighbourClear(dx: number, dy: number): string {
  const key = `(${cx} + ${dx}) + '_' + (${cy} + ${dy})`;
  const other = (field: string) => `root.child('halls/' + ${key} + '/${field}').val()`;
  const ddx = `(${other('col')} - ${col})`;
  const ddy = `(${other('row')} - ${row})`;
  return `(!root.child('halls/' + ${key}).exists() || ${ddx} * ${ddx} + ${ddy} * ${ddy} >= ${MIN_HALL_DIST2})`;
}

const neighbours: string[] = [];
for (let dy = -1; dy <= 1; dy++) {
  for (let dx = -1; dx <= 1; dx++) if (dx || dy) neighbours.push(neighbourClear(dx, dy));
}

const hallValidate = [
  `newData.hasChildren(['uid', 'col', 'row', 'cx', 'cy', 'at'])`,
  `${v('uid')} === auth.uid`,
  // Whole numbers only, so the chunk arithmetic below means what it says.
  `${col} % 1 === 0 && ${row} % 1 === 0 && ${cx} % 1 === 0 && ${cy} % 1 === 0`,
  `${cx} >= 1 && ${cx} <= ${CHUNK_COLS - 2} && ${cy} >= 1 && ${cy} <= ${CHUNK_ROWS - 2}`,
  `${col} >= ${cx} * ${C} && ${col} < ${cx} * ${C} + ${C} && ${row} >= ${cy} * ${C} && ${row} < ${cy} * ${C} + ${C}`,
  `$chunk === ${cx} + '_' + ${cy}`,
  // The first hall founds the country: both are written in one update.
  `newData.parent().parent().child('countries/' + auth.uid + '/capital').val() === $chunk`,
  ...neighbours,
].join(' && ');

const countryValidate = [
  `newData.hasChildren(['name', 'color', 'nick', 'gold', 'capital', 'created'])`,
  `newData.parent().parent().child('halls/' + ${v('capital')} + '/uid').val() === $uid`,
].join(' && ');

/** How often a character comes up in a zones string: its length less the length without it (replace() replaces them all). */
const count = (s: string, c: string) => `(${s}.length - ${s}.replace('${c}', '').length)`;
/** How often any of some characters comes up in a zones string. */
const countAll = (s: string, chars: string[]) => `(${chars.map((c) => count(s, c)).join(' + ')})`;
/** Road cells, built ('3') and planned ('4'). */
const roads = (s: string) => `(${count(s, '3')} + ${count(s, '4')})`;
const newRoads = roads('newData.val()');
const oldRoads = roads('data.val()');
/**
 * What builders build and farm workers sow comes one at a time: none in a new
 * zones string, and per write at most one more cell of built road ('3'), one
 * more home ('5'–'8', by the cell in its north-west corner) with up to three
 * more cells of homes ('9', the rest of a 2 × 2 home), one more built farm
 * or sawmill ('c'–'f' a farm, with its worker or without, 'k' a sawmill) and
 * one more sown field ('h').
 */
const grows = (chars: string[], most: number) => {
  const now = countAll('newData.val()', chars);
  const before = countAll('data.val()', chars);
  return `((!data.exists() && ${now} === 0) || (data.exists() && ${now} <= ${before} + ${most}))`;
};
const builtOneByOne = [grows(['3'], 1), grows(['5', '6', '7', '8'], 1), grows(['9'], 3), grows(['c', 'd', 'e', 'f', 'k'], 1), grows(['h'], 1)].join(' && ');

/** Trees felled in a forest string: each cell's digit is how many. */
const felled = (s: string) => `(${count(s, '1')} + 2 * ${count(s, '2')} + 3 * ${count(s, '3')} + 4 * ${count(s, '4')})`;
const newFelled = felled('newData.val()');
const oldFelled = felled('data.val()');
/** One tree a write, and none come back. */
const fellOneByOne = `((!data.exists() && ${newFelled} <= 1) || (data.exists() && ${newFelled} >= ${oldFelled} && ${newFelled} <= ${oldFelled} + 1))`;
/** The owner of a hall writes for it. */
const ownHall = "auth != null && auth.uid === $uid && root.child('halls/' + $hall + '/uid').val() === $uid";
/** The hall's zones hold a built sawmill ('k'). */
const hasSawmill = "root.child('zones/' + $uid + '/' + $hall).exists() && root.child('zones/' + $uid + '/' + $hall).val().contains('k')";
const newGold = "newData.parent().parent().parent().child('countries/' + $uid + '/gold').val()";
const oldGold = "root.child('countries/' + $uid + '/gold').val()";
/** New road is paid for in the same write: gold goes down by ROAD_COST a cell. Clearing road gives nothing back. */
const roadsPaid = [
  `(!data.exists() && (${newRoads} === 0 || ${newGold} === ${oldGold} - ${ROAD_COST} * ${newRoads}))`,
  `(data.exists() && (${newRoads} <= ${oldRoads} || ${newGold} === ${oldGold} - ${ROAD_COST} * (${newRoads} - ${oldRoads})))`,
].join(' || ');

/** A job count: a whole number of people. */
const jobCount = { '.validate': `newData.isNumber() && newData.val() % 1 === 0 && newData.val() >= 0 && newData.val() <= ${MAX_PEOPLE}` };

const rules = {
  rules: {
    '.read': false,
    '.write': false,
    halls: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $chunk: {
        '.write': `auth != null && !data.exists() && newData.exists() && !root.child('countries/' + auth.uid).exists()`,
        '.validate': hallValidate,
        uid: { '.validate': 'newData.isString()' },
        col: { '.validate': 'newData.isNumber()' },
        row: { '.validate': 'newData.isNumber()' },
        cx: { '.validate': 'newData.isNumber()' },
        cy: { '.validate': 'newData.isNumber()' },
        at: { '.validate': 'newData.val() === now' },
        $other: { '.validate': false },
      },
    },
    countries: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $uid: {
        '.write': 'auth != null && auth.uid === $uid && !data.exists() && newData.exists()',
        '.validate': countryValidate,
        name: { '.validate': 'newData.isString() && newData.val().length >= 2 && newData.val().length <= 24' },
        color: { '.validate': 'newData.isString() && newData.val().matches(/^#[0-9a-f]{6}$/)' },
        inner: { '.validate': 'newData.isString() && newData.val().matches(/^#[0-9a-f]{6}$/)' },
        nick: { '.validate': 'newData.isString() && newData.val().length >= 3 && newData.val().length <= 16' },
        // Starts at START_GOLD; afterwards the owner may only spend it (roads check what they paid).
        gold: {
          '.write': 'auth != null && auth.uid === $uid && data.exists()',
          '.validate': `newData.isNumber() && ((!data.exists() && newData.val() === ${START_GOLD}) || (data.exists() && newData.val() >= 0 && newData.val() <= data.val()))`,
        },
        // How many people do each job; the rest are unemployed.
        jobs: {
          '.write': 'auth != null && auth.uid === $uid && data.parent().exists()',
          '.validate': "newData.hasChildren(['transport', 'build', 'work'])",
          transport: jobCount,
          build: jobCount,
          work: jobCount,
          $other: { '.validate': false },
        },
        capital: { '.validate': 'newData.isString()' },
        created: { '.validate': 'newData.val() === now' },
        $other: { '.validate': false },
      },
    },
    // zones/<uid>/<hall key>: one character per cell of the square around the hall:
    // 0 none, 1 residential, 2 commercial, 3 road, 4 planned road, 5–8 a home of
    // 1 × 1, 2 × 1, 1 × 2 or 2 × 2 (its north-west cell), 9 the rest of a home,
    // a–b a planned farm, c–f a built farm (without or with its worker), g a
    // marked field, h a sown field, i the rest of a farm or sawmill, j a planned
    // sawmill, k a built one.
    zones: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $uid: {
        $hall: {
          '.write': ownHall,
          '.validate': `newData.isString() && newData.val().length === ${ZONE_CELLS} && newData.val().matches(/^[0-9a-k]+$/) && (${roadsPaid}) && ${builtOneByOne}`,
        },
      },
    },
    // forest/<uid>/<hall key>: per cell of the square around the hall, how many
    // of its trees were felled ('0'-'4'), by the workers of its sawmills.
    forest: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $uid: {
        $hall: {
          '.write': `${ownHall} && ${hasSawmill}`,
          '.validate': `newData.isString() && newData.val().length === ${ZONE_CELLS} && newData.val().matches(/^[0-4]+$/) && ${fellOneByOne}`,
        },
      },
    },
    // staff/<uid>/<hall key>/a<cell>: workers wanted in the slots of the farm or
    // sawmill whose north-west cell is <cell> (0 to SLOTS).
    staff: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $uid: {
        $hall: {
          '.write': ownHall,
          $slot: {
            '.validate': `$slot.matches(/^a([0-9]|[1-9][0-9]|[1-9][0-9][0-9]|10[0-8][0-9])$/) && newData.isNumber() && newData.val() % 1 === 0 && newData.val() >= 0 && newData.val() <= ${SLOTS}`,
          },
        },
      },
    },
  },
};

const out = fileURLToPath(new URL('../database.rules.json', import.meta.url));
writeFileSync(out, JSON.stringify(rules, null, 2) + '\n');
console.log(`database.rules.json written (${JSON.stringify(rules).length} characters)`);
