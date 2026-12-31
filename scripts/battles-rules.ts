// Puts the rules of armies and battles (see src/war.ts) into the database
// rules, everything else as it is: database.rules.json, or the file named,
// such as a copy of the rules now published:
//   npx tsx scripts/battles-rules.ts [file]
import { readFileSync, writeFileSync } from 'node:fs';
import { GROUND_CHARS } from '../src/battle';
import { ADMIN_NICK } from '../src/config';
import { nickToEmail } from '../src/nick';
import { ALLIED, WAR, WAR_DELAY } from '../src/relations';
import { AID, ATTACK, BATTLE_SHOWN, GENERAL_POST, MARCH_LEAST, MARCH_MOST, MOVE, RISING } from '../src/war';

const admin = `auth != null && auth.token.email === '${nickToEmail(ADMIN_NICK)}'`;
/** The writer's page runs the country of a hall: its player (unless it was annexed), whoever took it in war (see captures-rules.ts), or whoever holds it while they are away. */
const runs = (hall: string) => `((root.child('halls/' + ${hall} + '/uid').val() === auth.uid && root.child('captures/' + ${hall} + '/k').val() !== 2) || root.child('captures/' + ${hall} + '/w').val() === auth.uid || (root.child('host/' + ${hall} + '/uid').val() === auth.uid && root.child('host/' + ${hall} + '/until').val() > now))`;
const [u, v, f, h] = ['u', 'v', 'f', 'h'].map((k) => `newData.child('${k}').val()`);
const created = (uid: string) => `root.child('countries/' + ${uid} + '/created').val()`;
/** The two countries of today are at war, begun by now (the smaller uid first). */
const warOf = (a: string, b: string) => {
  const at = `root.child('relations/' + ${a} + '/' + ${b} + '/at').val()`;
  return `root.child('relations/' + ${a} + '/' + ${b} + '/s').val() === ${WAR} && ${at} + ${WAR_DELAY} <= newData.child('s').val() && ${at} >= ${created(a)} && ${at} >= ${created(b)}`;
};
const later = ['c', 'd', 'p', 'g', 'e', 'ra', 'rd', 'rb', 'o', 'rc', 'rg', 'rl', 'z'];
/** Whose word counts for a city: the player who took it in war, or else its own. */
const side = (hall: string) => `(root.child('captures/' + ${hall} + '/w').exists() ? root.child('captures/' + ${hall} + '/w').val() : root.child('halls/' + ${hall} + '/uid').val())`;
const k = "newData.child('k')";
const war = [
  `!${k}.exists()`,
  `${u} !== ${v}`,
  `(${u} < ${v} ? (${warOf(u, v)}) : (${warOf(v, u)}))`,
].join(' && ');
/** Soldiers go to another city of their side, to stay there. */
const moves = `${k}.val() === ${MOVE} && ${u} === ${v} && ${f} !== ${h}`;
/** Soldiers go to a city of an ally, to stay there. */
const allies = (a: string, b: string) => `root.child('relations/' + ${a} + '/' + ${b} + '/s').val() === ${ALLIED} && root.child('relations/' + ${a} + '/' + ${b} + '/at').val() >= ${created(a)} && root.child('relations/' + ${a} + '/' + ${b} + '/at').val() >= ${created(b)}`;
const aids = `${k}.val() === ${AID} && ${u} !== ${v} && (${u} < ${v} ? (${allies(u, v)}) : (${allies(v, u)}))`;
/** A general told to attack goes against a city in the time nobody had the game open too: neither country was lived in since. */
const quiet = (hall: string) => {
  const clock = `root.child('clock/' + root.child('halls/' + ${hall} + '/uid').val() + '/' + ${hall})`;
  return `(!${clock}.exists() || ${clock}.val() <= newData.child('s').val())`;
};
const past = `(!${k}.exists() && newData.child('s').isNumber() && newData.child('s').val() < now && newData.child('s').val() + ${BATTLE_SHOWN} > now && root.child('staff/' + root.child('halls/' + ${f} + '/uid').val() + '/' + ${f} + '/a${GENERAL_POST}').val() === ${ATTACK} && ${quiet(f)} && ${quiet(h)})`;
/** A satellite's people rise in it, as its capture says too. */
const rises = `${k}.val() === ${RISING} && ${f} === ${h} && ${u} === root.child('halls/' + ${h} + '/uid').val() && ${u} !== ${v} && newData.parent().parent().child('captures/' + ${h} + '/up').val() === $id`;

/** An army sets out from a hall the writer runs: against a city of a country at war with it, to another of its own, or against those who hold its own. */
const setsOut = [
  '!data.exists()',
  runs(f),
  `${side(h)} === ${v}`,
  `!root.child('halls/' + ${h} + '/fell').exists()`,
  `(newData.child('s').val() === now || ${past})`,
  `((${side(f)} === ${u} && ((${war}) || (${moves}) || (${aids}))) || (${rises}))`,
  ...later.map((k) => `!newData.child('${k}').exists()`),
].join(' && ');
/** It goes on, or is forgotten long after. */
const goesOn = `data.exists() && (newData.exists() || data.child('s').val() + ${BATTLE_SHOWN} < now) && (${runs("data.child('f').val()")} || ${runs("data.child('h').val()")} || (!newData.exists() && (data.child('u').val() === auth.uid || data.child('v').val() === auth.uid)))`;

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
    '.write': `auth != null && ((${setsOut}) || (${goesOn}))`,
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
    k: { '.validate': `(newData.val() === ${MOVE} || newData.val() === ${RISING} || newData.val() === ${AID}) && ${same}` },
    // Which armies staying there defended it too, and how many of each.
    o: { '.validate': `newData.isString() && newData.val().length <= 2000 && newData.val().matches(/^[A-Za-z0-9_-]+:[0-9]{1,3}(;[A-Za-z0-9_-]+:[0-9]{1,3})*$/) && ${met}` },
    // The city is theirs (see captures-rules.ts), and they stay there; till then.
    rc: { '.validate': `newData.val() === true && (data.exists() || newData.parent().parent().parent().child('captures/' + ${up}.child('h').val() + '/b').val() === $id)` },
    z: { '.validate': `newData.isNumber() && (newData.val() === data.val() || (!data.exists() && newData.val() === now))` },
    rg: { $army: { '.write': `auth != null && newData.val() === true && ${runs("root.child('battles/' + $army + '/f').val()")}`, '.validate': 'newData.val() === true' } },
    ra: { '.validate': by('f') },
    rd: { '.validate': by('h') },
    rb: { '.validate': by('f') },
    rl: { '.validate': by('h') },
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
