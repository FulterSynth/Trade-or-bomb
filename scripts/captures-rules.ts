// Puts the rules of cities taken in war (see src/capture.ts) into the database
// rules: their own block, and in the others what whoever took a city may do
// there and its first player no more. Run it after battles-rules.ts, on
// database.rules.json or the file named, such as a copy of the rules now
// published; run again it changes nothing more:
//   npx tsx scripts/captures-rules.ts [file]
import { readFileSync, writeFileSync } from 'node:fs';
import { ANNEXED, FREED, PROTEST, RISE_AFTER, RISE_AGAIN, SATELLITE } from '../src/capture';
import { ADMIN_NICK } from '../src/config';
import { nickToEmail } from '../src/nick';
import { RISING } from '../src/war';

type Rules = { [key: string]: string | boolean | Rules };

const file = process.argv[2] ?? 'database.rules.json';
const { rules } = JSON.parse(readFileSync(file, 'utf8')) as { rules: Rules };
if (!JSON.stringify(rules.battles ?? '').includes('captures/')) throw new Error('Run scripts/battles-rules.ts on it first');

const admin = `auth.token.email === '${nickToEmail(ADMIN_NICK)}'`;
const uidOf = (hall: string) => `root.child('halls/' + ${hall} + '/uid').val()`;
const holder = (hall: string) => `root.child('captures/' + ${hall} + '/w').val()`;
const annexed = (hall: string) => `root.child('captures/' + ${hall} + '/k').val() === ${ANNEXED}`;
const own = (hall: string) => `(${uidOf(hall)} === auth.uid && root.child('captures/' + ${hall} + '/k').val() !== ${ANNEXED}) || ${holder(hall)} === auth.uid`;
const hosts = (hall: string) => `(root.child('host/' + ${hall} + '/uid').val() === auth.uid && root.child('host/' + ${hall} + '/until').val() > now)`;
const runs = (hall: string) => `(${own(hall)} || ${hosts(hall)})`;

// In every other block.

/** A part that names a hall: a variable of the path, or a value of the data. */
const HALL = "(\\$hall|\\$chunk|(?:newData|data)(?:\\.parent\\(\\))*\\.child\\('\\w+'\\)\\.val\\(\\)|root\\.child\\('countries/' \\+ \\$uid \\+ '/capital'\\)\\.val\\(\\))";
const quoted = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const pattern = (make: (hall: string) => string) => new RegExp(quoted(make('HALL')).replace('HALL', HALL), 'g');
const RUNS = new RegExp(`${pattern((h) => `(${uidOf(h)} === auth.uid || (root.child('host/' + `).source}`, 'g');
const capital = (uid: string) => `root.child('countries/' + ${uid} + '/capital').val()`;

let changed = 0;
function opened(text: string): string {
  let out = text.replace(RUNS, (_, hall: string) => `(${own(hall)} || (root.child('host/' + `);
  // What is stored about a city stays under the player who founded it.
  out = out.replaceAll("(auth.uid === $uid || (root.child('host/' + $hall", `((auth.uid === $uid && root.child('captures/' + $hall + '/k').val() !== ${ANNEXED}) || ${holder('$hall')} === auth.uid || (root.child('host/' + $hall`);
  // Whose capital was annexed has no country, and may found another.
  for (const uid of ['auth.uid', '$uid', '$a', '$b']) {
    const lost = `root.child('halls/' + ${capital(uid)} + '/uid').val() !== ${uid})`;
    out = out.replaceAll(lost, `${lost.slice(0, -1)} || ${annexed(capital(uid))})`);
  }
  // The rules may be 64 KB at most, as far as is known: the same sums, shorter.
  out = out.replace(/\((newData\.child\('c[xy]'\)\.val\(\)) \+ 0\)/g, '$1').replace(/ \+ -1\)/g, ' - 1)').replace(/^auth != null && (?=auth\.token\.email === )/, '');
  if (out !== text) changed++;
  return out;
}
const walk = (block: Rules): void => {
  for (const [key, value] of Object.entries(block)) {
    if (typeof value === 'string') block[key] = opened(value);
    else if (typeof value === 'object') walk(value);
  }
};
for (const [name, block] of Object.entries(rules)) if (name !== 'captures' && typeof block === 'object') walk(block);

/** Changes one rule, unless it was changed so before. */
function set(path: string[], from: string, to: string): void {
  let block = rules;
  for (const key of path.slice(0, -1)) block = block[key] as Rules;
  const last = path[path.length - 1];
  const text = block[last] as string;
  if (text.includes(to)) return;
  if (!text.includes(from)) throw new Error(`${path.join('/')}: not found: ${from}`);
  block[last] = text.replaceAll(from, to);
  changed++;
}
set(['host', '$hall', '.write'], `(${uidOf('$hall')} === auth.uid || !data.exists()`, `(${own('$hall')} || !data.exists()`);
set(['halls', '$chunk', 'city', '.write'], "data.parent().child('uid').val() === auth.uid", `(data.parent().child('uid').val() === auth.uid || ${holder('$chunk')} === auth.uid)`);
set(['halls', '$chunk', 'fell', '.validate'], `(${uidOf('$chunk')} === auth.uid || (root.child('clock/'`, `(${own('$chunk')} || (root.child('clock/'`);
set(['countries', '$uid', 'jobs', '.write'], 'auth.uid === $uid', `(auth.uid === $uid || ${holder("data.parent().child('capital').val()")} === auth.uid)`);
const hallOfDeal = "newData.child('h').val()";
set(['deals', '$hall', '$id', '.validate'], `${hallOfDeal} === ${capital("newData.child('u').val()")}`, `(${hallOfDeal} === ${capital("newData.child('u').val()")} || ${holder(hallOfDeal)} === newData.child('u').val())`);
set(['deals', '$hall', '$id', '.validate'], `${uidOf('$hall')} !== newData.child('u').val()`, `${hallOfDeal} !== $hall`);
set(['raids', '$hall', '$uid', '.validate'], `${hallOfDeal} === ${capital('$uid')}`, `(${hallOfDeal} === ${capital('$uid')} || ${holder(hallOfDeal)} === $uid)`);
const robbed = "newData.child('f').val()";
set(['events', '$uid', '$id', '.write'], `${uidOf(robbed)} === $uid`, `(${uidOf(robbed)} === $uid || ${holder(robbed)} === $uid)`);
set(['events', '$uid', '$id', '.write'], `${uidOf(robbed)} === newData.child('u').val()`, `(${uidOf(robbed)} === newData.child('u').val() || ${holder(robbed)} === newData.child('u').val())`);

// Whoever took their capital, or lost it to their uprising, is at peace with them. Of a satellite nobody but its holder has a say.
const after = 'newData.parent().parent().parent()';
const over = (loser: string, other: string) => `(${after}.child('captures/' + ${capital(loser)} + '/at').val() === now && ${after}.child('captures/' + ${capital(loser)} + '/by').val() === ${other})`;
const settled = `(!newData.exists() && $a < $b && (${over('$a', '$b')} || ${over('$b', '$a')}))`;
{
  const pair = (rules.relations as Rules).$a as Rules;
  const block = pair.$b as Rules;
  const text = block['.write'] as string;
  if (!text.includes(settled)) {
    const free = `root.child('captures/' + ${capital('auth.uid')} + '/k').val() !== ${SATELLITE}`;
    block['.write'] = `auth != null && (${settled} || (${free} && ${text.replace(/^auth != null && /, '')}))`;
    changed++;
  }
}

// The cities taken.

const is = (key: string) => `newData.child('${key}').val()`;
const was = (key: string) => `data.child('${key}').val()`;
const none = (...keys: string[]) => keys.map((key) => `!newData.child('${key}').exists()`);
const kept = (...keys: string[]) => keys.map((key) => `${is(key)} === ${was(key)}`);
const root = 'newData.parent().parent()';
const battle = (id: string, key: string) => `root.child('battles/' + ${id} + '/${key}')`;
const side = `(root.child('captures/' + $hall + '/w').exists() ? ${holder('$hall')} : ${uidOf('$hall')})`;
/** A city can be a satellite while it is its country's capital, and was not annexed before. */
const canServe = `(root.child('countries/' + ${uidOf('$hall')} + '/capital').val() === $hall && !(${annexed('$hall')}))`;

/** An army broke into the town hall and stays there. */
const taken = [
  'newData.exists()',
  `${is('at')} === now`,
  `${is('w')} === ${is('by')}`,
  `${battle(is('b'), 'h')}.val() === $hall`,
  `!${battle(is('b'), 'k')}.exists()`,
  `${battle(is('b'), 'u')}.val() === ${is('by')}`,
  `${battle(is('b'), 'v')}.val() === ${side}`,
  `${battle(is('b'), 'e')}.val().matches(/^[0-9]+,1;/)`,
  `!${battle(is('b'), 'rc')}.exists()`,
  `!${battle(is('b'), 'rb')}.exists()`,
  `${root}.child('battles/' + ${is('b')} + '/rc').val() === true`,
  `!root.child('halls/' + $hall + '/fell').exists()`,
  `${is('k')} === (${canServe} ? ${SATELLITE} : ${ANNEXED})`,
  ...none('up', 'l'),
].join(' && ');
const held = `data.exists() && newData.exists() && ${was('k')} === ${SATELLITE}`;
const annexes = [`${was('w')} === auth.uid`, "!data.child('up').exists()", `${is('k')} === ${ANNEXED}`, `${is('t')} === now`, ...kept('by', 'w', 'at', 'b', 'l'), ...none('up')].join(' && ');
const rises = [
  `${uidOf('$hall')} === auth.uid`,
  "!data.child('up').exists()",
  `${was('at')} + ${RISE_AFTER} <= now`,
  `(!data.child('l').exists() || ${was('l')} + ${RISE_AGAIN} <= now)`,
  `${is('l')} === now`,
  `${root}.child('battles/' + ${is('up')} + '/k').val() === ${RISING}`,
  `${root}.child('battles/' + ${is('up')} + '/h').val() === $hall`,
  `!${battle(is('up'), 'h')}.exists()`,
  ...kept('by', 'w', 'k', 'at', 'b'),
  ...none('j', 't'),
].join(' && ');
const crushed = ["data.child('up').exists()", ...none('up', 'j', 't'), ...kept('by', 'w', 'k', 'at', 'b', 'l')].join(' && ');
const freed = [
  "data.child('up').exists()",
  `${is('k')} === ${FREED}`,
  `${is('at')} === now`,
  `${is('b')} === ${was('up')}`,
  ...kept('by'),
  ...none('w', 'up', 'l', 'j', 't'),
  `${battle(was('up'), 'e')}.val().matches(/^[0-9]+,1;/)`,
  `!${battle(was('up'), 'z')}.exists()`,
  `${battle(was('up'), 's')}.val() + ${battle(was('up'), 'm')}.val() + ${PROTEST} <= now`,
].join(' && ');
/** Somebody founds a country on what is left of the city. */
const founded = `(!newData.exists() && ${root}.child('halls/' + $hall + '/uid').val() === auth.uid && ${root}.child('halls/' + $hall + '/at').val() === now)`;

const jobs = (((rules.countries as Rules).$uid as Rules).jobs ?? {}) as Rules;
const text = "newData.isString() && newData.val().length <= 128";
rules.captures = {
  '.read': 'auth != null',
  '.write': `${admin} && !newData.exists()`,
  $hall: {
    '.write': `auth != null && ((${taken}) || (${held} && ((${annexes}) || (${rises}) || (((${crushed}) || (${freed})) && ${runs('$hall')}))) || ${founded})`,
    '.validate': "newData.hasChildren(['by', 'k', 'at', 'b'])",
    by: { '.validate': text },
    w: { '.validate': text },
    k: { '.validate': `newData.val() === ${FREED} || newData.val() === ${SATELLITE} || newData.val() === ${ANNEXED}` },
    at: { '.validate': 'newData.isNumber()' },
    b: { '.validate': text },
    t: { '.validate': 'newData.isNumber()' },
    up: { '.validate': text },
    l: { '.validate': 'newData.isNumber()' },
    j: { ...jobs, '.write': `auth != null && newData.exists() && data.parent().child('w').val() === auth.uid && data.parent().child('k').val() === ${ANNEXED}` },
    $other: { '.validate': false },
  },
};
const { battles, captures, ...others } = rules;
const parts = Object.entries(others);
parts.splice(parts.findIndex(([key]) => key === 'relations') + 1, 0, ['battles', battles], ['captures', captures]);
writeFileSync(file, `${JSON.stringify({ rules: Object.fromEntries(parts) }, null, 2)}\n`);
console.log(`${file}: captures written, ${changed} other rules changed`);
