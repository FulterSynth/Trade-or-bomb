// Writes database.rules.json, the Firebase Realtime Database security rules,
// from the game settings in src/config.ts. Run with `npm run rules`, then paste
// the file into Firebase console → Realtime Database → Rules → Publish.
//
// The rules are the only thing standing between players and the data, so they
// enforce the game's founding rules on their own:
// - a player founds exactly one country, together with its first town hall,
//   and a new one only once theirs died out (its hall fell into ruins);
// - a country's hall is marked fallen by its owner (whenever they say its
//   people died), or by anyone once its owner's browser has not worked on it
//   for so long that nobody can be alive there (see src/ruins.ts), at exactly
//   that moment; a fallen hall stays so, its border gone: another hall may be
//   founded close by, or in its place, and nothing more of it is stored (only
//   taken away);
// - a hall's claim chunk key matches its position, and no other hall stands in
//   the same chunk or close enough in the 8 chunks around it for territories
//   to touch;
// - a player writes the zones, felled trees, mined stone, worker slots, things
//   on the ground, crops, warehouses, marks to gather, road past the border,
//   births and work time only of their own town halls (their browser runs
//   their people, and catches up on the work done while they were away in
//   one write, so the rules check the shape of what is stored, not how fast
//   it grows);
// - felled trees and mined boulders never come back; a working building's slots take 0 to
//   MAX_SLOTS workers; the work time is the server's time of the write;
// - jobs are whole numbers;
// - only the admin player may wipe the map.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ADMIN_NICK, CHUNK_COLS, CHUNK_ROWS, CLAIM_CHUNK, MIN_HALL_DIST2 } from '../src/config';
import { nickToEmail } from '../src/nick';
import { MAX_PEOPLE } from '../src/people';
import { CELL_CHARS, ITEM_KINDS, LOW, OLD_KINDS, RUN, STACK } from '../src/items';
import { LIVE_CHARS } from '../src/live';
import { GATHERED, REACH_CELLS, UNBUILD } from '../src/gather';
import { CHUNK_CELLS, WAY_ROAD } from '../src/ways';
import { MAX_UNITS } from '../src/crops';
import { MAX_STORES } from '../src/stores';
import { FOLK_CHARS } from '../src/folk';
import { ABANDONED_AFTER, DOOMED_KEY } from '../src/ruins';
import { MAX_SLOTS, ZONE_CELLS, ZONE_KINDS, kindChar } from '../src/zones';

const C = CLAIM_CHUNK;
const admin = `auth != null && auth.token.email === '${nickToEmail(ADMIN_NICK)}'`;
const v = (field: string) => `newData.child('${field}').val()`;
const col = v('col');
const row = v('row');
const cx = v('cx');
const cy = v('cy');

/** The neighbouring chunk (dx, dy) is empty, or its hall fell into ruins (no border any more), or it is far enough away. */
function neighbourClear(dx: number, dy: number): string {
  const key = `(${cx} + ${dx}) + '_' + (${cy} + ${dy})`;
  const other = (field: string) => `root.child('halls/' + ${key} + '/${field}').val()`;
  const ddx = `(${other('col')} - ${col})`;
  const ddy = `(${other('row')} - ${row})`;
  return `(!root.child('halls/' + ${key}).exists() || root.child('halls/' + ${key} + '/fell').exists() || ${ddx} * ${ddx} + ${ddy} * ${ddy} >= ${MIN_HALL_DIST2})`;
}

/** A player has no living country: none, or its capital fell into ruins (or is no hall of theirs any more). */
function noLivingCountry(uid: string): string {
  const capital = `root.child('countries/' + ${uid} + '/capital').val()`;
  return `(!root.child('countries/' + ${uid}).exists() || root.child('halls/' + ${capital} + '/fell').exists() || root.child('halls/' + ${capital} + '/uid').val() !== ${uid})`;
}

/** Writing a hall's fall (and its name then) leaves the rest of it as it was, and nothing takes the fall back. */
const hallKept = [
  'data.exists()',
  ...['uid', 'col', 'row', 'cx', 'cy', 'at'].map((field) => `newData.child('${field}').val() === data.child('${field}').val()`),
  "newData.child('fell').exists()",
  "(!data.child('fell').exists() || newData.child('fell').val() === data.child('fell').val())",
].join(' && ');

/** Whose a hall is, and when its owner's browser last stored its work. */
const hallUid = "root.child('halls/' + $chunk + '/uid').val()";
const hallClock = `root.child('clock/' + ${hallUid} + '/' + $chunk)`;
const abandonedMs = ABANDONED_AFTER * 1000;
/**
 * When a hall fell (server milliseconds): written once, never later than
 * now; by its owner, or by anyone at exactly ABANDONED_AFTER after its work
 * was last stored (after it was founded, if never), when nobody can be alive
 * there any more; or by anyone at exactly when it was founded, when it is
 * a country of the player whose countries always die out at once (see
 * DOOMED_NICK).
 */
const doomKey = (snap: string) => `(${snap}.isString() && ${snap}.val().toLowerCase().replace(' ', '').replace('_', '').replace('-', '') === '${DOOMED_KEY}')`;
const hallCountry = `root.child('countries/' + ${hallUid})`;
const doomed = `((${doomKey(`${hallCountry}.child('nick')`)} || ${doomKey(`${hallCountry}.child('name')`)}) && newData.val() === root.child('halls/' + $chunk + '/at').val())`;
const fellValidate = [
  'newData.isNumber()',
  '((data.exists() && newData.val() === data.val()) || (' +
    [
      '!data.exists()',
      'newData.val() % 1 === 0',
      'newData.val() <= now',
      `(${hallUid} === auth.uid || (${hallClock}.exists() && newData.val() === ${hallClock}.val() + ${abandonedMs}) || (!${hallClock}.exists() && newData.val() === root.child('halls/' + $chunk + '/at').val() + ${abandonedMs}) || ${doomed})`,
    ].join(' && ') +
    '))',
].join(' && ');
/** The name of the country whose hall fell, as it was: written with the fall. */
const fallenName = `newData.isString() && newData.parent().child('fell').exists() && ((data.exists() && newData.val() === data.val()) || (!data.exists() && newData.val() === root.child('countries/' + ${hallUid} + '/name').val()))`;

const neighbours: string[] = [];
for (let dy = -1; dy <= 1; dy++) {
  for (let dx = -1; dx <= 1; dx++) if (dx || dy) neighbours.push(neighbourClear(dx, dy));
}

const hallValidate = [
  `newData.hasChildren(['uid', 'col', 'row', 'cx', 'cy', 'at'])`,
  // Founded now (a hall in ruins is not brought back as it was).
  `${v('at')} === now`,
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
  `newData.hasChildren(['name', 'color', 'nick', 'capital', 'created'])`,
  `newData.parent().parent().child('halls/' + ${v('capital')} + '/uid').val() === $uid`,
].join(' && ');

/** How often a character comes up in a string: its length less the length without it (replace() replaces them all). */
const count = (s: string, c: string) => `(${s}.length - ${s}.replace('${c}', '').length)`;

/** Trees felled in a forest string: each cell's digit is how many. */
const felled = (s: string) => `(${count(s, '1')} + 2 * ${count(s, '2')} + 3 * ${count(s, '3')} + 4 * ${count(s, '4')})`;
/** Felled trees never come back. */
const neverFewer = `(!data.exists() || ${felled('newData.val()')} >= ${felled('data.val()')})`;
/** Saplings taken in a grove's `s`: each cell's base-36 digit is how many ('0'-'c', three a tree). */
const cutOff = (s: string) =>
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((d) => (d === 1 ? count(s, '1') : `${d} * ${count(s, d.toString(36))}`)).join(' + ');
/** Saplings taken never grow back. */
const neverUncut = `(!data.exists() || (${cutOff('newData.val()')}) >= (${cutOff('data.val()')}))`;
/** Boulders mined in a stone string: each cell's digit is how many ('0'-'9'). */
const mined = (s: string) => [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (d === 1 ? count(s, '1') : `${d} * ${count(s, String(d))}`)).join(' + ');
/** Mined boulders never come back. */
const neverUnmined = `(!data.exists() || (${mined('newData.val()')}) >= (${mined('data.val()')}))`;
/**
 * The owner of a hall writes for it, or whoever runs it while the owner is
 * away (host/<hall key>, held a while), until it falls into ruins (then they
 * may only take things away).
 */
const ownHall =
  "auth != null && (auth.uid === $uid || (root.child('host/' + $hall + '/uid').val() === auth.uid && root.child('host/' + $hall + '/until').val() > now)) && root.child('halls/' + $hall + '/uid').val() === $uid && (!newData.exists() || !root.child('halls/' + $hall + '/fell').exists())";
/**
 * Things lying about a hall: as ownHall, but after the hall fell into ruins
 * its owner still writes them, as their people fetch them (see salvage.ts)
 * or take them over founding again in the same place.
 */
const ownItems =
  "auth != null && root.child('halls/' + $hall + '/uid').val() === $uid && (auth.uid === $uid || (root.child('host/' + $hall + '/uid').val() === auth.uid && root.child('host/' + $hall + '/until').val() > now && (!newData.exists() || !root.child('halls/' + $hall + '/fell').exists())))";
/** Whoever runs a hall's country now (its key an expression): its owner, or who holds it while they are away. */
const runs = (hall: string) =>
  `(root.child('halls/' + ${hall} + '/uid').val() === auth.uid || (root.child('host/' + ${hall} + '/uid').val() === auth.uid && root.child('host/' + ${hall} + '/until').val() > now))`;
/** Every zone kind the game knows: '0'-'9' and then letters. */
const zoneChars = `0-9a-zA-${kindChar(ZONE_KINDS - 1)}`;
/**
 * Things of a kind on a cell: for the first OLD_KINDS kinds a letter for the
 * kind and how many (small letters for one to LOW, capitals for more); for
 * the kinds after them how many ('1'-'9') and a letter for the kind.
 */
const itemRun = `([a-${String.fromCharCode(96 + OLD_KINDS * LOW)}A-${String.fromCharCode(64 + OLD_KINDS * (RUN - LOW))}]|[1-9][a-${String.fromCharCode(96 + ITEM_KINDS - OLD_KINDS)}])`;
/** Things on a cell: '0' none, or a run of a kind, or several (things of several kinds) joined by '-'. */
const itemCell = `(0|${itemRun}(-${itemRun})*)`;
/** Things on every cell of a hall's square (see itemCell), one to CELL_CHARS characters each. */
const itemsValid = `newData.isString() && newData.val().length >= ${ZONE_CELLS} && newData.val().length <= ${CELL_CHARS * ZONE_CELLS} && newData.val().matches(/^${itemCell}+$/)`;
/** A kind of thing in a warehouse's quotas: 1 to ITEM_KINDS. */
const kindNumber = `([1-9]|1[0-${ITEM_KINDS - 10}])`;
/** A string of one character per cell of a hall's square, of these characters. */
const square = (chars: string) => `newData.isString() && newData.val().length === ${ZONE_CELLS} && newData.val().matches(/^[${chars}]+$/)`;
/** The same, or one more character per cell past the border where the hall's people walk (see gather.ts). */
const reach = (chars: string) =>
  `newData.isString() && (newData.val().length === ${ZONE_CELLS} || newData.val().length === ${REACH_CELLS}) && newData.val().matches(/^[${chars}]+$/)`;

/** What grows on a cell: '0' nothing, '1'-'9' growing, then a letter per thing left to cut on a ripe cell; and how many plants (the second character of each cell). */
const cropChars = `0-9a-${String.fromCharCode(96 + MAX_UNITS)}`;
/** Crops: a character a cell (as stored before beds took nine plants), or two (what grows, and how many plants). */
const cropsValid = `newData.isString() && (newData.val().length === ${ZONE_CELLS} || newData.val().length === ${2 * ZONE_CELLS}) && newData.val().matches(/^[${cropChars}]+$/)`;
/** What can be marked to gather: '0' nothing, or the kind of thing. */
const gatherChars = `0${GATHERED.join('')}${UNBUILD}`;
/** Warehouse numbers: '1'-'9', then letters. */
const storeChars = `1-9a-${String.fromCharCode(87 + MAX_STORES)}`;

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
        // Founded where nothing stands, or in place of a hall in ruins, by a player without a living country.
        '.write': `auth != null && newData.exists() && (!data.exists() || data.child('fell').exists()) && ${noLivingCountry('auth.uid')}`,
        '.validate': `(${hallKept}) || (${hallValidate})`,
        uid: { '.validate': 'newData.isString()' },
        col: { '.validate': 'newData.isNumber()' },
        row: { '.validate': 'newData.isNumber()' },
        cx: { '.validate': 'newData.isNumber()' },
        cy: { '.validate': 'newData.isNumber()' },
        at: { '.validate': 'newData.val() === now' },
        // Its country died out: when (see fellValidate), and the country's name then.
        fell: { '.write': 'auth != null && !data.exists() && data.parent().exists()', '.validate': fellValidate },
        name: { '.write': 'auth != null && !data.exists() && data.parent().exists()', '.validate': `${fallenName} && newData.val().length <= 24` },
        $other: { '.validate': false },
      },
    },
    countries: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $uid: {
        // Founded once, and again only after it died out.
        '.write': `auth != null && auth.uid === $uid && newData.exists() && ${noLivingCountry('$uid')}`,
        '.validate': countryValidate,
        name: { '.validate': 'newData.isString() && newData.val().length >= 2 && newData.val().length <= 24' },
        color: { '.validate': 'newData.isString() && newData.val().matches(/^#[0-9a-f]{6}$/)' },
        inner: { '.validate': 'newData.isString() && newData.val().matches(/^#[0-9a-f]{6}$/)' },
        nick: { '.validate': 'newData.isString() && newData.val().length >= 3 && newData.val().length <= 16' },
        // Gold left the game: older countries keep what they had, nobody writes it.
        gold: { '.validate': false },
        // How many people do each job; the rest are unemployed.
        jobs: {
          '.write': 'auth != null && auth.uid === $uid && data.parent().exists()',
          '.validate': "newData.hasChildren(['transport', 'build', 'work'])",
          transport: jobCount,
          build: jobCount,
          work: jobCount,
          steward: { '.validate': 'newData.isNumber() && (newData.val() === 0 || newData.val() === 1)' },
          army: jobCount,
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
    // marked field, h a tilled field, i the rest of a farm, sawmill, mill or
    // bakery, j a planned sawmill, k a built one, l warehouse ground, m a
    // field to sow, n a sown field, o–z homes of a wood, A a planned mill, B a
    // built one, C a planned bakery, D a built one, E–H a planned port (on
    // the water, fastened to the shore to its north, east, south or west), I–L a built one.
    zones: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $uid: {
        $hall: {
          '.write': ownHall,
          '.validate': square(zoneChars),
        },
      },
    },
    // looks/<uid>/<hall key>: per cell of the square around the hall, what is
    // (to be) built there of ('0' any logs and stone, '1'-'3' oak, fir or palm
    // logs, '4' stone, '5' sandstone): at the north-west cell of a farm,
    // sawmill, mill, bakery or port, and on residential plots (see looks.ts).
    looks: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $uid: {
        $hall: {
          '.write': ownHall,
          '.validate': square('0-5'),
        },
      },
    },
    // forest/<uid>/<hall key>: per cell of the square around the hall, how many
    // of its trees were felled ('0'-'4'), by builders, farm hands, sawmill
    // workers and gatherers; then, once any were felled there, the same for each
    // cell past the border where its people walk (see gather.ts).
    forest: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $uid: {
        $hall: {
          '.write': ownHall,
          '.validate': `${reach('0-4')} && ${neverFewer}`,
        },
      },
    },
    // stone/<uid>/<hall key>: per cell of the square around the hall, how many
    // of the boulders lying there were mined ('0'-'9'), by gatherers; then,
    // once any were mined there, the same for each cell past the border where
    // its people walk (see gather.ts).
    stone: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $uid: {
        $hall: {
          '.write': ownHall,
          '.validate': `${reach('0-9')} && ${neverUnmined}`,
        },
      },
    },
    // grove/<uid>/<hall key>: what the foresters of the hall's sawmills
    // planted, and the saplings taken from wild trees (see grove.ts). `t`: per
    // cell of the square round the hall, '0' nothing planted, otherwise the
    // wood and how far it has grown ('1'-'9', 'a'-'u'). `s`: per cell of the
    // square and then, once any was taken there, of each cell past the border
    // where its people walk, how many saplings were taken from its wild trees
    // (base 36, '0'-'c': three a tree, a third of its crown each), never fewer.
    grove: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $uid: {
        $hall: {
          '.write': ownHall,
          '.validate': 'newData.hasChildren()',
          t: { '.validate': `newData.isString() && newData.val().length === ${ZONE_CELLS} && newData.val().matches(/^[0-9a-u]+$/)` },
          s: { '.validate': `${reach('0-9a-c')} && ${neverUncut}` },
          $other: { '.validate': false },
        },
      },
    },
    // folk/<uid>/<hall key>: when the hall's people were born (see folk.ts):
    // numbers in base 36 joined by '.', the number of the first one listed,
    // when they were born (seconds since 2025 began), then for each one after
    // them the seconds after the one before. The dead and gone drop off the
    // front.
    folk: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $uid: {
        $hall: {
          '.write': ownHall,
          '.validate': `newData.isString() && newData.val().length <= ${FOLK_CHARS} && newData.val().matches(/^[0-9a-z]{1,8}([.][0-9a-z]{1,8})*$/)`,
        },
      },
    },
    // meals/<uid>/<hall key>: until when the hall's people are full (see
    // folk.ts): numbers in base 36 joined by '.', the number of the first one
    // listed, the earliest of the times (seconds since 2025 began), then for
    // each one listed the seconds after that. Readable by everyone: every
    // browser counts who goes hungry and who starves from it.
    meals: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $uid: {
        $hall: {
          '.write': ownHall,
          '.validate': `newData.isString() && newData.val().length <= ${FOLK_CHARS} && newData.val().matches(/^[0-9a-z]{1,8}([.][0-9a-z]{1,8})+$/)`,
        },
      },
    },
    // features/<name>: nothing is kept here. The game reads it to know what
    // these rules let it store: woods, logs of every wood (things of the
    // kinds past the first four) and homes built of them (zones past 'n');
    // mixed, a warehouse's cells with things of several kinds together; food,
    // mills and bakeries (zones 'A'-'D'); port, fishing ports (zones 'E'-'L');
    // bind, working buildings tied to a warehouse (stores/.../b); ruins, countries that died out
    // (halls/<key>/fell), and new countries founded after; steward, the town
    // hall steward (countries/.../jobs/steward); saplings, three saplings a
    // tree (grove/.../s '0'-'c') and cells marked to take them (gather '3').
    features: {
      woods: { '.read': 'auth != null' },
      mixed: { '.read': 'auth != null' },
      food: { '.read': 'auth != null' },
      port: { '.read': 'auth != null' },
      bind: { '.read': 'auth != null' },
      ruins: { '.read': 'auth != null' },
      steward: { '.read': 'auth != null' },
      saplings: { '.read': 'auth != null' },
      // More than nine workers in one working building.
      crowd: { '.read': 'auth != null' },
    },
    // items/<uid>/<hall key>: per cell of the square around the hall, the things
    // lying there: '0' none, a letter for the first kinds and how many, or how
    // many and a letter for the later kinds, runs of several kinds joined by
    // '-' (see items.ts).
    items: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $uid: {
        $hall: {
          '.write': ownItems,
          '.validate': itemsValid,
        },
      },
    },
    // host/<hall key>: who runs the hall's country now and until when (server
    // milliseconds): its owner whenever they like; anyone else only once the
    // one before has let it go (the time is past), and for at most a minute
    // at a time, renewed while they look at it.
    host: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $hall: {
        '.write':
          "auth != null && root.child('halls/' + $hall).exists() && newData.exists() && newData.child('uid').val() === auth.uid && (root.child('halls/' + $hall + '/uid').val() === auth.uid || !data.exists() || data.child('uid').val() === auth.uid || data.child('until').val() < now)",
        '.validate': "newData.hasChildren(['uid', 'until']) && newData.child('until').isNumber() && newData.child('until').val() <= now + 60000",
        uid: { '.validate': 'newData.isString()' },
        until: { '.validate': 'newData.isNumber()' },
        $other: { '.validate': false },
      },
    },
    // raids/<hall key>/<uid>: a player steals from another country's cell
    // (c: its number in the square around the hall; h: the thief's capital;
    // at: when it began; t: when the last thing was taken). The thief starts
    // and stops it; whoever runs the robbed country stamps each thing taken
    // and stops it once the cell is bare (see src/raids.ts).
    raids: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $hall: {
        $uid: {
          '.write': `auth != null && (auth.uid === $uid || ${runs("$hall")})`,
          '.validate': `newData.hasChildren(['c', 'h', 'at']) && root.child('halls/' + $hall).exists() && !root.child('halls/' + $hall + '/fell').exists() && root.child('halls/' + $hall + '/uid').val() !== $uid && newData.child('h').val() === root.child('countries/' + $uid + '/capital').val()`,
          c: { '.validate': `newData.isNumber() && newData.val() % 1 === 0 && newData.val() >= 0 && newData.val() < ${ZONE_CELLS} && (!data.exists() || newData.val() === data.val() || auth.uid === $uid)` },
          h: { '.validate': 'newData.isString()' },
          at: { '.validate': 'newData.isNumber() && (newData.val() === now || newData.val() === data.val())' },
          t: { '.validate': 'newData.isNumber() && newData.val() <= now' },
          $other: { '.validate': false },
        },
      },
    },
    // loot/<uid>/<id>: a thing stolen for the player (k: its kind; f: the hall
    // it was taken from), put there by whoever runs the robbed country while
    // the player's raid on it goes on, and taken away by whoever runs the
    // player's own country once it lies by their town hall.
    loot: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $uid: {
        $id: {
          '.write': `auth != null && ((!newData.exists() && (auth.uid === $uid || ${runs("root.child('countries/' + $uid + '/capital').val()")})) || (newData.exists() && !data.exists() && root.child('raids/' + newData.child('f').val() + '/' + $uid).exists() && ${runs("newData.child('f').val()")}))`,
          '.validate': `newData.hasChildren(['k', 'f']) && newData.child('k').isNumber() && newData.child('k').val() % 1 === 0 && newData.child('k').val() >= 1 && newData.child('k').val() <= ${ITEM_KINDS} && newData.child('f').isString()`,
          k: { '.validate': true },
          f: { '.validate': true },
          $other: { '.validate': false },
        },
      },
    },
    // live/<uid>/<hall key>: what the owner's browser shows of the hall's
    // country right now (where its people are, what they do, how far the work
    // is, what lies where; see live.ts), stored about once a second while they
    // play, for everyone else to draw it from.
    live: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $uid: {
        $hall: {
          '.write': ownHall,
          '.validate': `newData.isString() && newData.val().length <= ${LIVE_CHARS}`,
        },
      },
    },
    // clock/<uid>/<hall key>: when the owner's browser last stored the work of
    // the hall's people (the server's time), to catch up from when they return.
    clock: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $uid: {
        $hall: {
          '.write': ownHall,
          '.validate': 'newData.val() === now',
        },
      },
    },
    // crops/<uid>/<hall key>: per cell of the square around the hall, two
    // characters: the wheat growing there ('0' none, '1'-'9' growing, ninths of
    // the way, 'a'-'z' ripe with 1 to 26 sheaves and seed left to cut), and how
    // many plants grow in the bed ('0'-'9'). Older pages wrote one character a
    // cell (one plant).
    crops: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $uid: {
        $hall: {
          '.write': ownHall,
          '.validate': cropsValid,
        },
      },
    },
    // gather/<uid>/<hall key>: per cell of the square around the hall, what the
    // player marked to gather there: '0' nothing, '1' the trees for logs, '2'
    // the wild wheat for seed, '3' the trees for saplings, '4' the boulders for
    // stone, '5' things lying in the player's ruins; then, once any is
    // marked there, the same for each cell past the border where its people
    // walk (see gather.ts).
    gather: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $uid: {
        $hall: {
          '.write': ownHall,
          '.validate': reach(gatherChars),
        },
      },
    },
    // ways/<uid>/<hall key>/<cx>_<cy>: road past the border of a hall, anywhere
    // on the map, in chunks of WAY_CHUNK x WAY_CHUNK cells named by their place
    // (CHUNK_CELLS characters): '0' none, '1'-'5' planned road with 0 to 4 trees
    // still standing on it, '6' road.
    ways: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $uid: {
        $hall: {
          '.write': ownHall,
          '.validate': 'newData.hasChildren()',
          $chunk: {
            '.validate': `$chunk.matches(/^(0|[1-9][0-9]{0,3})_(0|[1-9][0-9]{0,3})$/) && newData.isString() && newData.val().length === ${CHUNK_CELLS} && newData.val().matches(/^[0-${WAY_ROAD}]+$/)`,
          },
        },
      },
    },
    // stores/<uid>/<hall key>: which warehouse each cell of warehouse ground
    // belongs to (cells: '0' none, '1'-'9', 'a'-'z' the warehouse), and the
    // room each warehouse keeps for a kind of thing (q/<warehouse>/p<kind>:
    // places; k<kind>: whole cells, as kept before), and the working buildings
    // tied to a warehouse (b/a<cell>: the warehouse's number, <cell> the
    // building's north-west cell).
    stores: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $uid: {
        $hall: {
          '.write': ownHall,
          cells: { '.validate': square(`0${storeChars}`) },
          q: {
            $store: {
              '.validate': `$store.matches(/^[${storeChars}]$/)`,
              $kind: {
                // k<kind>: whole cells, as kept before; p<kind>: places, one thing each.
                '.validate': `newData.isNumber() && newData.val() % 1 === 0 && newData.val() >= 1 && (($kind.matches(/^k${kindNumber}$/) && newData.val() <= ${ZONE_CELLS}) || ($kind.matches(/^p${kindNumber}$/) && newData.val() <= ${ZONE_CELLS * STACK}))`,
              },
            },
          },
          b: {
            $slot: {
              '.validate': `$slot.matches(/^a([0-9]|[1-9][0-9]|[1-9][0-9][0-9]|10[0-8][0-9])$/) && newData.isNumber() && newData.val() % 1 === 0 && newData.val() >= 1 && newData.val() <= ${MAX_STORES}`,
            },
          },
          $other: { '.validate': false },
        },
      },
    },
    // staff/<uid>/<hall key>/a<cell>: workers wanted in the slots of the farm or
    // sawmill whose north-west cell is <cell> (0 to MAX_SLOTS).
    staff: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $uid: {
        $hall: {
          '.write': ownHall,
          $slot: {
            '.validate': `$slot.matches(/^a([0-9]|[1-9][0-9]|[1-9][0-9][0-9]|10[0-8][0-9])$/) && newData.isNumber() && newData.val() % 1 === 0 && newData.val() >= 0 && newData.val() <= ${MAX_SLOTS}`,
          },
        },
      },
    },
  },
};

const out = fileURLToPath(new URL('../database.rules.json', import.meta.url));
writeFileSync(out, JSON.stringify(rules, null, 2) + '\n');
console.log(`database.rules.json written (${JSON.stringify(rules).length} characters)`);
