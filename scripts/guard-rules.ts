// Puts the guard of countries whose player is away into the database rules,
// everything else as it is: database.rules.json, or the file named, such as
// a copy of the rules now published:
//   npx tsx scripts/guard-rules.ts [file]
//
// Whoever looks at a country while its player is away runs it (host/<hall>),
// so they write what its people do. They cannot wipe it, though: its land,
// people, meals, felled trees, mined stone and clock are never taken away by
// them, and of the cells its player had marked or built on (kept/<uid>/<hall>,
// which only the player writes) at least half stay, however often they write.
import { readFileSync, writeFileSync } from 'node:fs';
import { ZONE_CELLS } from '../src/zones';

/** Whose the city is now: its founder's, or whoever captured it (see captures-rules.ts). */
const holder = "((auth.uid === $uid && root.child('captures/' + $hall + '/k').val() !== 2) || root.child('captures/' + $hall + '/w').val() === auth.uid)";
const fell = "root.child('halls/' + $hall + '/fell').exists()";
const guard = (more = '') => ` && (${holder} || ${fell} || (newData.exists()${more}))`;
/** Cells with anything on them, against what the player left. */
const halfStays = " && (!root.child('kept/' + $uid + '/' + $hall).exists() || newData.val().replace('0', '').length * 2 >= root.child('kept/' + $uid + '/' + $hall).val())";

const file = process.argv[2] ?? 'database.rules.json';
const all = JSON.parse(readFileSync(file, 'utf8')) as { rules: Record<string, any> };
for (const node of ['zones', 'folk', 'meals', 'forest', 'stone', 'clock']) {
  const at = all.rules[node]?.$uid?.$hall;
  if (typeof at?.['.write'] !== 'string') throw new Error(`No rules of ${node} in ${file}`);
  if (!at['.write'].includes("captures/' + $hall")) throw new Error(`The rules of ${node} in ${file} know no captures yet: run captures-rules.ts first`);
  const added = guard(node === 'zones' ? halfStays : '');
  if (!at['.write'].endsWith(added)) at['.write'] += added;
}
all.rules.kept = {
  '.write': all.rules.zones['.write'],
  $uid: {
    $hall: {
      '.write': `auth != null && ${holder} && root.child('halls/' + $hall + '/uid').val() === $uid && (!newData.exists() || !${fell})`,
      '.validate': `newData.isNumber() && newData.val() % 1 === 0 && newData.val() >= 0 && newData.val() <= ${ZONE_CELLS}`,
    },
  },
};
writeFileSync(file, `${JSON.stringify(all, null, 2)}\n`);
console.log(`The guard of countries is in ${file}`);
