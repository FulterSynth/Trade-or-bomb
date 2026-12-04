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
// - a player marks zones only around their own town halls;
// - only the admin player may wipe the map.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ADMIN_NICK, CHUNK_COLS, CHUNK_ROWS, CLAIM_CHUNK, MIN_HALL_DIST2, START_GOLD } from '../src/config';
import { nickToEmail } from '../src/nick';
import { ZONE_CELLS } from '../src/zones';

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
        gold: { '.validate': `newData.val() === ${START_GOLD}` },
        capital: { '.validate': 'newData.isString()' },
        created: { '.validate': 'newData.val() === now' },
        $other: { '.validate': false },
      },
    },
    // zones/<uid>/<hall key>: one character per cell of the square around the hall, 0 none, 1 homes, 2 shops.
    zones: {
      '.read': 'auth != null',
      '.write': `${admin} && !newData.exists()`,
      $uid: {
        $hall: {
          '.write': `auth != null && auth.uid === $uid && root.child('halls/' + $hall + '/uid').val() === $uid`,
          '.validate': `newData.isString() && newData.val().length === ${ZONE_CELLS} && newData.val().matches(/^[012]+$/)`,
        },
      },
    },
  },
};

const out = fileURLToPath(new URL('../database.rules.json', import.meta.url));
writeFileSync(out, JSON.stringify(rules, null, 2) + '\n');
console.log(`database.rules.json written (${JSON.stringify(rules).length} characters)`);
