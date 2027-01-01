// Puts the purses of cities (see src/purse.ts) into the database rules,
// everything else as it is: database.rules.json, or the file named, such as
// a copy of the rules now published:
//   npx tsx scripts/purse-rules.ts [file] [from]
// `from`: since when things and people have to be paid for (a time such as
// 2027-01-01T12:00Z), so that pages still open on the old game can go on
// till they have loaded the new one.
import { readFileSync, writeFileSync } from 'node:fs';
import { LOW, OLD_KINDS, RUN } from '../src/items';
import { FOLK_BRIM, FOLK_HOUR, MORE_PEOPLE, SMALL_PILE, THINGS_BRIM, THINGS_HOUR } from '../src/purse';

const file = process.argv[2] ?? 'database.rules.json';
const from = Date.parse(process.argv[3] ?? '2027-01-01T00:00Z');
if (!Number.isFinite(from)) throw new Error('When from?');
const all = JSON.parse(readFileSync(file, 'utf8')) as { rules: Record<string, any> };

/** How often a character comes up in a string (replace() replaces them all). */
const count = (s: string, c: string) => `(${s}.length-${s}.replace('${c}','').length)`;
/** weightOf in src/purse.ts. Small letters are whatever is neither a digit, a dash nor a capital; one goes with each digit. */
function weight(s: string): string {
  const digits = Array.from({ length: 9 }, (_, k) => k + 1);
  const capitals = Array.from({ length: OLD_KINDS * (RUN - LOW) }, (_, k) => k);
  return [
    `${SMALL_PILE}*(${s}.length-${count(s, '0')}-${count(s, '-')})`,
    ...digits.map((d) => `${d - 2 * SMALL_PILE}*${count(s, String(d))}`),
    ...capitals.map((k) => `${LOW + 1 + (k % (RUN - LOW)) - SMALL_PILE}*${count(s, String.fromCharCode(65 + k))}`),
  ].join('+');
}
const people = (s: string) => count(s, '.');

const was = (node: string) => `root.child('${node}/'+$uid+'/'+$hall)`;
/** The same after the write: newData is most/<uid>/<hall>/<purse>/w. */
const is = (node: string) => `newData.parent().parent().parent().parent().parent().child('${node}/'+$uid+'/'+$hall)`;
const sum = (snap: string, of: (s: string) => string) => `(${snap}.exists()?(${of(`${snap}.val()`)}):0)`;
/** Since when a city with no purse yet has been filling it. */
const since = `(${was('clock')}.exists()?${was('clock')}.val():root.child('halls/'+$hall+'/at').val())`;

function purse(node: 'items' | 'folk', of: (s: string) => string, brim: number, hour: number) {
  const filled = `(data.exists()?data.val():${brim})+(now-(data.exists()?data.parent().child('t').val():${since}))*${hour}/3600000*(${sum(was('folk'), people)}+${MORE_PEOPLE})`;
  return {
    '.validate': "newData.hasChildren(['w','t'])",
    w: { '.validate': `newData.isNumber() && newData.val() >= 0 && newData.val() <= ${brim} && newData.val() <= ${filled}-${sum(is(node), of)}+${sum(was(node), of)}` },
    t: { '.validate': 'newData.val() === now' },
    $other: { '.validate': false },
  };
}

const { items, folk } = all.rules;
for (const [node, rules, key] of [['items', items, 'i'], ['folk', folk, 'f']] as const) {
  const at = rules?.$uid?.$hall;
  if (typeof at?.['.validate'] !== 'string') throw new Error(`No rules of ${node} in ${file}`);
  // Taken out first, if they are there already.
  const old = at['.validate'].replace(/ && \(now < \d+ \|\| newData\.parent\(\)[^)]*\).*$/, '');
  at['.validate'] = `${old} && (now < ${from} || newData.parent().parent().parent().child('most/' + $uid + '/' + $hall + '/${key}/t').val() === now)`;
}
all.rules.most = {
  '.read': 'auth != null',
  '.write': all.rules.zones['.write'],
  $uid: {
    $hall: {
      '.write': `${items.$uid.$hall['.write']} && newData.exists()`,
      i: purse('items', weight, THINGS_BRIM, THINGS_HOUR),
      f: purse('folk', people, FOLK_BRIM, FOLK_HOUR),
      $other: { '.validate': false },
    },
  },
};
writeFileSync(file, `${JSON.stringify(all, null, 2)}\n`);
console.log(`The purses are in ${file}, asked for from ${new Date(from).toISOString()}`);
