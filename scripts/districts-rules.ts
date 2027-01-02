// Puts the rules of offices of the border (see src/districts.ts) into the
// database rules: their own block, lands/, and in the others room for the
// cells past the disc a city was founded with. All that was taken before is
// taken still. Run it after the other scripts here, on database.rules.json or
// the file named, such as a copy of the rules now published; run again it
// changes nothing more:
//   npx tsx scripts/districts-rules.ts [file]
import { readFileSync, writeFileSync } from 'node:fs';
import { ALL_CELLS, CORE_CELLS } from '../src/cells';
import { STACK } from '../src/items';
import { MAX_STORES } from '../src/stores';
import { kindChar, ZONE_KINDS } from '../src/zones';

type Rules = { [key: string]: string | boolean | Rules };

const file = process.argv[2] ?? 'database.rules.json';
const all = JSON.parse(readFileSync(file, 'utf8')) as { rules: Rules };
const { rules } = all;
let changed = 0;

/** Changes one rule, unless it was changed so before. */
function set(path: string, from: string, to: string): void {
  const keys = path.split('/');
  let block = rules;
  for (const key of keys.slice(0, -1)) block = block[key] as Rules;
  const last = keys[keys.length - 1];
  const text = block[last] as string;
  if (text.includes(to)) return;
  if (!text.includes(from)) throw new Error(`${path}: not found: ${from}`);
  block[last] = text.replaceAll(from, to);
  changed++;
}

const length = (n: number) => `newData.val().length === ${n}`;
const either = `(${length(CORE_CELLS)} || ${length(ALL_CELLS)})`;
const HALL = '$uid/$hall';

// Cell by cell: of the disc's square alone, or of all a city may grow to.
for (const path of [`zones/${HALL}/.validate`, `looks/${HALL}/.validate`, `grove/${HALL}/t/.validate`, `stores/${HALL}/cells/.validate`]) set(path, `newData.isString() && ${length(CORE_CELLS)}`, `newData.isString() && ${either}`);
set(`crops/${HALL}/.validate`, `(${length(CORE_CELLS)} || ${length(2 * CORE_CELLS)})`, `(${length(CORE_CELLS)} || ${length(2 * CORE_CELLS)} || ${length(ALL_CELLS)} || ${length(2 * ALL_CELLS)})`);
/** The most characters a cell of things takes. */
const CHARS = 80;
set(`items/${HALL}/.validate`, `length <= ${CORE_CELLS * CHARS} `, `length <= ${ALL_CELLS * CHARS} `);
set(`kept/${HALL}/.validate`, `<= ${CORE_CELLS}`, `<= ${ALL_CELLS}`);
set('raids/$hall/$uid/c/.validate', `< ${CORE_CELLS} `, `< ${ALL_CELLS} `);

// The letters of an office.
const letters = Array.from({ length: ZONE_KINDS }, (_, k) => kindChar(k)).join('');
const last = letters.indexOf('Ü') + 1;
set(`zones/${HALL}/.validate`, 'ØÙÚÛÜ]', `ØÙÚÛÜ${letters.slice(last)}]`);

// Cells by number.
const SLOT = '/^a([0-9]|[1-9][0-9]|[1-9][0-9][0-9]|10[0-8][0-9])$/';
const FAR_SLOT = '/^a([0-9]|[1-9][0-9]|[1-9][0-9][0-9]|[12][0-9][0-9][0-9]|3[0-4][0-9][0-9]|35[0-3][0-9]|3540)$/';
for (const part of 'bwodfxvge') set(`stores/${HALL}/${part}/$slot/.validate`, SLOT, FAR_SLOT);
set(`staff/${HALL}/$slot/.validate`, SLOT, FAR_SLOT);
set(`stores/${HALL}/f/$slot/.validate`, `<= ${CORE_CELLS}`, `<= ${ALL_CELLS}`);
set(`stores/${HALL}/b/$slot/.validate`, `newData.val() <= ${MAX_STORES}`, `newData.val() <= ${Math.floor((ALL_CELLS - 1) / MAX_STORES) + 1}`);
const quota = `stores/${HALL}/q/$store/$kind/.validate`;
set(quota, `<= ${CORE_CELLS})`, `<= ${ALL_CELLS})`);
set(quota, `<= ${CORE_CELLS * STACK})`, `<= ${ALL_CELLS * STACK})`);
set(`herds/${HALL}/s/$pen/.validate`, '/^a[0-9]{1,4}$/', '/^a[0-9]{1,5}$/');

// When each office last began to give its land: by the clock of the server, so that nobody is there before the others.
const staff = rules.staff as Rules;
const lands: Rules = {
  '.read': 'auth != null',
  '.write': staff['.write'],
  $uid: { $hall: { '.write': ((staff.$uid as Rules).$hall as Rules)['.write'], $slot: { '.validate': `$slot.matches(${FAR_SLOT}) && (newData.val() === now || newData.val() === data.val())` } } },
};
if (JSON.stringify(rules.lands) !== JSON.stringify(lands)) {
  rules.lands = lands;
  changed++;
}
const features = rules.features as Rules;
if (!features.districts) {
  features.districts = { '.read': 'auth != null' };
  changed++;
}

writeFileSync(file, `${JSON.stringify(all, null, 2)}\n`);
console.log(`${file}: ${changed} changes, ${JSON.stringify(all).length} characters`);
