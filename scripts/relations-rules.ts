// Puts the rules of relations between countries (see src/relations.ts) into
// the database rules, everything else as it is: database.rules.json, or the
// file named, such as a copy of the rules now published:
//   npx tsx scripts/relations-rules.ts [file]
import { readFileSync, writeFileSync } from 'node:fs';
import { ADMIN_NICK } from '../src/config';
import { nickToEmail } from '../src/nick';
import { ALLIED, ALLY, DECLARED, END_WAR, LEFT_ALLIANCE, MADE_ALLIANCE, MADE_PEACE, PEACE, REFUSED_ALLIANCE, REFUSED_PEACE, WAR } from '../src/relations';

const admin = `auth != null && auth.token.email === '${nickToEmail(ADMIN_NICK)}'`;

/** A player has no living country: none, or its capital fell into ruins (or is no hall of theirs any more). */
function noLivingCountry(uid: string): string {
  const capital = `root.child('countries/' + ${uid} + '/capital').val()`;
  return `(!root.child('countries/' + ${uid}).exists() || root.child('halls/' + ${capital} + '/fell').exists() || root.child('halls/' + ${capital} + '/uid').val() !== ${uid})`;
}

// Relations of two players, relations/$a/$b with $a the smaller uid (see src/relations.ts).
const founded = (uid: string) => `root.child('countries/' + ${uid} + '/created').val()`;
/** The record stored is about the two countries that stand now. */
const related = `(data.exists() && data.child('at').val() >= ${founded('$a')} && data.child('at').val() >= ${founded('$b')})`;
const stateWas = (s: number) => `data.child('s').val() === ${s}`;
const kept = (...fields: string[]) => fields.map((f) => `newData.child('${f}').val() === data.child('${f}').val()`).join(' && ');
/** A new state, brought about by the player now, with nothing offered any more. */
const turned = (s: number) => `newData.child('s').val() === ${s} && newData.child('by').val() === auth.uid && newData.child('at').val() === now && !newData.child('o').exists()`;
const offering = (o: number) => `newData.child('o').val() === ${o} && newData.child('u').val() === auth.uid && newData.child('t').val() === now`;
const offeredMe = (o: number) => `data.child('o').val() === ${o} && data.child('u').val() !== auth.uid`;
/** War is declared (but not on an ally). */
const declares = turned(WAR);
const unchanged = kept('s', 'by', 'at');
/** All that may happen to a relation, whoever of the two does it. */
const relationSteps = [
  `${stateWas(PEACE)} && ${declares}`,
  // Peace is offered in a war, an alliance in peace, unless the other side has offered it already.
  `!data.child('o').exists() && ${unchanged} && ((${stateWas(WAR)} && ${offering(END_WAR)}) || (${stateWas(PEACE)} && ${offering(ALLY)}))`,
  // The other side agrees.
  `${stateWas(WAR)} && ${offeredMe(END_WAR)} && ${turned(PEACE)}`,
  `${stateWas(PEACE)} && ${offeredMe(ALLY)} && ${turned(ALLIED)}`,
  // An offer is refused, or taken back.
  `data.child('o').exists() && !newData.child('o').exists() && ${unchanged}`,
  // An alliance is left.
  `${stateWas(ALLIED)} && ${turned(PEACE)}`,
];
/** Of two countries that were nothing to one another yet. */
const firstSteps = [declares, `newData.child('s').val() === ${PEACE} && newData.child('by').val() === auth.uid && newData.child('at').val() === now && ${offering(ALLY)}`];
const anyOf = (steps: string[]) => `(${steps.map((step) => `(${step})`).join(' || ')})`;
const relationWrite = [
  'auth != null',
  '(auth.uid === $a || auth.uid === $b)',
  '$a < $b',
  'newData.exists()',
  `!${noLivingCountry('$a')}`,
  `!${noLivingCountry('$b')}`,
  `(${related} ? ${anyOf(relationSteps)} : ${anyOf(firstSteps)})`,
].join(' && ');
/** News says what the write it comes with did. */
const relationNews = [
  [DECLARED, WAR, true],
  [MADE_PEACE, PEACE, true],
  [MADE_ALLIANCE, ALLIED, true],
  [LEFT_ALLIANCE, PEACE, true],
  [REFUSED_PEACE, WAR, false],
  [REFUSED_ALLIANCE, PEACE, false],
]
  .map(([d, s, turns]) => `(newData.child('d').val() === ${d} && newData.parent().parent().child('s').val() === ${s}${turns ? " && newData.parent().parent().child('at').val() === now" : ''})`)
  .join(' || ');

// relations/<uid>/<uid>: what two players' countries are to one another,
// the smaller uid first: war, alliance or peace (s), by whom and since
// when, what one offers the other (o, u, t), and news for both logs (n).
// Only the steps above lead from one to another.
const relations = {
  '.read': 'auth != null',
  '.write': `${admin} && !newData.exists()`,
  $a: {
    $b: {
      '.write': relationWrite,
      '.validate': "newData.hasChildren(['s', 'by', 'at'])",
      s: { '.validate': 'newData.isNumber()' },
      by: { '.validate': 'newData.isString()' },
      at: { '.validate': 'newData.isNumber()' },
      o: { '.validate': "newData.isNumber() && newData.parent().hasChildren(['u', 't'])" },
      u: { '.validate': 'newData.isString()' },
      t: { '.validate': 'newData.isNumber()' },
      n: {
        $slot: {
          '.validate': `$slot.matches(/^[0-9a-f]$/) && newData.hasChildren(['d', 'u', 't']) && newData.child('u').val() === auth.uid && newData.child('t').val() === now && (${relationNews})`,
          d: { '.validate': true },
          u: { '.validate': true },
          t: { '.validate': true },
          $other: { '.validate': false },
        },
      },
      $other: { '.validate': false },
    },
  },
};

const file = process.argv[2] ?? 'database.rules.json';
const { rules } = JSON.parse(readFileSync(file, 'utf8')) as { rules: Record<string, unknown> };
// After the raids, where it is not there yet.
const parts = Object.entries(rules).filter(([key]) => key !== 'relations');
parts.splice(parts.findIndex(([key]) => key === 'raids') + 1, 0, ['relations', relations]);
writeFileSync(file, `${JSON.stringify({ rules: Object.fromEntries(parts) }, null, 2)}\n`);
console.log(`${file}: relations written`);
