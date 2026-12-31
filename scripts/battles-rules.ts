// Puts the rules of armies and battles (see src/war.ts) into the database
// rules, everything else as it is: database.rules.json, or the file named,
// such as a copy of the rules now published:
//   npx tsx scripts/battles-rules.ts [file]
import { readFileSync, writeFileSync } from 'node:fs';
import { GROUND_CHARS } from '../src/battle';
import { ADMIN_NICK } from '../src/config';
import { nickToEmail } from '../src/nick';
import { WAR, WAR_DELAY } from '../src/relations';
import { BATTLE_SHOWN, MARCH_LEAST, MARCH_MOST } from '../src/war';

const admin = `auth != null && auth.token.email === '${nickToEmail(ADMIN_NICK)}'`;
/** The writer's page runs the country of a hall: its player, or whoever holds it while they are away. */
const runs = (hall: string) => `(root.child('halls/' + ${hall} + '/uid').val() === auth.uid || (root.child('host/' + ${hall} + '/uid').val() === auth.uid && root.child('host/' + ${hall} + '/until').val() > now))`;
const [u, v, f, h] = ['u', 'v', 'f', 'h'].map((k) => `newData.child('${k}').val()`);
const pair = (field: string) => `(${u} < ${v} ? root.child('relations/' + ${u} + '/' + ${v} + '/${field}') : root.child('relations/' + ${v} + '/' + ${u} + '/${field}')).val()`;
const created = (uid: string) => `root.child('countries/' + ${uid} + '/created').val()`;
const later = ['c', 'd', 'p', 'g', 'e', 'ra', 'rd', 'rb'];

/** An army sets out, from a hall the writer runs, against one of a country at war with it. */
const setsOut = [
  '!data.exists()',
  runs(f),
  `root.child('halls/' + ${f} + '/uid').val() === ${u}`,
  `root.child('halls/' + ${h} + '/uid').val() === ${v}`,
  `!root.child('halls/' + ${h} + '/fell').exists()`,
  `${u} !== ${v}`,
  "newData.child('s').val() === now",
  `${pair('s')} === ${WAR}`,
  `${pair('at')} + ${WAR_DELAY} <= now`,
  `${pair('at')} >= ${created(u)}`,
  `${pair('at')} >= ${created(v)}`,
  ...later.map((k) => `!newData.child('${k}').exists()`),
].join(' && ');
const goesOn = `data.exists() && newData.exists() && (${runs("data.child('f').val()")} || ${runs("data.child('h').val()")})`;
const forgotten = `data.exists() && !newData.exists() && data.child('s').val() + ${BATTLE_SHOWN} < now && (data.child('u').val() === auth.uid || data.child('v').val() === auth.uid || ${runs("data.child('f').val()")} || ${runs("data.child('h').val()")})`;

const same = '(!data.exists() || newData.val() === data.val())';
const up = 'newData.parent()';
/** Written once, as the army is about there and was not called back. */
const met = `${same} && (data.exists() || (now >= ${up}.child('s').val() + ${up}.child('m').val() - 15000 && !${up}.child('c').exists() && ${up}.hasChildren(['d', 'p', 'g', 'e'])))`;
const by = (hall: string) => `newData.val() === true && (data.exists() || ${runs(`${up}.child('${hall}').val()`)})`;
const one = '[0-9]{1,7},[0-9]{1,3},[0-9]{1,2},-?[0-9]{1,5},-?[0-9]{1,5},[01]';
const fighters = `/^(${one}(;${one})*)?$/`;

const battles = {
  '.read': 'auth != null',
  '.write': `${admin} && !newData.exists()`,
  $id: {
    '.write': `auth != null && ((${setsOut}) || (${goesOn}) || (${forgotten}))`,
    '.validate': "newData.hasChildren(['u', 'f', 'v', 'h', 's', 'm', 'a'])",
    u: { '.validate': `newData.isString() && ${same}` },
    f: { '.validate': `newData.isString() && ${same}` },
    v: { '.validate': `newData.isString() && ${same}` },
    h: { '.validate': `newData.isString() && ${same}` },
    s: { '.validate': `newData.isNumber() && ${same}` },
    m: { '.validate': `newData.isNumber() && newData.val() >= ${MARCH_LEAST} && newData.val() <= ${MARCH_MOST} && ${same}` },
    a: { '.validate': `newData.isString() && newData.val().length >= 11 && newData.val().length <= 8000 && newData.val().matches(${fighters}) && ${same}` },
    c: { '.validate': `newData.isNumber() && (newData.val() === data.val() || (!data.exists() && newData.val() === now && !${up}.child('d').exists() && ${runs(`${up}.child('f').val()`)}))` },
    d: { '.validate': `newData.isString() && newData.val().length <= 8000 && newData.val().matches(${fighters}) && ${met}` },
    p: { '.validate': `(newData.val() === 1 || newData.val() === 2) && ${met}` },
    g: { '.validate': `newData.isString() && newData.val().matches(/^[A-Za-z0-9_-]{${GROUND_CHARS}}$/) && ${met}` },
    e: { '.validate': `newData.isString() && newData.val().length <= 16000 && newData.val().matches(/^[0-9]{1,6},[01](;[0-9]{1,3},[0-9]{1,6},[0-9]{1,6},-?[0-9]{1,5},-?[0-9]{1,5})*$/) && ${met}` },
    ra: { '.validate': by('f') },
    rd: { '.validate': by('h') },
    rb: { '.validate': by('f') },
    $other: { '.validate': false },
  },
};

const file = process.argv[2] ?? 'database.rules.json';
const { rules } = JSON.parse(readFileSync(file, 'utf8')) as { rules: Record<string, unknown> };
// After the relations, where it is not there yet.
const parts = Object.entries(rules).filter(([key]) => key !== 'battles');
parts.splice(parts.findIndex(([key]) => key === 'relations') + 1, 0, ['battles', battles]);
writeFileSync(file, `${JSON.stringify({ rules: Object.fromEntries(parts) }, null, 2)}\n`);
console.log(`${file}: battles written`);
