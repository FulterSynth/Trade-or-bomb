// Checks database.rules.json against the Firebase emulators. Start them first:
//   npx firebase emulators:start --only auth,database --project demo-kovel
// then run `npm run test:rules`. Nothing here touches the real project.
import { readFileSync } from 'node:fs';

const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const DB = 'http://127.0.0.1:9000';
const NS = 'ns=demo-kovel-default-rtdb';
const CHUNK = 36;
const ZONE_CELLS = 33 * 33;
// After this long without its owner's browser working on it nobody can be alive in a country (src/ruins.ts ABANDONED_AFTER, in milliseconds).
const ABANDONED_MS = 893_520_000;
const WAY_CELLS = 65 * 65;
const CHUNK_CELLS = 36 * 36;
// The hall's square, then the cells past its border where its people walk (see src/gather.ts).
const WAY_R2 = Math.floor((Math.sqrt(16 * 16 + 16) + 16) ** 2);
let OUT_CELLS = 0;
for (let dr = -32; dr <= 32; dr++) for (let dc = -32; dc <= 32; dc++) if (dc * dc + dr * dr > 16 * 16 + 16 && dc * dc + dr * dr <= WAY_R2) OUT_CELLS++;
const REACH_CELLS = ZONE_CELLS + OUT_CELLS;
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
      capital: key,
      created: { '.sv': 'timestamp' },
      ...over.country,
    },
  };
}

// Load the rules and start from an empty database.
const rules = readFileSync(new URL('../database.rules.json', import.meta.url), 'utf8');
const publish = (text) => fetch(`${DB}/.settings/rules.json?${NS}`, { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: text });
// Nothing has to be paid for yet (see purse-rules.ts): the purses are checked at the end, by the rules as they are.
await publish(rules.replace(/now < \d{13}/g, 'now < 9999999999999'));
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
check('Nobody founds a city with a name too short', (await write(b, founding(b, 1018, 400, { hall: { city: 'К' } }))).status !== 200);
check('A cannot found a second country', (await write(a, founding(a, 5000, 2000))).status !== 200);
check('B cannot take the same chunk', (await write(b, founding(b, 1001, 401))).status !== 200);
check('B cannot put a town hall on A’s land', (await write(b, founding(b, 1000 + 17, 400))).status !== 200);
check('B cannot put it diagonally on A’s land', (await write(b, founding(b, 1000 + 12, 400 + 12))).status !== 200);
check('B can settle right up against A, the territories touching', (await write(b, founding(b, 1000 + 18, 400, { hall: { city: 'Берегове' } }))).status === 200 && (await read(b, 'halls/28_11/city')).body === 'Берегове');
check('C cannot lie about the chunk key', (await write(c, founding(c, 3000, 900, { key: '90_20' }))).status !== 200);
check('C cannot claim a fractional cell', (await write(c, founding(c, 3000.5, 900))).status !== 200);
check('C cannot found with gold, which left the game', (await write(c, founding(c, 3000, 900, { country: { gold: 1000 } }))).status !== 200);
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
check('C names their city, founded before cities had names', (await write(c, { 'halls/83_25/city': 'Стародуб' })).status === 200);
check('C cannot rename a city afterwards', (await write(c, { 'halls/83_25/city': 'Новодуб' })).status !== 200);
check('C cannot name A’s city', (await write(c, { 'halls/27_11/city': 'Чуже' })).status !== 200);
check('A cannot give a city a name too short or too long', (await write(a, { 'halls/27_11/city': 'К' })).status !== 200 && (await write(a, { 'halls/27_11/city': 'К'.repeat(25) })).status !== 200);
check('Players see that city names are kept', (await read(a, 'features/cities')).status === 200);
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
check('A cannot store an unknown zone', (await write(a, { [`zones/${a.uid}/27_11`]: zones('0', '-') })).status !== 200);
check('A cannot store a character past the known zones', (await write(a, { [`zones/${a.uid}/27_11`]: zones('0', 'ö') })).status !== 200);
// Working buildings of any size: their anchors up to 'Z' and then '_~+=!#$%&()*,.:;<>?@' (see WORK_ANCHOR in src/zones.ts).
check('A stores a mill or bakery of any size', (await write(a, { [`zones/${a.uid}/27_11`]: zones('0', 'M') + '' })).status === 200 && (await write(a, { [`zones/${a.uid}/27_11`]: zones('0', '=') })).status === 200);
check('A stores a farm or a fishing pier of any size', (await write(a, { [`zones/${a.uid}/27_11`]: '0'.repeat(ZONE_CELLS - 16) + '!#$%&()*,.:;<>?@' })).status === 200);
check('A marks the cells of a mill that hold its flour', (await write(a, { [`stores/${a.uid}/27_11/w/a40`]: 6 })).status === 200);
check('A cannot mark more cells than a 3 × 3 has', (await write(a, { [`stores/${a.uid}/27_11/w/a40`]: 512 })).status !== 200);
check('Store cells are kept by a building’s cell', (await write(a, { [`stores/${a.uid}/27_11/w/b40`]: 6 })).status !== 200);
check('Players see that mills and bakeries of any size are kept', (await read(a, 'features/works')).status === 200);
// Ovens in bakeries of any size: their cells (stores/.../o) and a baker at each, up to nine workers.
check('A marks the ovens of a bakery', (await write(a, { [`stores/${a.uid}/27_11/o/a40`]: 5 })).status === 200);
check('A cannot mark more ovens than a 3 × 3 has', (await write(a, { [`stores/${a.uid}/27_11/o/a40`]: 512 })).status !== 200);
check('Players see that ovens are kept', (await read(a, 'features/ovens')).status === 200);
check('A moves the door of a workplace along its wall', (await write(a, { [`stores/${a.uid}/27_11/d/a40`]: 4 })).status === 200);
check('A cannot put a door past a 3-cell wall', (await write(a, { [`stores/${a.uid}/27_11/d/a40`]: 6 })).status !== 200);
check('A cannot put a door half way into a cell', (await write(a, { [`stores/${a.uid}/27_11/d/a40`]: 2.5 })).status !== 200);
check('Players see that doors off the middle are kept', (await read(a, 'features/doors')).status === 200);
// Running someone else's country while its owner is away (host/<hall key>).
const hostOf = (user, until = Date.now() + 20_000) => ({ 'host/27_11': { uid: user.uid, until } });
check('B cannot store A’s zones without running A’s country', (await write(b, { [`zones/${a.uid}/27_11`]: zones() })).status !== 200);
check('A takes on running their own country', (await write(a, hostOf(a))).status === 200);
check('B cannot take it on while A runs it', (await write(b, hostOf(b))).status !== 200);
check('A lets it go (their time is up)', (await write(a, hostOf(a, Date.now() - 1000))).status === 200);
check('B cannot hold it for long', (await write(b, hostOf(b, Date.now() + 120_000))).status !== 200);
check('B cannot take it on for someone else', (await write(b, { 'host/27_11': { uid: c.uid, until: Date.now() + 20_000 } })).status !== 200);
check('B takes on A’s country while A is away', (await write(b, hostOf(b))).status === 200);
check('C cannot take it from B meanwhile', (await write(c, hostOf(c))).status !== 200);
check('B stores A’s zones while running it', (await write(b, { [`zones/${a.uid}/27_11`]: zones() })).status === 200);
check('B cannot store them as their own', (await write(b, { [`zones/${b.uid}/27_11`]: zones() })).status !== 200);
// B may run A's country, but not wipe it (see guard-rules.ts).
const land = (n) => '3'.repeat(n) + '0'.repeat(ZONE_CELLS - n);
check('A tells how much stands there', (await write(a, { [`zones/${a.uid}/27_11`]: land(100), [`kept/${a.uid}/27_11`]: 100 })).status === 200);
check('B cannot tell that for A', (await write(b, { [`kept/${a.uid}/27_11`]: 0 })).status !== 200 && (await write(b, { [`kept/${a.uid}/27_11`]: null })).status !== 200);
for (const node of ['zones', 'folk', 'meals', 'forest', 'stone', 'clock']) check(`B cannot wipe A’s ${node}`, (await write(b, { [`${node}/${a.uid}/27_11`]: null })).status !== 200);
check('B may change half of what stands there, and no more, however often', (await write(b, { [`zones/${a.uid}/27_11`]: land(50) })).status === 200 && (await write(b, { [`zones/${a.uid}/27_11`]: land(49) })).status !== 200);
check('B can build there', (await write(b, { [`zones/${a.uid}/27_11`]: land(120) })).status === 200);
check('A may wipe what is theirs', (await write(a, { [`zones/${a.uid}/27_11`]: null, [`kept/${a.uid}/27_11`]: null })).status === 200);
check('A cannot tell more cells than there are', (await write(a, { [`kept/${a.uid}/27_11`]: REACH_CELLS + 1 })).status !== 200);
check('A comes back and takes it on again', (await write(a, hostOf(a))).status === 200);
check('B can no longer store A’s zones', (await write(b, { [`zones/${a.uid}/27_11`]: zones() })).status !== 200);
check('Nobody runs a hall that is not there', (await write(b, { 'host/99_99': { uid: b.uid, until: Date.now() + 20_000 } })).status !== 200);
// Raids: B steals from a cell of A's country (raids/<hall>/<uid>), A's runner hands things over (loot/<uid>/<id>).
const raidOfB = (over = {}) => ({ [`raids/27_11/${b.uid}`]: { c: 100, h: '28_11', at: { '.sv': 'timestamp' }, ...over } });
check('B starts a raid on A’s cell', (await write(b, raidOfB())).status === 200);
check('B cannot raid for C', (await write(b, { [`raids/27_11/${c.uid}`]: { c: 100, h: '83_25', at: { '.sv': 'timestamp' } } })).status !== 200);
check('B cannot raid from a hall that is not theirs', (await write(b, raidOfB({ h: '83_25' }))).status !== 200);
check('A cannot raid their own country', (await write(a, { [`raids/27_11/${a.uid}`]: { c: 1, h: '27_11', at: { '.sv': 'timestamp' } } })).status !== 200);
check('B cannot raid past the square', (await write(b, raidOfB({ c: REACH_CELLS }))).status !== 200);
check('A’s browser hands a thing to B', (await write(a, { [`loot/${b.uid}/x1`]: { k: 1, f: '27_11' }, [`raids/27_11/${b.uid}/t`]: { '.sv': 'timestamp' } })).status === 200);
check('C cannot hand B things from A’s country', (await write(c, { [`loot/${b.uid}/x2`]: { k: 1, f: '27_11' } })).status !== 200);
check('B cannot give themselves things', (await write(b, { [`loot/${b.uid}/x3`]: { k: 1, f: '27_11' } })).status !== 200);
check('A cannot change the raided cell', (await write(a, { [`raids/27_11/${b.uid}/c`]: 5 })).status !== 200);
check('B takes the thing away', (await write(b, { [`loot/${b.uid}/x1`]: null })).status === 200);
const event = (over = {}) => ({ d: 0, u: b.uid, k: 1, n: 1, f: '27_11', t: { '.sv': 'timestamp' }, ...over });
check('A’s browser logs what B stole', (await write(a, { [`events/${a.uid}/e1`]: event() })).status === 200);
check('One more of the same grows the entry', (await write(a, { [`events/${a.uid}/e1`]: event({ n: { '.sv': { increment: 1 } } }) })).status === 200);
check('The count cannot jump', (await write(a, { [`events/${a.uid}/e1`]: event({ n: 9 }) })).status !== 200);
check('B cannot write into A’s log', (await write(b, { [`events/${a.uid}/e2`]: event() })).status !== 200);
check('A cannot accuse C, who steals nothing', (await write(a, { [`events/${a.uid}/e3`]: event({ u: c.uid }) })).status !== 200);
check('B hears that A’s army drove their people off', (await write(a, { [`events/${b.uid}/e4`]: event({ d: 2, u: a.uid }) })).status === 200);
check('C hears nothing of it', (await write(a, { [`events/${c.uid}/e5`]: event({ d: 2, u: a.uid }) })).status !== 200);
check('Only A reads A’s log', (await read(a, `events/${a.uid}`)).body?.e1?.n === 2 && (await read(b, `events/${a.uid}`)).status !== 200);
check('A clears their log', (await write(a, { [`events/${a.uid}/e1`]: null })).status === 200 && (await write(b, { [`events/${b.uid}`]: null })).status === 200);
check('A plans barracks', (await write(a, { [`zones/${a.uid}/27_11`]: '0'.repeat(ZONE_CELLS - 8) + 'ÄÅÆÇÈÉÊË' })).status === 200);
check('A plans mines', (await write(a, { [`zones/${a.uid}/27_11`]: '0'.repeat(ZONE_CELLS - 8) + 'ÌÍÎÏÐÑÒÓ' })).status === 200);
check('A plans smithies', (await write(a, { [`zones/${a.uid}/27_11`]: '0'.repeat(ZONE_CELLS - 8) + 'ÔÕÖØÙÚÛÜ' })).status === 200);
check('Players can see that smithies are kept', (await read(a, 'features/smithy')).status === 200);
check('Players can see that mines are kept', (await read(a, 'features/mines')).status === 200);
check('A ends the raid', (await write(a, { [`raids/27_11/${b.uid}`]: null })).status === 200);
check('Nothing is handed over once the raid is over', (await write(a, { [`loot/${b.uid}/x4`]: { k: 1, f: '27_11' } })).status !== 200);
check('B raids again and stops', (await write(b, raidOfB())).status === 200 && (await write(b, { [`raids/27_11/${b.uid}`]: null })).status === 200);
check('C cannot stop someone else’s raid', (await write(b, raidOfB())).status === 200 && (await write(c, { [`raids/27_11/${b.uid}`]: null })).status !== 200);
await write(b, { [`raids/27_11/${b.uid}`]: null });
// Relations: A and B (relations/<smaller uid>/<other uid>).
const now = { '.sv': 'timestamp' };
const pairAB = `relations/${[a.uid, b.uid].sort().join('/')}`;
const relate = (user, changes, pair = pairAB) => write(user, Object.fromEntries(Object.entries(changes).map(([k, x]) => [`${pair}/${k}`, x])));
const none = { o: null, u: null, t: null };
const turn = (user, s, d, slot = '0') => ({ s, by: user.uid, at: now, ...none, [`n/${slot}`]: { d, u: user.uid, t: now } });
const offer = (user, o) => ({ o, u: user.uid, t: now });
const ok = async (user, changes, pair) => (await relate(user, changes, pair)).status === 200;
check('C cannot declare war for A', !(await ok(c, turn(c, 1, 1))));
check('A cannot declare war in B’s name', !(await ok(a, turn(b, 1, 1))));
check('A cannot make an alliance alone', !(await ok(a, turn(a, 2, 3))));
check('Relations are kept with the smaller uid first', !(await ok(a, turn(a, 1, 1), `relations/${[a.uid, b.uid].sort().reverse().join('/')}`)));
check('A cannot declare war on nobody', !(await ok(a, turn(a, 1, 1), `relations/${[a.uid, `${a.uid}x`].join('/')}`)));
check('A offers an alliance', await ok(a, { s: 0, by: a.uid, at: now, ...offer(a, 2) }));
check('A cannot agree to it themselves', !(await ok(a, turn(a, 2, 3))));
check('B refuses, and it is news', await ok(b, { ...none, 'n/0': { d: 6, u: b.uid, t: now } }));
check('A offers again and takes it back', (await ok(a, offer(a, 2))) && (await ok(a, none)));
check('Peace cannot be offered in peace', !(await ok(a, offer(a, 1))));
check('B offers, A agrees: allies', (await ok(b, offer(b, 2))) && (await ok(a, turn(a, 2, 3, '1'))));
check('No war on an ally', !(await ok(b, turn(b, 1, 1))));
check('B leaves the alliance', await ok(b, turn(b, 0, 4, '2')));
check('News must be true', !(await ok(b, turn(b, 1, 2, '3'))));
check('B declares war', await ok(b, turn(b, 1, 1, '3')));
check('A cannot end the war alone, nor wipe it away', !(await ok(a, turn(a, 0, 2, '4'))) && (await write(a, { [pairAB]: null })).status !== 200 && !(await ok(a, { s: null })) && !(await ok(a, { at: 1 })));
check('A cannot write news without a step', !(await ok(a, { 'n/5': { d: 5, u: a.uid, t: now } })));
check('An alliance cannot be offered in a war', !(await ok(a, offer(a, 2))));
check('A offers peace, B cannot offer over it', (await ok(a, offer(a, 1))) && !(await ok(b, offer(b, 1))));
check('B agrees: peace', await ok(b, turn(b, 0, 2, '4')));
check('B declares war again, for later', await ok(b, turn(b, 1, 1, '5')));
check('Everyone may read it', (await read(c, pairAB)).body?.s === 1);
// Battles: B's army (28_11) goes against A's city (27_11), once their war has begun (battles/<id>, see src/war.ts).
const owner = (path, body) => json(`${DB}/${path}.json?${NS}`, { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify(body) });
const army = '1,100,27,0,0,1;2,90,0,-15,20,0';
const campaign = (over = {}, id = 'w1') => ({ [`battles/${id}`]: { u: b.uid, f: '28_11', v: a.uid, h: '27_11', s: now, m: 60_000, a: army, ...over } });
const inBattle = (over, id = 'w1') => Object.fromEntries(Object.entries(over).map(([k, x]) => [`battles/${id}/${k}`, x]));
const sent = async (user, data) => (await write(user, data)).status === 200;
const meeting = { d: '5,100,0,10,10,0', p: 1, g: 'A'.repeat(Math.ceil(ZONE_CELLS / 6)), e: '123,1;80,50,123,10,10;0,60,60,5,-5;0,70,70,0,0' };
check('No army sets out before the war begins', !(await sent(b, campaign())));
const [warAt, sinceA, sinceB] = [(await read(a, `${pairAB}/at`)).body, (await read(a, `countries/${a.uid}/created`)).body, (await read(a, `countries/${b.uid}/created`)).body];
const warBegan = Date.now() - 2 * 3600_000;
for (const [path, t] of [[`countries/${a.uid}/created`, warBegan], [`countries/${b.uid}/created`, warBegan], [`${pairAB}/at`, warBegan + 1000]]) await owner(path, t);
check('B sends no army in A’s name, from A’s hall, or against a hall that is not A’s', !(await sent(b, campaign({ u: a.uid, v: b.uid }))) && !(await sent(b, campaign({ f: '27_11' }))) && !(await sent(b, campaign({ h: '28_11' }))));
check('C, at war with nobody, sends none', !(await sent(c, campaign())) && !(await sent(c, campaign({ u: c.uid, f: '83_25' }))));
check('An army that makes no sense, is there at once or has already fought does not go', !(await sent(b, campaign({ a: 'army' }))) && !(await sent(b, campaign({ a: '' }))) && !(await sent(b, campaign({ m: 10 }))) && !(await sent(b, campaign(meeting))) && !(await sent(b, campaign({ s: 5 }))));
check('B sends an army', await sent(b, campaign()));
check('Everyone may see it', (await read(c, 'battles/w1')).body?.a === army);
check('It cannot be changed or wiped away', !(await sent(b, inBattle({ a: '1,100,27,0,0,1' }))) && !(await sent(b, inBattle({ m: 70_000 }))) && !(await sent(b, { 'battles/w1': null })) && !(await sent(a, { 'battles/w1': null })));
check('Nobody settles the battle before the army is there', !(await sent(b, inBattle(meeting))) && !(await sent(a, inBattle(meeting))));
check('Only B calls it back', !(await sent(a, inBattle({ c: now }))) && !(await sent(c, inBattle({ c: now }))) && (await sent(b, inBattle({ c: now }))));
check('One called back does not fight', (await owner('battles/w1/s', Date.now() - 60_000)).status === 200 && !(await sent(b, inBattle(meeting))));
await sent(b, campaign({}, 'w2'));
await owner('battles/w2/s', Date.now() - 60_000);
check('C cannot settle a battle of others', !(await sent(c, inBattle(meeting, 'w2'))));
check('A battle is not settled by halves', !(await sent(a, inBattle({ d: meeting.d, p: 1 }, 'w2'))));
check('A settles it, once and for all', (await sent(a, inBattle(meeting, 'w2'))) && !(await sent(b, inBattle({ e: '123,0;80,50,123,10,10;0,60,60,5,-5;0,70,70,0,0' }, 'w2'))));
check('It is too late to call the army back', !(await sent(b, inBattle({ c: now }, 'w2'))));
check('Each side counts its own dead', !(await sent(a, inBattle({ ra: true }, 'w2'))) && !(await sent(b, inBattle({ rd: true }, 'w2'))) && (await sent(b, inBattle({ ra: true, rb: true }, 'w2'))) && (await sent(a, inBattle({ rd: true }, 'w2'))));
check('An old battle is forgotten, by its own sides only', (await owner('battles/w2/s', Date.now() - 4 * 24 * 3600_000)).status === 200 && !(await sent(c, { 'battles/w2': null })) && (await sent(a, { 'battles/w2': null })));
const relationBefore = (await read(a, pairAB)).body;
// B's general attacks in the time nobody had the game open.
const clocks = await Promise.all([`clock/${a.uid}/27_11`, `clock/${b.uid}/28_11`].map(async (path) => [path, (await read(a, path)).body]));
for (const [path] of clocks) await owner(path, Date.now() - 1800_000);
const anHourAgo = Date.now() - 1000_000;
check('Nobody without a general told to attack goes in the past', !(await sent(b, campaign({ s: anHourAgo }, 'p1'))));
await sent(b, { [`staff/${b.uid}/28_11/a544`]: 2 });
check('Nor before either country was last lived in, nor in the time to come', !(await sent(b, campaign({ s: Date.now() - 1900_000 }, 'p1'))) && !(await sent(b, campaign({ s: Date.now() + 60_000 }, 'p1'))));
check('Nor by another player', !(await sent(c, campaign({ s: anHourAgo }, 'p1'))));
check('A general does', await sent(b, campaign({ s: anHourAgo }, 'p1')));
check('That battle is settled, and only A lays down the weapons of the dead', (await sent(b, inBattle(meeting, 'p1'))) && !(await sent(b, inBattle({ rl: true }, 'p1'))) && (await sent(a, inBattle({ rl: true }, 'p1'))));
await sent(b, { [`staff/${b.uid}/28_11/a544`]: null });
await owner('battles/p1', null);
for (const [path, t] of clocks) await owner(path, t);
// Soldiers for an ally.
check('No soldiers are sent to defend an enemy', !(await sent(b, campaign({ k: 3 }, 'h1'))));
await owner(`${pairAB}/s`, 2);
check('An ally sends them, but does not attack', (await sent(b, campaign({ k: 3 }, 'h1'))) && !(await sent(b, campaign({}, 'h2'))));
check('And calls them home', await sent(b, inBattle({ z: now }, 'h1')));
await owner('battles/h1', null);
await owner(`${pairAB}/s`, 1);
check('A hall defended by nobody can be broken into', (await sent(b, campaign({}, 'w3'))) && (await owner('battles/w3/s', Date.now() - 60_000)).status === 200 && (await sent(b, inBattle({ ...meeting, d: '', e: '40,1;100,0,40,0,0;90,0,40,0,0' }, 'w3'))));
// Cities taken in war (captures/<hall>, see src/capture.ts): B's army won the battle w3 for A's city.
const capture = (over = {}) => ({ 'captures/27_11': { by: b.uid, w: b.uid, k: 1, at: now, b: 'w3', ...over }, 'battles/w3/rc': true, [pairAB]: null });
const inCity = (over) => Object.fromEntries(Object.entries(over).map(([k, x]) => [`captures/27_11/${k}`, x]));
const day = 24 * 3600_000;
const manage = { [`staff/${a.uid}/27_11/a544`]: 1 };
check('Nobody runs a city of others', !(await sent(b, manage)));
check('No city is taken without a battle won, in another’s name or annexed at once', !(await sent(b, capture({ b: 'w9' }))) && !(await sent(c, capture({ by: c.uid, w: c.uid }))) && !(await sent(b, capture({ k: 2, t: now }))));
check('B takes the city: a satellite, and the war is over', (await sent(b, capture())) && (await read(b, pairAB)).body === null && (await read(b, 'battles/w3/rc')).body === true);
check('B runs the satellite, and so does A', (await sent(b, manage)) && (await sent(a, { [`staff/${a.uid}/27_11/a544`]: 2 })) && !(await sent(c, manage)));
check('B sets who works in it', (await sent(b, { [`countries/${a.uid}/jobs`]: { transport: 1, build: 1, work: 1 } })) && !(await sent(c, { [`countries/${a.uid}/jobs`]: { transport: 1, build: 1, work: 2 } })));
check('A satellite declares no war', !(await ok(a, turn(a, 1, 1, '6'))));
check('A cannot throw B off just so', !(await sent(a, { 'captures/27_11': null })) && !(await sent(a, inCity({ w: a.uid }))) && !(await sent(a, inCity({ k: 0, w: null }))));
const move = (over = {}, id = 'm1') => campaign({ v: b.uid, k: 1, ...over }, id);
check('B moves soldiers there; others do not', (await sent(b, move())) && !(await sent(c, move({}, 'm2'))) && !(await sent(b, move({ h: '83_25' }, 'm2'))));
await owner('battles/m1/s', Date.now() - 120_000);
check('B calls them home when it likes', !(await sent(c, inBattle({ z: now }, 'm1'))) && (await sent(b, inBattle({ z: now }, 'm1'))));
const rising = (id = 'r1') => ({ [`battles/${id}`]: { k: 2, u: a.uid, f: '27_11', v: b.uid, h: '27_11', s: now, m: 60_000, a: army }, 'captures/27_11/up': id, 'captures/27_11/l': now });
check('A satellite does not rise on its first day', !(await sent(a, rising())));
await owner('captures/27_11/at', Date.now() - 2 * day);
check('Later its people rise, for their own player only', !(await sent(b, rising())) && !(await sent(a, { 'captures/27_11/up': 'r1', 'captures/27_11/l': now })) && (await sent(a, rising())));
check('While they do the city is not annexed', !(await sent(b, inCity({ k: 2, t: now }))));
await owner('battles/r1/s', Date.now() - 120_000);
check('They fight those who stay there', await sent(a, inBattle({ ...meeting, o: 'm1:1' }, 'r1')));
check('Whose soldiers those are counts them', !(await sent(c, inBattle({ 'rg/m1': true }, 'r1'))) && (await sent(b, inBattle({ 'rg/m1': true }, 'r1'))));
const free = { 'captures/27_11': { by: b.uid, k: 0, at: now, b: 'r1' }, 'battles/r1/z': now, [pairAB]: null };
check('They are not free before the ten minutes are over', !(await sent(a, free)));
check('B puts them down', !(await sent(c, inCity({ up: null }))) && (await sent(b, { 'captures/27_11/up': null, 'battles/r1/z': now })));
check('Then they wait three days', !(await sent(a, rising('r2'))));
await owner('captures/27_11/l', Date.now() - 2 * day);
check('two are not enough', !(await sent(a, rising('r2'))));
await owner('captures/27_11/l', Date.now() - 4 * day);
await sent(a, rising('r2'));
await owner('battles/r2/s', Date.now() - 12 * 60_000);
check('Beaten off at the hall they are not free', (await sent(a, inBattle({ ...meeting, e: meeting.e.replace(',1;', ',0;') }, 'r2'))) && !(await sent(a, JSON.parse(JSON.stringify(free).replaceAll('r1', 'r2')))));
await owner('battles/r2/e', meeting.e);
check('Having held the hall they are free, and B has no more say', (await sent(a, JSON.parse(JSON.stringify(free).replaceAll('r1', 'r2')))) && !(await sent(b, manage)) && (await sent(a, manage)));
await owner('captures/27_11', { by: b.uid, w: b.uid, k: 1, at: Date.now(), b: 'w3' });
check('B annexes the city', !(await sent(a, inCity({ k: 2, t: now }))) && (await sent(b, inCity({ k: 2, t: now, j: { transport: 1, build: 0, work: 2 } }))) && (await sent(b, inCity({ j: { transport: 2, build: 0, work: 2 } }))));
check('It is B’s alone now', (await sent(b, { 'host/27_11': { uid: b.uid, until: Date.now() + 15_000 } })) && (await sent(b, manage)) && !(await sent(a, { [`staff/${a.uid}/27_11/a544`]: 2 })) && !(await sent(a, { 'host/27_11': { uid: a.uid, until: Date.now() + 15_000 } })));
const [oldHall, oldCountry] = [(await read(a, 'halls/27_11')).body, (await read(a, `countries/${a.uid}`)).body];
const again = founding(a, 150 * CHUNK + 5, 30 * CHUNK + 5);
check('A founds a new country elsewhere', await sent(a, again));
check('and only one', !(await sent(a, founding(a, 160 * CHUNK + 5, 30 * CHUNK + 5))));
await owner('halls/150_30', null);
await owner('halls/27_11', oldHall);
await owner(`countries/${a.uid}`, oldCountry);
await owner('captures', null);
await owner('host/27_11', null);
await owner(`staff/${a.uid}/27_11/a544`, null);
await owner(pairAB, relationBefore);
check('A general is kept at the hall’s middle cell', await sent(b, { [`staff/${b.uid}/28_11/a544`]: 2 }));
await sent(b, { [`staff/${b.uid}/28_11/a544`]: null });
await owner('battles', null);
for (const [path, t] of [[`countries/${a.uid}/created`, sinceA], [`countries/${b.uid}/created`, sinceB], [`${pairAB}/at`, warAt]]) await owner(path, t);
// Trade: A's warehouse 2 offers things (trade/<uid>/<hall>/<store>), B takes some up (deals/<A's hall>/<id>), each side counts its own.
check('A marks a warehouse for trade and sets its offers', (await write(a, { [`trade/${a.uid}/27_11/2`]: 't' })).status === 200 && (await write(a, { [`trade/${a.uid}/27_11/2`]: 't;a1.8.2.1.3.5;b2.4.1.7.10.999' })).status === 200);
check('Players can read the offers', (await read(b, `trade/${a.uid}/27_11/2`)).body?.startsWith('t;a1'));
check('A cannot store an offer that makes no sense', (await write(a, { [`trade/${a.uid}/27_11/2`]: 't;a1.8.2.1' })).status !== 200 && (await write(a, { [`trade/${a.uid}/27_11/zz`]: 't' })).status !== 200);
check('B cannot change A’s offers', (await write(b, { [`trade/${a.uid}/27_11/2`]: 't' })).status !== 200);
const dealOfB = (over = {}, id = 'd1') => ({ [`deals/27_11/${id}`]: { u: b.uid, h: '28_11', s: '2', o: 'a1', gk: 8, gn: 2, wk: 1, wn: 3, n: 3, at: { '.sv': 'timestamp' }, ...over } });
const part = (over, id = 'd1') => Object.fromEntries(Object.entries(over).map(([k, v]) => [`deals/27_11/${id}/${k}`, v]));
check('B takes up an offer of A’s', (await write(b, dealOfB())).status === 200);
check('B cannot answer for A', (await write(b, dealOfB({ a: 3 }, 'd2'))).status !== 200 && (await write(b, part({ a: 3 }))).status !== 200);
check('B cannot buy as C, from a hall not theirs, or from themselves', (await write(b, dealOfB({ u: c.uid }, 'd2'))).status !== 200 && (await write(b, dealOfB({ h: '83_25' }, 'd2'))).status !== 200 && (await write(b, { 'deals/28_11/d2': dealOfB()['deals/27_11/d1'] })).status !== 200);
check('B cannot pay before A agrees', (await write(b, part({ p: 1 }))).status !== 200);
check('A agrees to two', (await write(a, { ...part({ a: 2, l: { '.sv': 'timestamp' } }), [`trade/${a.uid}/27_11/2`]: 't;a1.8.2.1.3.3' })).status === 200);
check('A cannot agree to more afterwards', (await write(a, part({ a: 3 }))).status !== 200);
check('B cannot take what is not paid for', (await write(b, part({ t: 1 }))).status !== 200 && (await write(b, part({ p: 2, t: 1 }))).status !== 200);
check('B pays for one and takes it', (await write(b, part({ p: 4, t: 2, l: { '.sv': 'timestamp' } }))).status === 200);
check('B cannot take back what was paid, nor pay too much', (await write(b, part({ p: 3 }))).status !== 200 && (await write(b, part({ p: 7 }))).status !== 200);
check('B cannot say A put the payment away', (await write(b, part({ r: 4 }))).status !== 200);
check('A puts the payment away, no more than was paid', (await write(a, part({ r: 5 }))).status !== 200 && (await write(a, part({ r: 4 }))).status === 200);
check('A cannot take back what is begun to be paid for', (await write(a, part({ a: 1 }))).status !== 200);
check('C has no say in it', (await write(c, part({ p: 6 }))).status !== 200 && (await write(c, { 'deals/27_11/d1': null })).status !== 200);
check('The terms stay as agreed', (await write(a, part({ gn: 1 }))).status !== 200 && (await write(b, part({ wn: 1 }))).status !== 200);
check('B wants fewer, never more again', (await write(b, part({ n: 2 }))).status === 200 && (await write(b, part({ n: 3 }))).status !== 200);
check('B cannot make away with a deal A keeps goods for', (await write(b, { 'deals/27_11/d1': null })).status !== 200);
check('A closes it', (await write(a, { 'deals/27_11/d1': null })).status === 200);
check('B clears one A could not agree to', (await write(b, dealOfB({}, 'd3'))).status === 200 && (await write(a, part({ a: 0 }, 'd3'))).status === 200 && (await write(b, { 'deals/27_11/d3': null })).status === 200);
// A gift: a deal for nothing back, by the name no offer has; what is given is counted as the payment.
const gift = (over = {}) => ({ 'deals/27_11/g1': { u: b.uid, h: '28_11', s: '1', o: '*gift', gk: 8, gn: 1, wk: 8, wn: 1, n: 5, at: { '.sv': 'timestamp' }, ...over } });
check('B gives things to A', (await write(b, gift())).status === 200);
check('A takes them, B brings them, no more than were given', (await write(a, part({ a: 5 }, 'g1'))).status === 200 && (await write(b, part({ p: 5, l: { '.sv': 'timestamp' } }, 'g1'))).status === 200 && (await write(b, part({ p: 6 }, 'g1'))).status !== 200);
check('A puts them away and closes it', (await write(a, part({ r: 5 }, 'g1'))).status === 200 && (await write(a, { 'deals/27_11/g1': null })).status === 200);
check('A makes the warehouse an ordinary one again', (await write(a, { [`trade/${a.uid}/27_11/2`]: null })).status === 200);
const zonesOfA = (text) => ({ [`zones/${a.uid}/27_11`]: text });
const square = (head, fill = '0') => head + fill.repeat(ZONE_CELLS - head.length);
check('A plans road, free', (await write(a, zonesOfA(square('44444')))).status === 200);
check('People tread road, several cells at once', (await write(a, zonesOfA(square('33344')))).status === 200);
check('A marks warehouse ground', (await write(a, zonesOfA(square('33344' + 'llll')))).status === 200);
check('A marks fields to sow and they get sown', (await write(a, zonesOfA(square('33344' + 'llll' + 'diiiii' + 'ghmn')))).status === 200);
check('Time away is caught up on: homes, farms and a sawmill at once', (await write(a, zonesOfA(square('33333' + 'llll' + 'fiiiii' + 'hhnn' + '8999' + '5' + 'kiii')))).status === 200);
check('Homes built of oak, fir and palm logs', (await write(a, zonesOfA(square('33333' + 'llll' + 'fiiiii' + 'hhnn' + 'r999' + 'o' + 'v9' + 'z999')))).status === 200);
check('Nothing was paid in gold', (await read(a, `countries/${a.uid}/gold`)).body === null);
check('C starts with what they like in their zones', (await write(c, { [`zones/${c.uid}/83_25`]: zones('0', 'k') })).status === 200);
// Felled trees: by builders, farm hands and sawmill workers, many at once after time away, never back.
const forestOfA = (text) => ({ [`forest/${a.uid}/27_11`]: text });
check('A fells a tree', (await write(a, forestOfA(square('1')))).status === 200);
check('Players can read the felled trees', typeof (await read(b, 'forest')).body?.[a.uid]?.['27_11'] === 'string');
check('Many trees at once after time away', (await write(a, forestOfA(square('4432')))).status === 200);
check('Felled trees do not come back', (await write(a, forestOfA(square('4431')))).status !== 200);
check('No more than four trees a cell', (await write(a, forestOfA(square('5432')))).status !== 200);
check('Felled trees are a string of the square', (await write(a, forestOfA('21'))).status !== 200);
check('B cannot fell A’s trees', (await write(b, forestOfA(square('4444')))).status !== 200);
check('A fells trees past the border', (await write(a, forestOfA(square('4444') + '3'.repeat(OUT_CELLS)))).status === 200);
check('Trees felled past the border do not come back', (await write(a, forestOfA(square('4444')))).status !== 200);
check('Felled trees past the border are a string of them all', (await write(a, forestOfA(square('4444') + '3'.repeat(OUT_CELLS - 1)))).status !== 200);
// Mined stone: a boulder at a time, many at once after time away, never back.
const stoneOfA = (text) => ({ [`stone/${a.uid}/27_11`]: text });
check('A mines a boulder', (await write(a, stoneOfA(square('1')))).status === 200);
check('Players can read the mined stone', typeof (await read(b, 'stone')).body?.[a.uid]?.['27_11'] === 'string');
check('Many boulders at once after time away', (await write(a, stoneOfA(square('9321')))).status === 200);
check('Mined boulders do not come back', (await write(a, stoneOfA(square('9320')))).status !== 200);
check('Mined boulders are counted by digits', (await write(a, stoneOfA(square('a321')))).status !== 200);
check('Mined stone is a string of the square', (await write(a, stoneOfA('21'))).status !== 200);
check('B cannot mine A’s boulders', (await write(b, stoneOfA(square('9999')))).status !== 200);
check('A mines boulders past the border', (await write(a, stoneOfA(square('9321') + '2'.repeat(OUT_CELLS)))).status === 200);
check('Boulders mined past the border do not come back', (await write(a, stoneOfA(square('9321')))).status !== 200);

// The grove: trees the foresters planted (a character a cell), and saplings dug under wild trees (never fewer).
const groveOfA = (node) => ({ [`grove/${a.uid}/27_11`]: node });
const plantedOfA = (text) => ({ [`grove/${a.uid}/27_11/t`]: text });
const dugOfA = (text) => ({ [`grove/${a.uid}/27_11/s`]: text });
check('A plants trees', (await write(a, plantedOfA(square('1au')))).status === 200);
check('Players can read the grove', typeof (await read(b, 'grove')).body?.[a.uid]?.['27_11']?.t === 'string');
check('Planted trees are of three woods and ten stages', (await write(a, plantedOfA(square('1av')))).status !== 200);
check('Planted trees are a string of the square', (await write(a, plantedOfA('1a'))).status !== 200);
check('A digs saplings', (await write(a, dugOfA(square('1')))).status === 200);
check('Many saplings at once after time away, past the border too', (await write(a, dugOfA(square('4321') + '1'.repeat(OUT_CELLS)))).status === 200);
check('Dug saplings do not come back', (await write(a, dugOfA(square('4320') + '1'.repeat(OUT_CELLS)))).status !== 200);
check('Three saplings a tree, up to twelve a cell', (await write(a, dugOfA(square('c321') + '1'.repeat(OUT_CELLS)))).status === 200);
check('Saplings taken do not come back, past nine either', (await write(a, dugOfA(square('b321') + '1'.repeat(OUT_CELLS)))).status !== 200);
check('At most twelve saplings a cell', (await write(a, dugOfA(square('d321') + '1'.repeat(OUT_CELLS)))).status !== 200);
check('A fells a planted tree and plants again', (await write(a, plantedOfA(square('10u')))).status === 200);
check('Nothing else is kept in the grove', (await write(a, { [`grove/${a.uid}/27_11/x`]: 'a' })).status !== 200);
check('The grove of a hall is not a string', (await write(a, groveOfA('1'))).status !== 200);
check('B cannot plant on A’s land', (await write(b, plantedOfA(square('1')))).status !== 200);
check('B cannot dig for A', (await write(b, dugOfA(square('4421') + '1'.repeat(OUT_CELLS)))).status !== 200);
// Who was born when: base-36 numbers joined by dots, the first one listed, then births.
const folkOfA = (text) => ({ [`folk/${a.uid}/27_11`]: text });
check('A keeps who was born when', (await write(a, folkOfA('0.zk3l1.4zk.4zk.4zk'))).status === 200);
check('Players can read who was born when', typeof (await read(b, 'folk')).body?.[a.uid]?.['27_11'] === 'string');
check('Births are numbers joined by dots', (await write(a, folkOfA('0..1'))).status !== 200);
check('No capitals or other marks among births', (await write(a, folkOfA('0.Zk3-1'))).status !== 200);
check('Births are a string', (await write(a, folkOfA(5))).status !== 200);
check('A number among births is at most eight characters', (await write(a, folkOfA('0.123456789'))).status !== 200);
check('A record of the most people listed fits', (await write(a, folkOfA(['zzzzzzzz', ...Array(1998).fill('zzzzzzzz')].join('.')))).status === 200);
check('A longer record does not', (await write(a, folkOfA(['zzzzzzzz', ...Array(1999).fill('zzzzzzzz')].join('.')))).status !== 200);
check('Nothing else is kept with births', (await write(a, { [`folk/${a.uid}/27_11/x`]: '1' })).status !== 200);
check('B cannot change who was born in A’s country', (await write(b, folkOfA('0.1'))).status !== 200);
check('B cannot keep births for a hall of A’s', (await write(b, { [`folk/${b.uid}/27_11`]: '0.1' })).status !== 200);
const mealsOfA = (text) => ({ [`meals/${a.uid}/27_11`]: text });
check('A keeps until when the people are full', (await write(a, mealsOfA('0.zk3l1.0.4zk.2'))).status === 200);
check('Players can read until when people are full', typeof (await read(b, 'meals')).body?.[a.uid]?.['27_11'] === 'string');
check('Meals are numbers joined by dots, two at least', (await write(a, mealsOfA('0'))).status !== 200 && (await write(a, mealsOfA('0..1'))).status !== 200);
check('No capitals or other marks among meals', (await write(a, mealsOfA('0.Zk3-1'))).status !== 200);
check('A record of meals of the most people listed fits', (await write(a, mealsOfA(['zzzzzzzz', ...Array(1998).fill('zzzzzzzz')].join('.')))).status === 200);
check('A longer one does not', (await write(a, mealsOfA(['zzzzzzzz', ...Array(1999).fill('zzzzzzzz')].join('.')))).status !== 200);
check('Nothing else is kept with meals', (await write(a, { [`meals/${a.uid}/27_11/x`]: '1' })).status !== 200);
check('B cannot change when A’s people ate', (await write(b, mealsOfA('0.1'))).status !== 200);
check('B cannot keep meals for a hall of A’s', (await write(b, { [`meals/${b.uid}/27_11`]: '0.1' })).status !== 200);

// Animals: what the pastures hold and which wild ones were caught (t), and the kind picked for each farm (s).
const herdsOfA = (part, text) => ({ [`herds/${a.uid}/27_11/${part}`]: text });
check('A keeps what the pastures hold', (await write(a, herdsOfA('t', '14.1.2.7d0.0.3e.1f4,2b.4.1.0.0.0|2r.1e.hs0'))).status === 200);
check('A keeps the kind picked for a farm', (await write(a, herdsOfA('s/a40', '1-2'))).status === 200);
check('Players can read each other’s animals', (await read(b, 'herds')).body?.[a.uid]?.['27_11']?.s?.a40 === '1-2');
check('Animals are kept in their form only', (await write(a, herdsOfA('t', '14.1.2'))).status !== 200 && (await write(a, herdsOfA('t', 'A|'))).status !== 200 && (await write(a, herdsOfA('t', 5))).status !== 200);
check('No longer than fits', (await write(a, herdsOfA('t', `${'1'.repeat(20_000)}|`))).status !== 200);
check('Only the eight kinds are picked', (await write(a, herdsOfA('s/a40', '9-2'))).status !== 200 && (await write(a, herdsOfA('s/a40', '0-2'))).status !== 200 && (await write(a, herdsOfA('s/b40', '1-2'))).status !== 200);
check('Nothing else is kept with animals', (await write(a, herdsOfA('x', '1'))).status !== 200);
check('B cannot change A’s animals', (await write(b, herdsOfA('t', '|'))).status !== 200 && (await write(b, herdsOfA('s/a40', '2-2'))).status !== 200);
check('Pastures and feeders are planned and built', (await write(a, { [`zones/${a.uid}/27_11`]: zones('0', 'À') })).status === 200 && (await write(a, { [`zones/${a.uid}/27_11`]: zones('0', 'Ã') })).status === 200);
check('No other letter is a zone', (await write(a, { [`zones/${a.uid}/27_11`]: zones('0', 'ö') })).status !== 200);
// Things on the ground.
const itemsOfA = (text) => ({ [`items/${a.uid}/27_11`]: text });
check('A stores things on the ground', (await write(a, itemsOfA(square('abcdef')))).status === 200);
check('Players can read the things', typeof (await read(b, 'items')).body?.[a.uid]?.['27_11'] === 'string');
check('Things are a string of the square', (await write(a, itemsOfA('abc'))).status !== 200);
check('No unknown letters among things', (await write(a, itemsOfA(square('y')))).status !== 200);
check('Seven to nine things a cell take capital letters', (await write(a, itemsOfA(square('ACL')))).status === 200);
check('No capital letters past L among things', (await write(a, itemsOfA(square('M')))).status !== 200);
/** Things a cell, each one or two characters, then nothing on the rest of the square. */
const things = (...tokens) => tokens.join('') + '0'.repeat(ZONE_CELLS - tokens.length);
check('Fir and palm logs take how many, then a letter', (await write(a, itemsOfA(things('1a', '9b', 'a', 'L', '5a')))).status === 200);
check('A count needs its kind after it', (await write(a, itemsOfA('1' + '0'.repeat(ZONE_CELLS - 1)))).status !== 200);
check('Grain and straw lie on the ground', (await write(a, itemsOfA(things('9r', '3s-1r')))).status === 200);
check('Coal and iron ore are kept', (await write(a, itemsOfA(things('1t', '2u')))).status === 200);
check('Iron and weapons are kept', (await write(a, itemsOfA(things('1v', '2w', '3x-9y')))).status === 200);
check('No kinds past bows', (await write(a, itemsOfA(things('1z')))).status !== 200);
check('A square of two-character cells is fine', (await write(a, itemsOfA('3b'.repeat(ZONE_CELLS)))).status === 200);
// Things of several kinds on a cell: runs joined by '-'.
check('A cell holds things of several kinds, runs joined by a dash', (await write(a, itemsOfA(things('c-2a', 'L', 'g-m-1e')))).status === 200);
check('A dash only between two runs: not first', (await write(a, itemsOfA(things('-c')))).status !== 200);
check('A dash only between two runs: not twice', (await write(a, itemsOfA(things('c--2a')))).status !== 200);
check('A dash only between two runs: not before an empty cell', (await write(a, itemsOfA(things('c-0')))).status !== 200);
check('A dash only between two runs: not last', (await write(a, itemsOfA('0'.repeat(ZONE_CELLS) + '-'))).status !== 200);
const longest = [...'abcdefghijklmnopqrstu', ...'abcdef'].map((kind) => `1${kind}`).join('-');
check('Every cell holding 27 things, each a run of its own, is fine', (await write(a, itemsOfA(longest.repeat(ZONE_CELLS)))).status === 200);
check('Things are no longer than 27 runs a cell', (await write(a, itemsOfA(longest.repeat(REACH_CELLS) + '0'))).status !== 200);
check('B cannot move A’s things', (await write(b, itemsOfA(square('f')))).status !== 200);
check('B cannot store things around A’s hall', (await write(b, { [`items/${b.uid}/27_11`]: square('a') })).status !== 200);
// The work time.
const clockOfA = (at) => ({ [`clock/${a.uid}/27_11`]: at });
check('A stores the work time as the server’s time', (await write(a, clockOfA({ '.sv': 'timestamp' }))).status === 200);
check('Players can read the work time', typeof (await read(b, `clock/${a.uid}/27_11`)).body === 'number');
check('A cannot set an earlier work time', (await write(a, clockOfA(Date.now() - 3600_000))).status !== 200);
check('A cannot set a later work time', (await write(a, clockOfA(Date.now() + 3600_000))).status !== 200);
check('B cannot set A’s work time', (await write(b, clockOfA({ '.sv': 'timestamp' }))).status !== 200);
check(
  'Catching up on time away is one write',
  (
    await write(a, {
      ...zonesOfA(square('33333' + 'llll' + 'fiiiii' + 'nnnn' + '8999' + '5' + 'kiii')),
      ...forestOfA(square('4444') + '3'.repeat(OUT_CELLS)),
      ...stoneOfA(square('9331') + '2'.repeat(OUT_CELLS)),
      ...itemsOfA(square('ffff')),
      ...clockOfA({ '.sv': 'timestamp' }),
    })
  ).status === 200,
);
check('A clears the things', (await write(a, itemsOfA(null))).status === 200);
// Worker slots.
const slotOfA = (anchor, n) => ({ [`staff/${a.uid}/27_11/a${anchor}`]: n });
check('A wants two workers at the farm', (await write(a, slotOfA(1062, 2))).status === 200);
check('Players can read the slots', (await read(b, `staff/${a.uid}/27_11/a1062`)).body === 2);
check('A wants none at a farm', (await write(a, slotOfA(1062, 0))).status === 200);
check('A bakery takes as many workers as wanted', (await write(a, slotOfA(1062, 40))).status === 200);
check('Up to 999 of them', (await write(a, slotOfA(1062, 999))).status === 200);
check('Not a thousand', (await write(a, slotOfA(1062, 1000))).status !== 200);
check('Players can tell that crowds are allowed', (await read(b, 'features/crowd')).status === 200);
check('Workers are whole people', (await write(a, slotOfA(1062, 1.5))).status !== 200);
check('Slots are by a cell of the square', (await write(a, slotOfA(5000, 1))).status !== 200);
check('Slots are numbers', (await write(a, slotOfA(1062, 'two'))).status !== 200);
check('A clears a slot', (await write(a, slotOfA(1062, null))).status === 200);
check('B cannot set A’s slots', (await write(b, slotOfA(1060, 1))).status !== 200);
check('B cannot set slots around A’s hall', (await write(b, { [`staff/${b.uid}/27_11/a1060`]: 1 })).status !== 200);
check('A cannot add gold', (await write(a, { [`countries/${a.uid}/gold`]: 2000 })).status !== 200);
check('A cannot touch B’s country', (await write(a, { [`countries/${b.uid}/gold`]: 10 })).status !== 200);
check('A sets jobs', (await write(a, { [`countries/${a.uid}/jobs`]: { transport: 1, build: 2, work: 0 } })).status === 200);
check('A appoints a steward', (await write(a, { [`countries/${a.uid}/jobs`]: { transport: 1, build: 1, work: 1, steward: 1 } })).status === 200);
check('At most one steward', (await write(a, { [`countries/${a.uid}/jobs`]: { transport: 1, build: 1, work: 1, steward: 2 } })).status !== 200);
check('A sets jobs for hundreds of people', (await write(a, { [`countries/${a.uid}/jobs`]: { transport: 300, build: 200, work: 400 } })).status === 200);
check('A cannot set more than 999 people to a job', (await write(a, { [`countries/${a.uid}/jobs`]: { transport: 1000, build: 0, work: 0 } })).status !== 200);
check('A cannot set fractional jobs', (await write(a, { [`countries/${a.uid}/jobs`]: { transport: 1.5, build: 2, work: 0 } })).status !== 200);
check('A cannot set unknown jobs', (await write(a, { [`countries/${a.uid}/jobs`]: { transport: 1, build: 2, work: 0, spy: 1 } })).status !== 200);
check('A cannot set B’s jobs', (await write(a, { [`countries/${b.uid}/jobs`]: { transport: 1, build: 0, work: 0 } })).status !== 200);
check('A clears their zones', (await write(a, { [`zones/${a.uid}/27_11`]: null })).status === 200);
check('B marks zones too', (await write(b, { [`zones/${b.uid}/28_11`]: zones('2', '1') })).status === 200);
check('A cannot clear B’s zones', (await write(a, { [`zones/${b.uid}/28_11`]: null })).status !== 200);
check('Signed-out visitors cannot read the zones', (await read(null, 'zones')).status !== 200);
check('Signed-out visitors cannot read the things', (await read(null, 'items')).status !== 200);
// What these rules let the game store.
check('Players can see that logs of every wood are kept', (await read(a, 'features/woods')).status === 200);
check('Players can see that cells of several kinds of things are kept', (await read(a, 'features/mixed')).status === 200);
check('Players can see that the town hall steward is kept', (await read(a, 'features/steward')).status === 200);
check('Players can see that three saplings a tree are kept', (await read(a, 'features/saplings')).status === 200);
check('Nobody can write that either', (await write(a, { 'features/mixed': true })).status !== 200);
check('Signed-out visitors cannot read the features', (await read(null, 'features/woods')).status !== 200);
check('Nobody can write the features', (await write(a, { 'features/woods': true })).status !== 200);
check('Nothing else under features can be read', (await read(a, 'features/other')).status !== 200);
// Wheat on the fields and warehouses, per hall.
const cropsOfA = (text) => ({ [`crops/${a.uid}/27_11`]: text });
check('A stores what grows on their fields', (await write(a, cropsOfA(square('0').slice(0, -3) + '5af'))).status === 200);
check('Players can read the crops', typeof (await read(b, `crops/${a.uid}/27_11`)).body === 'string');
check('A cannot store crops of the wrong length', (await write(a, cropsOfA('0'.repeat(10)))).status !== 200);
check('A stores crops two characters a cell, with nine plants in a bed', (await write(a, cropsOfA('00'.repeat(ZONE_CELLS - 3) + '59z9a1'))).status === 200);
check('A cannot store crops of one and a half characters a cell', (await write(a, cropsOfA('0'.repeat(ZONE_CELLS + 7)))).status !== 200);
check('A cannot store crops with capital letters', (await write(a, cropsOfA(square('0').slice(0, -1) + 'A'))).status !== 200);
check('A cannot store crops as a number', (await write(a, cropsOfA(5))).status !== 200);
check('B cannot store crops for A', (await write(b, cropsOfA(square('1')))).status !== 200);
check('A clears their crops', (await write(a, cropsOfA(null))).status === 200);
// Marks to gather, and road past the border.
const gatherOfA = (text) => ({ [`gather/${a.uid}/27_11`]: text });
check('A marks trees and wild wheat to gather', (await write(a, gatherOfA(square('0').slice(0, -3) + '112'))).status === 200);
check('Players can read the marks to gather', typeof (await read(b, `gather/${a.uid}/27_11`)).body === 'string');
check('A marks boulders to gather', (await write(a, gatherOfA(square('0').slice(0, -3) + '412'))).status === 200);
check('A marks things lying in their ruins to fetch', (await write(a, gatherOfA(square('0').slice(0, -3) + '512'))).status === 200);
check('A marks trees to take saplings from', (await write(a, gatherOfA(square('0').slice(0, -3) + '312'))).status === 200);
check('A marks a road past the border to take up', (await write(a, gatherOfA(square('0').slice(0, -1) + '6'))).status === 200);
check('Nothing else is marked to gather', (await write(a, gatherOfA(square('0').slice(0, -1) + '7'))).status !== 200);
check('Marks to gather are a string of the square', (await write(a, gatherOfA('12'))).status !== 200);
check('A marks trees past the border to gather', (await write(a, gatherOfA(square('1') + '0'.repeat(OUT_CELLS - 1) + '1'))).status === 200);
check('Marks past the border are a string of them all', (await write(a, gatherOfA(square('1') + '1'))).status !== 200);
check('B cannot mark A’s trees to gather', (await write(b, gatherOfA(square('1')))).status !== 200);
const waysOfA = (chunk, text) => ({ [`ways/${a.uid}/27_11${chunk ? `/${chunk}` : ''}`]: text });
const ways = (tail) => '0'.repeat(CHUNK_CELLS - tail.length) + tail;
check('A plans road past the border, chunk by chunk', (await write(a, { ...waysOfA('27_10', ways('1136')), ...waysOfA('27_9', ways('5')) })).status === 200);
check('A plans road far across the map', (await write(a, waysOfA('3199_1599', ways('1')))).status === 200);
check('Players can read road past the border', typeof (await read(b, `ways/${a.uid}/27_11/27_10`)).body === 'string');
check('A marks road past the border to take up', (await write(a, waysOfA('27_10', ways('1176')))).status === 200);
check('No cell of road past the border past 7', (await write(a, waysOfA('27_10', ways('8')))).status !== 200);
check('Anyone can see that marks to take up road past the border are kept', (await read(b, 'features/unways')).status === 200);
check('A chunk of road is a string of the chunk', (await write(a, waysOfA('27_10', '0'.repeat(WAY_CELLS)))).status !== 200);
check('A chunk of road is named by its place', (await write(a, waysOfA('x', ways('1')))).status !== 200);
check('Chunk names are written one way only', (await write(a, waysOfA('027_10', ways('1')))).status !== 200);
check('Road past the border is not one string any more', (await write(a, waysOfA(null, '0'.repeat(WAY_CELLS - 1) + '1'))).status !== 200);
check('B cannot lay road past A’s border', (await write(b, waysOfA('27_10', ways('6')))).status !== 200);
check('B cannot lay road round A’s hall as theirs', (await write(b, { [`ways/${b.uid}/27_11/27_10`]: ways('6') })).status !== 200);
check('Catching up stores road past the border with the rest', (await write(a, { ...waysOfA('27_10', ways('66')), ...clockOfA({ '.sv': 'timestamp' }) })).status === 200);
check('A takes road off a chunk', (await write(a, waysOfA('27_9', null))).status === 200);
check(
  'A takes road off its last chunks',
  (await write(a, { ...waysOfA('27_10', null), ...waysOfA('3199_1599', null) })).status === 200 && (await read(a, `ways/${a.uid}/27_11`)).body === null,
);
check('A plans road past the border again', (await write(a, waysOfA('27_10', ways('1')))).status === 200);
check('A takes all their road away at once', (await write(a, waysOfA(null, null))).status === 200 && (await read(a, `ways/${a.uid}/27_11`)).body === null);
check('A plans road past the border once more', (await write(a, waysOfA('27_10', ways('1')))).status === 200);
const storesOfA = (path, value) => ({ [`stores/${a.uid}/27_11${path}`]: value });
const storeCells = square('0').slice(0, -3) + '12z';
check('A numbers their warehouses', (await write(a, storesOfA('/cells', storeCells))).status === 200);
check('Players can read the warehouses', (await read(b, `stores/${a.uid}/27_11/cells`)).body === storeCells);
check('A keeps cells of a warehouse for logs', (await write(a, storesOfA('/q/1/k1', 4))).status === 200);
check('A keeps cells of warehouse z for wheat', (await write(a, storesOfA('/q/z/k3', 2))).status === 200);
check('A numbers warehouses and marks their zones in one write', (await write(a, { ...storesOfA('/cells', storeCells), [`zones/${a.uid}/27_11`]: zones('0', 'l') })).status === 200);
check('A cannot number a warehouse 0 in the list', (await write(a, storesOfA('/q/0/k1', 1))).status !== 200);
check('A cannot keep cells for an unknown kind', (await write(a, storesOfA('/q/1/k30', 1))).status !== 200);
check('A keeps places for fir logs', (await write(a, storesOfA('/q/1/p5', 9))).status === 200);
check('A keeps places for palm logs', (await write(a, storesOfA('/q/1/p6', 18))).status === 200);
check('A keeps places for a kind still to come', (await write(a, storesOfA('/q/1/p15', 1))).status === 200);
check('A keeps places for grain and straw', (await write(a, storesOfA('/q/1/p22', 5))).status === 200 && (await write(a, storesOfA('/q/1/p23', 5))).status === 200 && (await write(a, storesOfA('/q/1/p30', 5))).status !== 200);
check('A frees them', (await write(a, { ...storesOfA('/q/1/p22', null), ...storesOfA('/q/1/p23', null) })).status === 200);
check('A cannot keep places for kind 0', (await write(a, storesOfA('/q/1/p0', 1))).status !== 200);
check('A frees the places for kinds still to come', (await write(a, storesOfA('/q/1/p15', null))).status === 200);
check('A cannot keep a fraction of a cell', (await write(a, storesOfA('/q/1/k1', 1.5))).status !== 200);
check('A cannot keep more cells than the square has', (await write(a, storesOfA('/q/1/k1', 4000))).status !== 200);
check('A cannot number cells with capitals', (await write(a, storesOfA('/cells', square('0').slice(0, -1) + 'A'))).status !== 200);
check('A cannot store anything else with warehouses', (await write(a, storesOfA('/other', 1))).status !== 200);
check('B cannot change A’s warehouses', (await write(b, storesOfA('/q/1/k1', 1))).status !== 200);
check('A frees the cells kept for logs', (await write(a, storesOfA('/q/1/k1', null))).status === 200);
check('A keeps places of a warehouse for logs, one at a time', (await write(a, storesOfA('/q/1/p1', 5))).status === 200);
check('A can keep every place of the square', (await write(a, storesOfA('/q/1/p1', ZONE_CELLS * 27))).status === 200);
check('A cannot keep more places than the square has', (await write(a, storesOfA('/q/1/p1', REACH_CELLS * 27 + 1))).status !== 200);
check('A cannot keep places for an unknown kind', (await write(a, storesOfA('/q/1/p30', 1))).status !== 200);
check('A ties the working building at cell 1062 to warehouse 3', (await write(a, storesOfA('/b/a1062', 3))).status === 200);
check('A ties a building to warehouse 35, the last', (await write(a, storesOfA('/b/a0', 35))).status === 200);
check('A cannot tie a building to warehouse 0', (await write(a, storesOfA('/b/a5', 0))).status !== 200);
check('A cannot tie a building to a warehouse or a cell there cannot be', (await write(a, storesOfA('/b/a5', 103))).status !== 200);
check('A cannot tie a building to half a warehouse', (await write(a, storesOfA('/b/a5', 1.5))).status !== 200);
check('A cannot tie a building past the square', (await write(a, storesOfA('/b/a3541', 1))).status !== 200);
check('A cannot tie a building by a name', (await write(a, storesOfA('/b/mill', 1))).status !== 200);
check('B cannot tie A’s buildings', (await write(b, storesOfA('/b/a1062', 1))).status !== 200);
check('A unties the building', (await write(a, storesOfA('/b/a1062', null))).status === 200);
check('Players can read whether buildings can be tied', (await read(b, 'features/bind')).status === 200);
check('A stores crops again before the wipe', (await write(a, cropsOfA(square('3')))).status === 200);
check('A sets a slot again before the wipe', (await write(a, slotOfA(1062, 1))).status === 200);
check('A stores things again before the wipe', (await write(a, { ...itemsOfA(square('a')), ...clockOfA({ '.sv': 'timestamp' }) })).status === 200);
const everything = { halls: null, countries: null, zones: null, forest: null, stone: null, grove: null, folk: null, meals: null, staff: null, items: null, clock: null, crops: null, stores: null, gather: null, ways: null };
check('A player cannot wipe the map', (await write(b, everything)).status !== 200);
check('A player cannot wipe the felled trees', (await write(b, { forest: null })).status !== 200);
check('A player cannot wipe the mined stone', (await write(b, { stone: null })).status !== 200);
check('A player cannot wipe the grove', (await write(b, { grove: null })).status !== 200);
check('A player cannot wipe who was born when', (await write(b, { folk: null })).status !== 200);
check('A player cannot wipe the meals', (await write(b, { meals: null })).status !== 200);
check('A player cannot wipe the things', (await write(b, { items: null })).status !== 200);
check('A player cannot wipe the crops', (await write(b, { crops: null })).status !== 200);
check('A player cannot wipe the warehouses', (await write(b, { stores: null })).status !== 200);
check('A player cannot wipe the marks to gather', (await write(b, { gather: null })).status !== 200);
check('A player cannot wipe road past the border', (await write(b, { ways: null })).status !== 200);
check('The admin wipes the map', (await write(admin, everything)).status === 200);
check(
  'Felled trees, slots, things and work times are gone too',
  (await read(a, 'forest')).body === null && (await read(a, 'staff')).body === null && (await read(a, 'items')).body === null && (await read(a, 'clock')).body === null,
);
check('Crops and warehouses are gone too', (await read(a, 'crops')).body === null && (await read(a, 'stores')).body === null);
check('Marks to gather and road past the border are gone too', (await read(a, 'gather')).body === null && (await read(a, 'ways')).body === null);
check('Mined stone is gone too', (await read(a, 'stone')).body === null);
check('The grove is gone too', (await read(a, 'grove')).body === null);
check('Who was born when is gone too', (await read(a, 'folk')).body === null);
check('The meals are gone too', (await read(a, 'meals')).body === null);
check(
  'The map is empty after the wipe',
  (await read(a, 'halls')).body === null && (await read(a, 'countries')).body === null && (await read(a, 'zones')).body === null,
);
check('A can found again after the wipe', (await write(a, founding(a, 1000, 400))).status === 200);
check('Things of a hall that is gone cannot be stored', (await write(b, { [`items/${b.uid}/28_11`]: square('a') })).status !== 200);

// Countries that die out: their halls fall into ruins, their borders go, and their players found new ones.
const d = await signUp(`d${stamp}@test.dev`);
const fellOf = (key, at, name) => ({ [`halls/${key}/fell`]: at, ...(name === undefined ? {} : { [`halls/${key}/name`]: name }) });
check('Players can see that ruins are kept', (await read(a, 'features/ruins')).status === 200);
check('B settles next to A', (await write(b, founding(b, 1034, 400))).status === 200);
check('B marks zones', (await write(b, { [`zones/${b.uid}/28_11`]: zones('0', '5'), [`folk/${b.uid}/28_11`]: '0.1' })).status === 200);
check('A cannot found a second country while theirs lives', (await write(a, founding(a, 5000, 2000))).status !== 200);
check('B cannot mark A’s living country fallen', (await write(b, fellOf('27_11', Date.now() - 1000))).status !== 200);
check('A cannot mark their country fallen in the future', (await write(a, fellOf('27_11', Date.now() + 3600_000))).status !== 200);
check('A cannot mark it fallen at a fraction of a millisecond', (await write(a, fellOf('27_11', Date.now() - 1000.5))).status !== 200);
check('A cannot mark it fallen with a name not its own', (await write(a, fellOf('27_11', Date.now() - 1000, 'Інша'))).status !== 200);
check('A cannot give a name without the fall', (await write(a, { 'halls/27_11/name': 'Країна' })).status !== 200);
check('A cannot change their hall otherwise', (await write(a, { 'halls/27_11/col': 1001 })).status !== 200);
const fellA = Date.now() - 5000;
check('A’s last person died: A marks their country fallen, with its name', (await write(a, fellOf('27_11', fellA, 'Країна'))).status === 200);
const ruinA = (await read(b, 'halls/27_11')).body;
check('Everyone sees when it fell, and its name', ruinA?.fell === fellA && ruinA?.name === 'Країна' && ruinA?.uid === a.uid);
check('Nobody takes the fall back', (await write(a, { 'halls/27_11/fell': null })).status !== 200);
check('Nobody changes when it fell', (await write(a, fellOf('27_11', fellA - 5))).status !== 200);
check('Nobody renames the ruins', (await write(a, { 'halls/27_11/name': 'Інша' })).status !== 200);
check('Nothing more is stored for a fallen hall', (await write(a, { [`zones/${a.uid}/27_11`]: zones() })).status !== 200);
check('Nor born there', (await write(a, { [`folk/${a.uid}/27_11`]: '0.1' })).status !== 200);
check('A’s people fetch what their fallen hall left lying about', (await write(a, { [`items/${a.uid}/27_11`]: '0'.repeat(ZONE_CELLS - 1) + 'c' })).status === 200);
check('Nobody else touches what lies in A’s ruins', (await write(b, { [`items/${a.uid}/27_11`]: '0'.repeat(ZONE_CELLS) })).status !== 200);
check('What a fallen hall left may be taken away', (await write(a, { [`items/${a.uid}/27_11`]: null })).status === 200);
check('Its border is gone: C founds right by the ruins', (await write(c, founding(c, 1000, 432))).status === 200);
check('A cannot found too close to C’s living country', (await write(a, founding(a, 1010, 445))).status !== 200);
check('A founds a new country elsewhere', (await write(a, founding(a, 2000, 900, { country: { name: 'Нова' } }))).status === 200);
check('A’s country is the new one', (await read(a, `countries/${a.uid}/capital`)).body === '55_25' && (await read(a, `countries/${a.uid}/name`)).body === 'Нова');
check('A cannot found a third country while the new one lives', (await write(a, founding(a, 3000, 900))).status !== 200);
check('A’s ruins stand on', (await read(a, 'halls/27_11/fell')).body === fellA);
// A country whose player never came back: anyone marks it fallen once nobody can be alive there, at just that moment.
const longAgo = Date.now() - ABANDONED_MS - 120_000;
await fetch(`${DB}/.json?${NS}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify({ [`clock/${b.uid}/28_11`]: longAgo }) });
check('C cannot mark B’s abandoned country fallen at another moment', (await write(c, fellOf('28_11', longAgo + ABANDONED_MS + 1))).status !== 200);
check('C cannot mark it fallen with another name', (await write(c, fellOf('28_11', longAgo + ABANDONED_MS, 'Інша'))).status !== 200);
check('C marks B’s abandoned country fallen when nobody can be alive there', (await write(c, fellOf('28_11', longAgo + ABANDONED_MS, 'Країна'))).status === 200);
const atNew = (await read(a, 'halls/55_25/at')).body;
check('Nobody marks a country just founded as abandoned', (await write(c, fellOf('55_25', atNew + ABANDONED_MS))).status !== 200);
check('Nor a living one at any time', (await write(c, fellOf('55_25', Date.now() - 1000))).status !== 200);
check(
  'B founds again in place of their ruins, taking away what was left there',
  (
    await write(b, {
      ...founding(b, 1030, 410),
      [`zones/${b.uid}/28_11`]: null,
      [`folk/${b.uid}/28_11`]: null,
      [`meals/${b.uid}/28_11`]: null,
      [`clock/${b.uid}/28_11`]: null,
    })
  ).status === 200,
);
const hallB = (await read(b, 'halls/28_11')).body;
check('B finds what the old country left lying on the new country’s ground', (await write(b, { [`items/${b.uid}/28_11`]: '0'.repeat(ZONE_CELLS - 1) + 'b' })).status === 200);
check('B’s new hall stands where the ruins were, without their fall', hallB?.uid === b.uid && hallB?.col === 1030 && hallB?.fell === undefined && (await read(b, `zones/${b.uid}/28_11`)).body === null);
check('B stores for the new hall again', (await write(b, { [`zones/${b.uid}/28_11`]: zones() })).status === 200);
check('B’s old war is forgotten with their old country: no peace to offer, but it can be declared anew', !(await ok(b, offer(b, 1))) && (await ok(b, turn(b, 1, 1))));
check('D cannot put a town hall on B’s living country', (await write(d, founding(d, 1030, 395))).status !== 200);
check('D founds in place of A’s ruins', (await write(d, founding(d, 975, 400))).status === 200);
check('A’s ruins are gone under D’s hall', (await read(d, 'halls/27_11')).body?.uid === d.uid);
check('A cannot store for that chunk', (await write(a, { [`zones/${a.uid}/27_11`]: zones() })).status !== 200);

// The player whose countries always die out at once: anyone marks theirs fallen at the moment it was founded.
const e = await signUp(`e${stamp}@test.dev`);
const f = await signUp(`f${stamp}@test.dev`);
check('E founds a country', (await write(e, founding(e, 9000, 900, { country: { nick: 'ЗайкаРазвратница' } }))).status === 200);
check('F founds a country named so', (await write(f, founding(f, 9200, 1100, { country: { name: 'Зайка развратница' } }))).status === 200);
const atF = (await read(f, 'halls/255_30/at')).body;
check('C marks F’s country fallen at once too', (await write(c, fellOf('255_30', atF, 'Зайка развратница'))).status === 200);
const atE = (await read(e, 'halls/250_25/at')).body;
check('C cannot mark E’s country fallen at another moment', (await write(c, fellOf('250_25', atE + 1))).status !== 200);
check('C marks E’s country fallen at once, at its founding', (await write(c, fellOf('250_25', atE, 'Країна'))).status === 200);
check('Nobody marks another player’s country fallen at its founding', (await write(c, fellOf('55_25', atNew))).status !== 200);

// Offices of the border (src/districts.ts): cells past the disc a city was founded with, and since when each gives its land.
const h = await signUp(`h${stamp}@test.dev`);
check('H founds a country', (await write(h, founding(h, 11000, 1100))).status === 200);
const ofH = `${h.uid}/${Math.floor(11000 / CHUNK)}_${Math.floor(1100 / CHUNK)}`;
const wide = (fill, last, n = REACH_CELLS) => fill.repeat(n - 1) + last;
check('Offices of the border are kept', (await read(h, 'features/districts')).status === 200);
check('Zones of a city grown past its disc are stored, offices among them', (await write(h, { [`zones/${ofH}`]: wide('0', 'Ý') })).status === 200 && (await write(h, { [`zones/${ofH}`]: zones('0', 'ä') })).status === 200);
check('Zones of any other length or with other letters are not', (await write(h, { [`zones/${ofH}`]: wide('0', '1', 2000) })).status !== 200 && (await write(h, { [`zones/${ofH}`]: wide('0', 'ö') })).status !== 200);
check('What its buildings are of, its warehouses, crops and planted trees too', (await write(h, { [`looks/${ofH}`]: wide('0', '4'), [`stores/${ofH}/cells`]: wide('0', '1'), [`crops/${ofH}`]: wide('0', '1', 2 * REACH_CELLS), [`grove/${ofH}/t`]: wide('0', '1') })).status === 200);
check('And its workers, ties, pens and fields by the numbers of far cells', (await write(h, { [`staff/${ofH}/a3540`]: 1, [`stores/${ofH}/b/a2999`]: 102, [`stores/${ofH}/f/a3540`]: REACH_CELLS, [`stores/${ofH}/v/a1089`]: 'p7000', [`herds/${ofH}/s/a32000`]: '1-2' })).status === 200);
check('Not of cells there are none of', (await write(h, { [`staff/${ofH}/a3541`]: 1 })).status !== 200 && (await write(h, { [`stores/${ofH}/f/a5`]: REACH_CELLS + 1 })).status !== 200);
const begins = { '.sv': 'timestamp' };
check('An office begins to give its land', (await write(h, { [`lands/${ofH}/a14`]: begins })).status === 200);
const since = (await read(h, `lands/${ofH}/a14`)).body;
check('Not at another moment, to be there before the others', (await write(h, { [`lands/${ofH}/a15`]: since - 5000 })).status !== 200 && (await write(h, { [`lands/${ofH}/a14`]: since - 1 })).status !== 200);
check('It keeps the moment it began at', (await write(h, { [`lands/${ofH}/a14`]: since })).status === 200);
check('B gives H no land and takes none', (await write(b, { [`lands/${ofH}/a16`]: begins })).status !== 200 && (await write(b, { [`lands/${ofH}/a14`]: null })).status !== 200);
check('Everyone sees whose land it is', (await read(b, 'lands')).status === 200 && (await read(null, 'lands')).status !== 200);
check('An office nobody runs gives none', (await write(h, { [`lands/${ofH}/a14`]: null })).status === 200);

// Purses: a city gets no richer and bigger at once than it can (src/purse.ts).
await publish(rules.replace(/now < \d{13}/g, 'now < 1'));
const g = await signUp(`g${stamp}@test.dev`);
check('G founds a country', (await write(g, founding(g, 12000, 900))).status === 200);
const ofG = `${g.uid}/${Math.floor(12000 / CHUNK)}_${Math.floor(900 / CHUNK)}`;
const lying = (...cells) => cells.join('') + '0'.repeat(ZONE_CELLS - cells.length);
const pays = (kind, w, node, text, t = { '.sv': 'timestamp' }) => write(g, { ...(node ? { [`${node}/${ofG}`]: text } : {}), [`most/${ofG}/${kind}`]: { w, t } });
check('Things are not stored unpaid', (await write(g, { [`items/${ofG}`]: lying('a') })).status !== 200);
check('A warehouse is not filled at once', (await pays('i', 0, 'items', lying(...Array(67).fill('9e')))).status !== 200);
check('Nor by paying at another time', (await pays('i', 0, 'items', lying('a'), Date.now() - 1000)).status !== 200);
// 3 for the small pile, 9 for the big one, 2 and 9 and 7 for the later kinds.
check('What is left in the purse is no more than there was less what was stored', (await pays('i', 371, 'items', lying('a-L', '2a', '9e-7b'))).status !== 200 && (await pays('i', 370, 'items', lying('a-L', '2a', '9e-7b'))).status === 200);
check('One pile instead of another costs nothing', (await pays('i', 370, 'items', lying('b-L', '2e', '9a-7b'))).status === 200);
check('The purse is not filled by itself, nor taken away', (await pays('i', 400)).status !== 200 && (await write(g, { [`most/${ofG}`]: null })).status !== 200);
check('The rest of the purse can be spent', (await pays('i', 0, 'items', lying('b-L', '2e', '9a-7b', ...Array(41).fill('9e')))).status === 200);
check('An empty one buys nothing, however often', (await pays('i', 0, 'items', lying(...Array(48).fill('9e')))).status !== 200 && (await pays('i', 0, 'items', lying(...Array(46).fill('9e')))).status !== 200);
check('What is used up comes back to the purse', (await pays('i', 350, 'items', lying('9e'))).status === 200);
const folkText = (n) => '0' + '.1'.repeat(n);
check('Founders come', (await pays('f', 16, 'folk', folkText(4))).status === 200);
check('A hundred people do not', (await pays('f', 0, 'folk', folkText(104))).status !== 200 && (await write(g, { [`folk/${ofG}`]: folkText(5) })).status !== 200);
check('A child is born', (await pays('f', 15, 'folk', folkText(5))).status === 200);
check('B cannot pay for G', (await write(b, { [`most/${ofG}/i`]: { w: 0, t: { '.sv': 'timestamp' } } })).status !== 200);

console.log(failures ? `\n${failures} rule checks failed` : '\nAll rule checks passed');
process.exit(failures ? 1 : 0);
