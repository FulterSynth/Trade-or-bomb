// Checks database.rules.json against the Firebase emulators. Start them first:
//   npx firebase emulators:start --only auth,database --project demo-kovel
// then run `npm run test:rules`. Nothing here touches the real project.
import { readFileSync } from 'node:fs';

const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const DB = 'http://127.0.0.1:9000';
const NS = 'ns=demo-kovel-default-rtdb';
const CHUNK = 36;
const ZONE_CELLS = 33 * 33;
const zones = (fill = '0', last = '1') => fill.repeat(ZONE_CELLS - 1) + last;
const ADMIN_EMAIL = `p${Buffer.from('fulter').toString('hex')}@players.kovel-game.firebaseapp.com`;

let failures = 0;
const check = (name, ok) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`);
  if (!ok) failures++;
};

async function json(url, init) {
  const res = await fetch(url, init);
  return { status: res.status, body: await res.json().catch(() => null) };
}

async function signUp(email) {
  const { body } = await json(`${AUTH}/accounts:signUp?key=fake`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'secret123', returnSecureToken: true }),
  });
  return { uid: body.localId, token: body.idToken };
}

const write = (user, data) =>
  json(`${DB}/.json?${NS}${user ? `&auth=${user.token}` : ''}`, { method: 'PATCH', body: JSON.stringify(data) });
const read = (user, path) => json(`${DB}/${path}.json?${NS}${user ? `&auth=${user.token}` : ''}`);

/** The update a client sends to found a country with its hall centred on (col, row). */
function founding(user, col, row, over = {}) {
  const cx = Math.floor(col / CHUNK);
  const cy = Math.floor(row / CHUNK);
  const key = over.key ?? `${cx}_${cy}`;
  return {
    [`halls/${key}`]: { uid: user.uid, col, row, cx, cy, at: { '.sv': 'timestamp' }, ...over.hall },
    [`countries/${over.countryUid ?? user.uid}`]: {
      name: 'Країна',
      color: '#3366cc',
      inner: '#99bbee',
      nick: 'player',
      gold: 1000,
      capital: key,
      created: { '.sv': 'timestamp' },
      ...over.country,
    },
  };
}

// Load the rules and start from an empty database.
const rules = readFileSync(new URL('../database.rules.json', import.meta.url), 'utf8');
await fetch(`${DB}/.settings/rules.json?${NS}`, { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: rules });
await fetch(`${DB}/.json?${NS}`, { method: 'DELETE', headers: { Authorization: 'Bearer owner' } });

const stamp = Date.now();
const a = await signUp(`a${stamp}@test.dev`);
const b = await signUp(`b${stamp}@test.dev`);
const c = await signUp(`c${stamp}@test.dev`);
const admin = await signUp(ADMIN_EMAIL).then(async (u) =>
  u.uid
    ? u
    : json(`${AUTH}/accounts:signInWithPassword?key=fake`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: ADMIN_EMAIL, password: 'secret123', returnSecureToken: true }),
      }).then(({ body }) => ({ uid: body.localId, token: body.idToken })),
);

check('A founds a country', (await write(a, founding(a, 1000, 400))).status === 200);
check('A cannot found a second country', (await write(a, founding(a, 5000, 2000))).status !== 200);
check('B cannot take the same chunk', (await write(b, founding(b, 1001, 401))).status !== 200);
check('B cannot settle next door too close', (await write(b, founding(b, 1000 + 30, 400))).status !== 200);
check('B cannot settle diagonally too close', (await write(b, founding(b, 1000 + 23, 400 + 23))).status !== 200);
check('B can settle just far enough away', (await write(b, founding(b, 1000 + 34, 400))).status === 200);
check('C cannot lie about the chunk key', (await write(c, founding(c, 3000, 900, { key: '90_20' }))).status !== 200);
check('C cannot claim a fractional cell', (await write(c, founding(c, 3000.5, 900))).status !== 200);
check('C cannot start with extra gold', (await write(c, founding(c, 3000, 900, { country: { gold: 99999 } }))).status !== 200);
check('C cannot pick a bad colour', (await write(c, founding(c, 3000, 900, { country: { color: 'red' } }))).status !== 200);
check('C cannot pick a bad inner colour', (await write(c, founding(c, 3000, 900, { country: { inner: '#FFF' } }))).status !== 200);
check('C cannot add unknown fields', (await write(c, founding(c, 3000, 900, { hall: { hp: 5 } }))).status !== 200);
check('C cannot found next to the date line', (await write(c, founding(c, 10, 900))).status !== 200);
check('C cannot found a hall without a country', (await write(c, { [`halls/83_25`]: founding(c, 3000, 900)['halls/83_25'] })).status !== 200);
check('C cannot found for someone else', (await write(c, founding(c, 3000, 900, { countryUid: a.uid }))).status !== 200);
check('C cannot found far east past the last chunk column', (await write(c, founding(c, 115200 - 20, 900))).status !== 200);
check('C founds a country near the old grid edge', (await write(c, founding(c, 57600 + 100, 900))).status === 200);
await fetch(`${DB}/.json?${NS}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify({ [`halls/${Math.floor((57600 + 100) / CHUNK)}_25`]: null, [`countries/${c.uid}`]: null }) });
check('C founds a country without an inner colour, as older clients do', (await write(c, founding(c, 3000, 900, { country: { inner: undefined } }))).status === 200);
check('C cannot rename a country afterwards', (await write(c, { [`countries/${c.uid}/name`]: 'Інша' })).status !== 200);
check('C cannot add gold afterwards', (await write(c, { [`countries/${c.uid}/gold`]: 5000 })).status !== 200);
check('C cannot delete A’s hall', (await write(c, { 'halls/27_11': null })).status !== 200);
check('Signed-out visitors cannot read', (await read(null, 'halls')).status !== 200);
check('Players can read the halls', Object.keys((await read(a, 'halls')).body ?? {}).length === 3);
check('A marks zones around their town hall', (await write(a, { [`zones/${a.uid}/27_11`]: zones() })).status === 200);
check('Players can read the zones', typeof (await read(b, 'zones')).body?.[a.uid]?.['27_11'] === 'string');
check('A cannot mark zones around B’s town hall', (await write(a, { [`zones/${a.uid}/28_11`]: zones() })).status !== 200);
check('A cannot mark zones for B', (await write(a, { [`zones/${b.uid}/28_11`]: zones() })).status !== 200);
check('A cannot store zones of the wrong size', (await write(a, { [`zones/${a.uid}/27_11`]: '0101' })).status !== 200);
check('A cannot store an unknown zone', (await write(a, { [`zones/${a.uid}/27_11`]: zones('0', 'l') })).status !== 200);
check('A cannot store a capital letter', (await write(a, { [`zones/${a.uid}/27_11`]: zones('0', 'A') })).status !== 200);
// Planned road ('4'), built road ('3') and homes ('5') at the start of the string, the rest empty.
const roadZones = (plan, built = 0, homes = 0, plots = 0) =>
  '3'.repeat(built) + '4'.repeat(plan) + '5'.repeat(homes) + '1'.repeat(plots) + '0'.repeat(ZONE_CELLS - built - plan - homes - plots);
const zonesOfA = (text) => ({ [`zones/${a.uid}/27_11`]: text });
check('A cannot plan road without paying', (await write(a, zonesOfA(roadZones(5)))).status !== 200);
check('A cannot pay too little for road', (await write(a, { ...zonesOfA(roadZones(5)), [`countries/${a.uid}/gold`]: 996 })).status !== 200);
check('A cannot store built road without builders', (await write(a, { ...zonesOfA(roadZones(0, 5)), [`countries/${a.uid}/gold`]: 995 })).status !== 200);
check('A plans 5 cells of road for 5 gold', (await write(a, { ...zonesOfA(roadZones(5)), [`countries/${a.uid}/gold`]: 995 })).status === 200);
check('A plans 3 more for 3 gold', (await write(a, { ...zonesOfA(roadZones(8)), [`countries/${a.uid}/gold`]: 992 })).status === 200);
check('Builders finish a cell of road, free', (await write(a, zonesOfA(roadZones(7, 1)))).status === 200);
check('Builders finish one cell at a time', (await write(a, zonesOfA(roadZones(5, 3)))).status !== 200);
check('Builders finish another', (await write(a, zonesOfA(roadZones(6, 2)))).status === 200);
check('A marks a residential zone', (await write(a, zonesOfA(roadZones(6, 2, 0, 4)))).status === 200);
check('Builders put up a home', (await write(a, zonesOfA(roadZones(6, 2, 1, 3)))).status === 200);
check('Homes go up one at a time', (await write(a, zonesOfA(roadZones(6, 2, 3, 1)))).status !== 200);
check('A clears road for free', (await write(a, zonesOfA(roadZones(1, 1, 1, 3)))).status === 200);
// Homes of more than one cell, farms and fields, after the road part of the string: `tail` is what follows it.
const withTail = (tail) => roadZones(1, 1, 1, 3).slice(0, 6) + tail + '0'.repeat(ZONE_CELLS - 6 - tail.length);
check('A marks more residential plots', (await write(a, zonesOfA(withTail('1111' + '1111')))).status === 200);
check('Builders put up a 2 × 2 home in one go', (await write(a, zonesOfA(withTail('8999' + '1111')))).status === 200);
check('Two homes do not go up at once', (await write(a, zonesOfA(withTail('8999' + '6956')))).status !== 200);
check('Builders put up a 2 × 1 home', (await write(a, zonesOfA(withTail('8999' + '6911')))).status === 200);
check('No home of five cells', (await write(a, zonesOfA(withTail('8999' + '6999' + '99')))).status !== 200);
check('A plans a farm, free', (await write(a, zonesOfA(withTail('8999' + '6911' + 'biiiii')))).status === 200);
check('Gold is unchanged by the farm', (await read(a, `countries/${a.uid}/gold`)).body === 992);
check('Builders finish the farm', (await write(a, zonesOfA(withTail('8999' + '6911' + 'diiiii')))).status === 200);
check('A puts a worker on the farm', (await write(a, zonesOfA(withTail('8999' + '6911' + 'fiiiii')))).status === 200);
check('A plans a second farm', (await write(a, zonesOfA(withTail('8999' + '6911' + 'fiiiii' + 'aiiiii')))).status === 200);
check('Two farms are not finished in one go', (await write(a, zonesOfA(withTail('8999' + '6911' + 'fiiiii' + 'ciiiii' + 'ciiiii')))).status !== 200);
check('A marks fields by the farm', (await write(a, zonesOfA(withTail('8999' + '6911' + 'fiiiii' + 'aiiiii' + 'gggggg')))).status === 200);
check('The worker sows a field', (await write(a, zonesOfA(withTail('8999' + '6911' + 'fiiiii' + 'aiiiii' + 'hggggg')))).status === 200);
check('Fields are sown one at a time', (await write(a, zonesOfA(withTail('8999' + '6911' + 'fiiiii' + 'aiiiii' + 'hhhggg')))).status !== 200);
check('A takes the worker off the farm', (await write(a, zonesOfA(withTail('8999' + '6911' + 'diiiii' + 'aiiiii' + 'hggggg')))).status === 200);
check('A clears a home and the fields', (await write(a, zonesOfA(withTail('1111' + '6911' + 'diiiii' + 'aiiiii' + '000000')))).status === 200);
// Sawmills, felled trees and slots.
const forestOfA = (text) => ({ [`forest/${a.uid}/27_11`]: text });
const felledText = (digits) => digits + '0'.repeat(ZONE_CELLS - digits.length);
check('No trees are felled without a sawmill', (await write(a, forestOfA(felledText('1')))).status !== 200);
check('A plans a sawmill, free', (await write(a, zonesOfA(withTail('1111' + '6911' + 'diiiii' + 'aiiiii' + 'jiii')))).status === 200);
check('No trees are felled by a sawmill still to be built', (await write(a, forestOfA(felledText('1')))).status !== 200);
check('A sawmill is not built together with a farm', (await write(a, zonesOfA(withTail('1111' + '6911' + 'diiiii' + 'ciiiii' + 'kiii')))).status !== 200);
check('Builders finish the sawmill', (await write(a, zonesOfA(withTail('1111' + '6911' + 'diiiii' + 'aiiiii' + 'kiii')))).status === 200);
check('C cannot start with a built sawmill', (await write(c, { [`zones/${c.uid}/83_25`]: zones('0', 'k') })).status !== 200);
check('A worker fells a tree', (await write(a, forestOfA(felledText('1')))).status === 200);
check('Players can read the felled trees', typeof (await read(b, 'forest')).body?.[a.uid]?.['27_11'] === 'string');
check('Another tree on the same cell', (await write(a, forestOfA(felledText('2')))).status === 200);
check('Trees are felled one at a time', (await write(a, forestOfA(felledText('22')))).status !== 200);
check('Felled trees do not come back', (await write(a, forestOfA(felledText('1')))).status !== 200);
check('A tree on another cell', (await write(a, forestOfA(felledText('21')))).status === 200);
check('No more than four trees a cell', (await write(a, forestOfA(felledText('51')))).status !== 200);
check('Felled trees are a string of the square', (await write(a, forestOfA('21'))).status !== 200);
check('B cannot fell A’s trees', (await write(b, forestOfA(felledText('31')))).status !== 200);
check('B cannot fell trees without a sawmill of their own', (await write(b, { [`forest/${b.uid}/28_11`]: felledText('1') })).status !== 200);
const slotOfA = (anchor, n) => ({ [`staff/${a.uid}/27_11/a${anchor}`]: n });
check('A wants two workers at the farm', (await write(a, slotOfA(1062, 2))).status === 200);
check('Players can read the slots', (await read(b, `staff/${a.uid}/27_11/a1062`)).body === 2);
check('A wants none at a farm', (await write(a, slotOfA(1062, 0))).status === 200);
check('At most three workers a building', (await write(a, slotOfA(1062, 4))).status !== 200);
check('Workers are whole people', (await write(a, slotOfA(1062, 1.5))).status !== 200);
check('Slots are by a cell of the square', (await write(a, slotOfA(5000, 1))).status !== 200);
check('Slots are numbers', (await write(a, slotOfA(1062, 'two'))).status !== 200);
check('A clears a slot', (await write(a, slotOfA(1062, null))).status === 200);
check('B cannot set A’s slots', (await write(b, slotOfA(1060, 1))).status !== 200);
check('B cannot set slots around A’s hall', (await write(b, { [`staff/${b.uid}/27_11/a1060`]: 1 })).status !== 200);
check('C cannot start with sown fields', (await write(c, { [`zones/${c.uid}/83_25`]: zones('0', 'h') })).status !== 200);
check('C cannot start with a built farm', (await write(c, { [`zones/${c.uid}/83_25`]: zones('0', 'c') })).status !== 200);
check('C cannot start with a home', (await write(c, { [`zones/${c.uid}/83_25`]: zones('0', '8') })).status !== 200);
check('C can start with a planned farm and fields', (await write(c, { [`zones/${c.uid}/83_25`]: 'aiiiiigg' + '0'.repeat(ZONE_CELLS - 8) })).status === 200);
check('A cannot add gold', (await write(a, { [`countries/${a.uid}/gold`]: 2000 })).status !== 200);
check('A cannot touch B’s gold', (await write(a, { [`countries/${b.uid}/gold`]: 10 })).status !== 200);
check('Gold is 992 after the roads', (await read(a, `countries/${a.uid}/gold`)).body === 992);
check('A sets jobs', (await write(a, { [`countries/${a.uid}/jobs`]: { transport: 1, build: 2, work: 0 } })).status === 200);
check('A cannot set fractional jobs', (await write(a, { [`countries/${a.uid}/jobs`]: { transport: 1.5, build: 2, work: 0 } })).status !== 200);
check('A cannot set unknown jobs', (await write(a, { [`countries/${a.uid}/jobs`]: { transport: 1, build: 2, work: 0, spy: 1 } })).status !== 200);
check('A cannot set B’s jobs', (await write(a, { [`countries/${b.uid}/jobs`]: { transport: 1, build: 0, work: 0 } })).status !== 200);
check('A clears their zones', (await write(a, { [`zones/${a.uid}/27_11`]: null })).status === 200);
check('B marks zones too', (await write(b, { [`zones/${b.uid}/28_11`]: zones('2', '1') })).status === 200);
check('A cannot clear B’s zones', (await write(a, { [`zones/${b.uid}/28_11`]: null })).status !== 200);
check('Signed-out visitors cannot read the zones', (await read(null, 'zones')).status !== 200);
check('A sets a slot again before the wipe', (await write(a, slotOfA(1062, 1))).status === 200);
check('A player cannot wipe the map', (await write(b, { halls: null, countries: null, zones: null, forest: null, staff: null })).status !== 200);
check('A player cannot wipe the felled trees', (await write(b, { forest: null })).status !== 200);
check('The admin wipes the map', (await write(admin, { halls: null, countries: null, zones: null, forest: null, staff: null })).status === 200);
check('Felled trees and slots are gone too', (await read(a, 'forest')).body === null && (await read(a, 'staff')).body === null);
check(
  'The map is empty after the wipe',
  (await read(a, 'halls')).body === null && (await read(a, 'countries')).body === null && (await read(a, 'zones')).body === null,
);
check('A can found again after the wipe', (await write(a, founding(a, 1000, 400))).status === 200);

console.log(failures ? `\n${failures} rule checks failed` : '\nAll rule checks passed');
process.exit(failures ? 1 : 0);
