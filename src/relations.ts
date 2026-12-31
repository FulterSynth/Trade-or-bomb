// Relations between countries: peace (nothing stored), war and alliance. One
// record for each two players, relations/<uid>/<uid> with the smaller uid
// first, read by everyone:
//   s  the state (PEACE, WAR, ALLIED), by who brought it about, at when;
//   o  what one of them offers the other (END_WAR, ALLY), u who, t when;
//   n  the news of it for both logs, in NEWS_SLOTS places used in turn.
// War is declared by one side and takes effect WAR_DELAY later; it ends in a
// peace both agree to. An alliance needs both, and either may leave it. What
// may follow what is kept by the database rules (see build-rules.ts), so no
// player can end a war, or make an alliance, for another.
//
// A record is about the two countries that stood when it was written: once
// either player founds another country it counts for nothing (see liveAs).

export const PEACE = 0;
export const WAR = 1;
export const ALLIED = 2;
export type State = typeof PEACE | typeof WAR | typeof ALLIED;

/** What one side may offer the other. */
export const END_WAR = 1;
export const ALLY = 2;
export type Proposal = typeof END_WAR | typeof ALLY;

/** From a declaration of war until it takes effect (milliseconds). */
export const WAR_DELAY = 3600_000;

/** What the logs tell of. */
export const DECLARED = 1;
export const MADE_PEACE = 2;
export const MADE_ALLIANCE = 3;
export const LEFT_ALLIANCE = 4;
export const REFUSED_PEACE = 5;
export const REFUSED_ALLIANCE = 6;
/** Not stored: the moment a declared war takes effect. */
export const WAR_BEGAN = 0;
export type NewsKind = typeof WAR_BEGAN | typeof DECLARED | typeof MADE_PEACE | typeof MADE_ALLIANCE | typeof LEFT_ALLIANCE | typeof REFUSED_PEACE | typeof REFUSED_ALLIANCE;

/** Places for news of one relation, named '0'-'9' and 'a'-'f'. */
export const NEWS_SLOTS = 16;

export interface News {
  what: NewsKind;
  by: string;
  t: number;
}

export interface Relation {
  state: State;
  by: string;
  at: number;
  /** What is offered and not answered yet. */
  offer: { what: Proposal; by: string; t: number } | null;
  /** News by its place. */
  news: ReadonlyMap<string, News>;
}

/** Where the relation of two players is kept: the smaller uid first, as the rules compare them. */
export const pairOf = (a: string, b: string): [string, string] => (a < b ? [a, b] : [b, a]);

const isTime = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** A relation as stored, or null when it is not one. */
export function readRelation(raw: unknown): Relation | null {
  const v = raw as Record<string, unknown> | null;
  if (!v || (v.s !== PEACE && v.s !== WAR && v.s !== ALLIED) || typeof v.by !== 'string' || !isTime(v.at)) return null;
  const news = new Map<string, News>();
  for (const [slot, it] of Object.entries((v.n ?? {}) as Record<string, { d?: unknown; u?: unknown; t?: unknown } | null>)) {
    if (it && typeof it.d === 'number' && it.d >= DECLARED && it.d <= REFUSED_ALLIANCE && typeof it.u === 'string' && isTime(it.t)) news.set(slot, { what: it.d as NewsKind, by: it.u, t: it.t });
  }
  const offered = (v.o === END_WAR || v.o === ALLY) && typeof v.u === 'string' && isTime(v.t);
  return { state: v.s, by: v.by, at: v.at, offer: offered ? { what: v.o as Proposal, by: v.u as string, t: v.t as number } : null, news };
}

/** The relation as it is between countries founded at these times (server milliseconds): null once either was founded after it. */
export function liveAs(r: Relation | null | undefined, ...founded: (number | undefined)[]): Relation | null {
  return r && founded.every((t) => r.at >= (t ?? 0)) ? r : null;
}

/** When a war takes effect, or null when there is none. */
export const warFrom = (r: Relation | null): number | null => (r?.state === WAR ? r.at + WAR_DELAY : null);

/** Whether the two are at war by now: a declared war that has taken effect. */
export function fighting(r: Relation | null, now: number): boolean {
  const from = warFrom(r);
  return from !== null && now >= from;
}

/** What a player can do about a relation. */
export type Move = 'war' | 'offer-peace' | 'offer-ally' | 'accept' | 'refuse' | 'withdraw' | 'leave';

/** The moves open to player `me`. */
export function movesOf(r: Relation | null, me: string): Move[] {
  const out: Move[] = [];
  const { offer = null } = r ?? {};
  if (offer) out.push(...(offer.by === me ? (['withdraw'] as const) : (['accept', 'refuse'] as const)));
  const state = r?.state ?? PEACE;
  if (state === PEACE) out.push('war');
  if (state === ALLIED) out.push('leave');
  if (!offer && state !== ALLIED) out.push(state === WAR ? 'offer-peace' : 'offer-ally');
  return out;
}

/** The place for the next piece of news: a free one, or the oldest's. */
export function nextSlot(news: ReadonlyMap<string, News>): string {
  let best = '0';
  let least = Infinity;
  for (let k = 0; k < NEWS_SLOTS; k++) {
    const slot = k.toString(16);
    const t = news.get(slot)?.t ?? -1;
    if (t < least) [best, least] = [slot, t];
  }
  return best;
}

/**
 * What a move writes, by path under the relation; null when it is not open
 * to the player. `stored` is the record as the database has it, `r` the same
 * while it counts (see liveAs); `now` stands for the server's time.
 */
export function changesOf(move: Move, r: Relation | null, stored: Relation | null | undefined, me: string, now: unknown): Record<string, unknown> | null {
  if (!movesOf(r, me).includes(move)) return null;
  const none = { o: null, u: null, t: null };
  const turn = (s: State, what: NewsKind) => ({ s, by: me, at: now, ...none, ...tell(what) });
  const tell = (what: NewsKind) => ({ [`n/${nextSlot(stored?.news ?? new Map())}`]: { d: what, u: me, t: now } });
  switch (move) {
    case 'war':
      return turn(WAR, DECLARED);
    case 'offer-peace':
      return { o: END_WAR, u: me, t: now };
    case 'offer-ally':
      return { ...(r ? {} : { s: PEACE, by: me, at: now }), o: ALLY, u: me, t: now };
    case 'accept':
      return r!.offer!.what === END_WAR ? turn(PEACE, MADE_PEACE) : turn(ALLIED, MADE_ALLIANCE);
    case 'refuse':
      return { ...none, ...tell(r!.offer!.what === END_WAR ? REFUSED_PEACE : REFUSED_ALLIANCE) };
    case 'withdraw':
      return none;
    case 'leave':
      return turn(PEACE, LEFT_ALLIANCE);
  }
}

/** The news of a relation since `since`, with the moment a war took effect among them. */
export function newsOf(r: Relation, since: number, now: number): News[] {
  const out = [...r.news.values()].filter((it) => it.t >= since);
  const from = warFrom(r);
  if (from !== null && from >= since && from <= now) out.push({ what: WAR_BEGAN, by: r.by, t: from });
  return out;
}

/** What the log says of a piece of news, before and after the other player's name; `mine`: the player did it; `from`: when a war declared takes effect, in words. */
export function newsText(what: NewsKind, mine: boolean, from: string): [string, string] {
  switch (what) {
    case WAR_BEGAN:
      return ['Почалася війна з гравцем ', ''];
    case DECLARED:
      return mine ? ['Ви оголосили війну гравцю ', `. Початок ${from}`] : ['', ` оголосив вам війну. Початок ${from}`];
    case MADE_PEACE:
      return ['Мир! Війну закінчено з гравцем ', ''];
    case MADE_ALLIANCE:
      return ['Ви тепер у союзі з гравцем ', ''];
    case LEFT_ALLIANCE:
      return mine ? ['Ви розірвали союз із гравцем ', ''] : ['', ' розірвав союз із вами'];
    case REFUSED_PEACE:
      return mine ? ['Ви відмовили в мирі гравцю ', ''] : ['', ' відмовив вам у мирі'];
    case REFUSED_ALLIANCE:
      return mine ? ['Ви відмовили в союзі гравцю ', ''] : ['', ' відмовив вам у союзі'];
  }
}

/** What the log says of an offer nobody has answered yet. */
export function offerText(what: Proposal, mine: boolean): [string, string] {
  const thing = what === END_WAR ? 'мир' : 'союз';
  return mine ? [`Ви запропонували ${thing} гравцю `, '. Чекаємо відповіді'] : ['', ` пропонує вам ${thing}`];
}
