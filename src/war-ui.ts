import { type Arms, armed, armsOf, fight, type Fighter, groundText, handOut } from './battle';
import { hexToRgb } from './colors';
import { mustered, musterOf, withArmy } from './army';
import type { Country, Game } from './game';
import { copyFolk, encodeMeals, fedFloorOf, feedFrom, GROW_UP, HEALTH, healthAt, hurt, killed, lifeOf, shownHealth } from './folk';
import { BOW, SPEAR, SWORD, totalOf } from './items';
import type { Town } from './people';
import { fighting, warFrom } from './relations';
import type { FighterDraw } from './renderer';
import { WEAPONS } from './smithy';
import { type Hall, wrapDx } from './territory';
import {
  armsHome,
  arrives,
  ATTACK,
  type Battle,
  BATTLE_SHOWN,
  battleText,
  DEFEND,
  figuresOf,
  FIT,
  GENERAL_POST,
  GENERAL_RESTS,
  homeAt,
  marchTime,
  mightOf,
  MOST_FIGHTERS,
  outOf,
  phaseOf,
  type Stance,
  stanceOf,
  STRONGER,
  tollOf,
} from './war';
import { allJobCounts, ARMY, GENERAL, type Jobs } from './work';

// Armies in the player's browser (see war.ts): it sends them, sees to those
// of every country it runs (whom they meet, their dead and wounded, their
// weapons, what the general does by themselves), and shows it all: the
// window of an attack, the general in the town hall window and the log.

/** What this needs of the rest of the interface. */
export interface WarHost {
  game: Game;
  town(key: string): Town | null;
  adults(hall: Hall): number;
  jobs(hall: Hall): Partial<Jobs> | null;
  posts(hall: Hall): Map<number, number>;
  commanders(hall: Hall): number[];
  toast(text: string, error?: boolean, ms?: number): void;
  open(modal: HTMLElement): void;
  close(modal: HTMLElement): void;
  when(t: number): string;
  /** The picture of a kind of thing, and its colour. */
  look(kind: number): { icon: string; color: string };
  /** Something changed that other windows show. */
  changed(): void;
}

export interface WarNews {
  battle: Battle;
  country: Country | undefined;
  mine: boolean;
  t: number;
  text: [string, string];
  bad: boolean;
  /** Not over yet: it stands on top. */
  now: boolean;
  back: boolean;
}

export const SWORDS_ICON =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4l12 12M20 4L8 16M13.5 18.5l5-5M16 16l4 4M10.5 18.5l-5-5M8 16l-4 4"/></svg>';
const SHIELD_ICON =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l7 2.6v5.2c0 4.4-2.9 7.6-7 9.2-4.1-1.6-7-4.8-7-9.2V6.1z"/></svg>';
/** The general as on the map: purple with a red dot. */
export const GENERAL_ICON = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#7b4fc9" stroke="#fff" stroke-width="2.4"/><circle cx="12" cy="12" r="4" fill="#b02a30"/></svg>';
const PLUS = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const HAND_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 11V9.5a2 2 0 0 1 4 0V8a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v5.5a5.5 5.5 0 0 1-5.5 5.5H11a5 5 0 0 1-5-5z"/><path d="M10 9.5V12M14 9v3"/></svg>';
const ARM_NAMES: Record<number, string> = { [SWORD]: 'Мечі', [SPEAR]: 'Списи', [BOW]: 'Луки' };

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const minutes = (ms: number) => `${Math.max(1, Math.round(ms / 60_000))}\u00a0хв`;
/** Tries given to a write that must come through before a country is lived on. */
const TRIES = 3;
const RETRY_AFTER = 3000;
/** How long before an army is there it is settled whom it meets (milliseconds). */
const MEET_BEFORE = 4000;

export class WarRoom {
  private readonly modal = byId('attack-window');
  private readonly body = byId('attack-body');
  private busy = false;
  private readonly failed = new Map<string, number>();
  /** After a write that failed, the next one waits until then (page milliseconds): a country only just taken on may not be this page's yet for the server. */
  private rests = 0;
  private readonly said = new Set<string>();
  /** The attack being made ready: against which hall, how many go, and the weapons picked for them. */
  private plan: { key: string; n: number; arms: Arms } | null = null;
  /** When each country's general last looked round (page milliseconds). */
  private looked = 0;

  constructor(private readonly host: WarHost) {
    byId('attack-close').addEventListener('click', () => host.close(this.modal));
    this.body.addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]');
      if (act && !act.disabled) this.act(act.dataset.act!, act.dataset.id ?? '');
    });
    this.body.addEventListener('input', (e) => {
      if (!this.plan || (e.target as HTMLElement).id !== 'attack-count') return;
      this.plan.n = Number((e.target as HTMLInputElement).value);
      this.show();
    });
    byId('hall-general').addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-general]');
      if (act && !act.disabled) this.order(Number(act.dataset.general));
    });
  }

  get window(): HTMLElement {
    return this.modal;
  }

  // Who fights

  /** The soldiers of a country fit to fight at `now`: as its town has them where this browser shows it, otherwise as the database has the country. */
  private soldiers(hall: Hall, now: number): Omit<Fighter, 'arm'>[] {
    const town = this.host.town(hall.key);
    if (town?.caughtUp && this.host.game.leads(hall)) return town.fighters(now).slice(0, MOST_FIGHTERS);
    return this.stored(hall, now);
  }

  private stored(hall: Hall, now: number): Omit<Fighter, 'arm'>[] {
    const { game } = this.host;
    const folk = game.folkOf(hall);
    if (!folk) return [];
    const t = now / 1000;
    const meals = game.mealsOf(hall);
    const out = outOf(game.battles.values(), hall.key, now);
    const posts = this.host.posts(hall);
    const own = allJobCounts(this.host.adults(hall), withArmy(this.host.jobs(hall), posts));
    let n = mustered(own, musterOf(own, posts, this.host.commanders(hall), game.raids.get(hall.key)?.size ?? 0, { thieves: 0, since: null }, 0))[ARMY];
    const list: Omit<Fighter, 'arm'>[] = [];
    // Which of the grown-ups they are is not stored: the young ones. Those off with an army are soldiers too.
    n -= [...out.keys()].filter((id) => this.alive(hall, folk, meals, id, t)).length;
    for (let k = folk.born.length - 1; k >= 0 && list.length < Math.min(n, MOST_FIGHTERS); k--) {
      const id = folk.first + k;
      if (out.has(id) || t - folk.born[k] < GROW_UP || !this.alive(hall, folk, meals, id, t)) continue;
      const hp = shownHealth(healthAt(undefined, meals?.wounds?.get(id), t));
      if (hp < FIT) continue;
      const turn = list.length * 2.4;
      list.push({ id, hp: Math.min(HEALTH, hp), x: 0.5 + 3 * Math.cos(turn), y: 0.5 + 3 * Math.sin(turn), general: false });
    }
    if (list.length && stanceOf(game.staffOf(hall)) && ![...game.battles.values()].some((b) => b.from === hall.key && now < homeAt(b) && b.army.some((f) => f.general))) list[0].general = true;
    return list;
  }

  /** Whether somebody listed has not died by `t` of old age or killed (nobody has reckoned yet what those of a country left alone ate). */
  private alive(hall: Hall, folk: { first: number; born: number[] }, meals: ReturnType<Game['mealsOf']>, id: number, t: number): boolean {
    const born = folk.born[id - folk.first];
    if (born === undefined || born > t || t >= born + lifeOf(hall.key, id)) return false;
    const fed = meals?.fed[id - meals.first];
    return !(killed(fed, meals?.wounds?.get(id)) && t >= fed!);
  }

  private stock(hall: Hall): Arms {
    const items = this.host.game.itemsOf(hall);
    return Object.fromEntries(WEAPONS.map((kind) => [kind, items ? totalOf(items, kind) : 0]));
  }

  /** Those who would defend a hall now, each with the weapon they would take from its warehouses. */
  private defence(hall: Hall, now: number): Fighter[] {
    const who = this.soldiers(hall, now);
    return armed(who, handOut(who.length, this.stock(hall)));
  }

  // What the rest of the interface asks

  /** Who of a hall's country is away from it or fights by its hall; null for nobody. */
  out(hall: { key: string }): ReturnType<typeof outOf> | null {
    const { game } = this.host;
    if (!game.battles.size) return null;
    const out = outOf(game.battles.values(), hall.key, game.now());
    return out.size ? out : null;
  }

  /** Whether something of a battle is still to be put into a country's records before its people live on through the time away. */
  waits(hall: Hall): boolean {
    const { game } = this.host;
    if (!game.leads(hall)) return false;
    const now = game.now();
    for (const b of game.battles.values()) {
      if ((this.failed.get(b.id) ?? 0) >= TRIES || now < arrives(b)) continue;
      if ((b.hall === hall.key && !b.foeTold) || (b.from === hall.key && !b.told)) return true;
    }
    return false;
  }

  /** Everyone of the armies to draw. */
  figures(): FighterDraw[] {
    const { game } = this.host;
    const now = game.now();
    const out: FighterDraw[] = [];
    for (const b of game.battles.values()) {
      const [from, hall] = [game.halls.get(b.from), game.halls.get(b.hall)];
      if (!from || !hall || now > homeAt(b) + 40 * 60_000) continue;
      const [own, foe] = [game.countryOf(from), game.countryOf(hall)];
      if (!own || !foe) continue;
      for (const f of figuresOf(b, { dx: wrapDx(from.col - hall.col), dy: from.row - hall.row }, now)) {
        const c = f.attacker ? own : foe;
        out.push({ x: hall.col + f.x, y: hall.row + f.y, job: f.fighter.general ? GENERAL : ARMY, load: f.fighter.arm, work: f.strikes, walks: f.walks, alpha: f.alpha, health: f.hp, dead: f.dead, color: hexToRgb(c.color), inner: hexToRgb(c.inner ?? c.color) });
      }
    }
    return out;
  }

  /** The button of crossed swords beside a cell of a country at war with the player's. */
  actions(hall: Hall): { label: string; icon: string; run: () => void }[] {
    const { game } = this.host;
    if (!game.myHall || hall.uid === game.user?.uid || warFrom(game.relationWith(hall.uid)) === null) return [];
    return [{ label: 'Напасти', icon: SWORDS_ICON, run: () => this.open(hall) }];
  }

  /** What the log tells of the player's battles. */
  news(now: number): WarNews[] {
    const { game } = this.host;
    const me = game.user?.uid;
    const out: WarNews[] = [];
    for (const b of game.battles.values()) {
      const mine = b.uid === me;
      if (!mine && b.foe !== me) continue;
      const phase = phaseOf(b, now);
      const t = b.back ?? (b.met && phase !== 'fight' ? arrives(b) + b.met.seconds * 1000 : phase === 'out' ? b.at : arrives(b));
      const text = battleText(b, mine, now, this.host.when);
      if (!text || now - t > BATTLE_SHOWN) continue;
      const on = phase === 'out' || phase === 'waits' || phase === 'fight';
      out.push({ battle: b, country: game.countries.get(mine ? b.foe : b.uid), mine, t, text, bad: on ? !mine : !!b.met && b.met.taken !== mine, now: on, back: mine && phase === 'out' && !b.met });
    }
    return out;
  }

  recall(b: Battle): void {
    if (b.met || phaseOf(b, this.host.game.now()) !== 'out') return;
    this.write(b.id, this.host.game.callBack(b), () => this.host.toast('Військо повертається додому.'));
  }

  // The window of an attack

  open(hall: Hall): void {
    const mine = this.host.game.myHall;
    if (!mine) return;
    const n = this.soldiers(mine, this.host.game.now()).length;
    this.plan = { key: hall.key, n, arms: {} };
    this.host.open(this.modal);
    this.show();
  }

  private act(act: string, id: string): void {
    const { plan } = this;
    if (!plan) return;
    if (act === 'go') void this.send();
    else if (act === 'recall') {
      const b = this.host.game.battles.get(id);
      if (b) this.recall(b);
    } else {
      // A weapon more or less.
      const kind = Number(id);
      plan.arms[kind] = Math.max(0, (plan.arms[kind] ?? 0) + (act === 'more' ? 1 : -1));
    }
    this.show();
  }

  /** The weapons those who go take: as the general hands them out, or as the player picked (no more than there are, one each). */
  private armsFor(n: number, stock: Arms, general: boolean): Arms {
    if (general) return handOut(n, stock);
    const out: Arms = {};
    let left = n;
    for (const kind of WEAPONS) {
      out[kind] = Math.min(left, stock[kind] ?? 0, this.plan?.arms[kind] ?? 0);
      left -= out[kind];
    }
    return out;
  }

  private chips(arms: Arms, n: number): string {
    const held = WEAPONS.reduce((sum, kind) => sum + (arms[kind] ?? 0), 0);
    const chip = (icon: string, color: string, count: number, name: string) => `<span class="army-chip" style="--job:${color}" title="${name}"><span class="job-icon" aria-hidden="true">${icon}</span><b aria-label="${name}: ${count}">${count}</b></span>`;
    return `<div class="army-chips">${WEAPONS.map((kind) => chip(this.host.look(kind).icon, this.host.look(kind).color, arms[kind] ?? 0, ARM_NAMES[kind])).join('')}${chip(HAND_ICON, '#6b7783', Math.max(0, n - held), 'Без зброї')}</div>`;
  }

  show(): void {
    if (this.modal.hidden) return;
    const { game } = this.host;
    const { plan } = this;
    const mine = game.myHall;
    const hall = plan && game.halls.get(plan.key);
    const country = hall && game.countryOf(hall);
    const r = hall ? game.relationWith(hall.uid) : null;
    const from = warFrom(r);
    if (!plan || !mine || !hall || !country || from === null) {
      this.host.close(this.modal);
      return;
    }
    const now = game.now();
    byId('attack-to').textContent = `${country.name} (${country.nick})`;
    const foes = this.defence(hall, now);
    const all = this.soldiers(mine, now);
    const general = all.some((f) => f.general);
    plan.n = Math.min(plan.n, all.length);
    const stock = this.stock(mine);
    const arms = this.armsFor(plan.n, stock, general);
    const held = WEAPONS.reduce((n, kind) => n + arms[kind], 0);
    const rows: string[] = [];
    const going = [...game.battles.values()].find((b) => b.from === mine.key && b.hall === hall.key && now < homeAt(b));
    if (going) {
      const phase = phaseOf(going, now);
      const says = phase === 'out' ? `Ваше військо в дорозі: ${going.army.length}. Буде там ${this.host.when(arrives(going))}.` : phase === 'back' ? 'Ваше військо повертається додому.' : 'Йде бій за ратушу.';
      rows.push(`<p class="relation-ask">${says}</p>`);
      if (phase === 'out') rows.push(`<div class="relation-buttons"><button type="button" class="button secondary relation-button" data-act="recall" data-id="${going.id}"><span>Відкликати</span></button></div>`);
    }
    rows.push(`<div class="army-side" style="--job:#c8412c"><strong>Захисників: ${foes.length}</strong>${this.chips(armsOf(foes), foes.length)}</div>`);
    if (!going) {
      rows.push(
        `<div class="army-side" style="--job:#2f6fd0"><strong>Ваших піде: <output>${plan.n}</output> з ${all.length}</strong>` +
          `<input type="range" id="attack-count" min="0" max="${all.length}" step="1" value="${plan.n}" aria-label="Скільки солдатів піде"${all.length ? '' : ' disabled'}>` +
          (general
            ? `${this.chips(arms, plan.n)}<small>Військо веде генерал, зброю роздає він.</small>`
            : `<div class="army-arms">${WEAPONS.map((kind) => {
                const look = this.host.look(kind);
                return (
                  `<div class="army-arm" style="--job:${look.color}"><span class="job-icon" aria-hidden="true">${look.icon}</span><span>${ARM_NAMES[kind]}</span>` +
                  `<button type="button" class="round-step" data-act="less" data-id="${kind}" aria-label="Менше"${arms[kind] ? '' : ' disabled'}>−</button><b>${arms[kind]}/${stock[kind]}</b>` +
                  `<button type="button" class="round-step" data-act="more" data-id="${kind}" aria-label="Більше"${arms[kind] < (stock[kind] ?? 0) && held < plan.n ? '' : ' disabled'}>+</button></div>`
                );
              }).join('')}</div>`) +
          '</div>',
      );
      const begun = fighting(r, now);
      const note = !begun
        ? `Війна почнеться ${this.host.when(from)}.`
        : !all.length
          ? 'У вас немає солдатів, здатних битися. Набирають їх у казармі.'
          : `Дорога триває ${minutes(marchTime(mine, hall))}. Поранені тікають додому, вбиті гинуть назавжди. Захоплювати міста ще не можна: переможці повернуться додому.`;
      rows.push(`<p class="army-note">${note}</p>`);
      rows.push(`<div class="relation-buttons"><button type="button" class="button danger relation-button" data-act="go"${begun && plan.n && !this.busy && game.battlesReady ? '' : ' disabled'}>${SWORDS_ICON}<span>В атаку</span></button></div>`);
      if (!game.battlesReady) rows.push('<p class="army-note">Поки не можна: сервер гри ще не оновлено.</p>');
    }
    this.fill(this.body, rows.join(''));
  }

  /** Fills in what changed, leaving the slider alone while it is dragged. */
  private fill(box: HTMLElement, html: string): void {
    if (box.dataset.html === html) return;
    const dragged = document.activeElement?.id === 'attack-count' ? (document.activeElement as HTMLInputElement) : null;
    box.dataset.html = html;
    if (!dragged || !box.contains(dragged)) {
      box.innerHTML = html;
      return;
    }
    const next = document.createElement('div');
    next.innerHTML = html;
    const slider = next.querySelector<HTMLInputElement>('#attack-count');
    if (!slider) {
      box.innerHTML = html;
      return;
    }
    // Everything round the slider is new, the slider the same.
    const old = dragged.closest('.army-side')!;
    const side = slider.closest('.army-side')!;
    old.querySelector('strong')!.replaceWith(side.querySelector('strong')!);
    while (dragged.nextSibling) dragged.nextSibling.remove();
    while (slider.nextSibling) old.append(slider.nextSibling);
    dragged.max = slider.max;
    while (old.nextSibling) old.nextSibling.remove();
    while (side.nextSibling) box.append(side.nextSibling);
  }

  private async send(): Promise<void> {
    const { game } = this.host;
    const { plan } = this;
    const mine = game.myHall;
    const hall = plan && game.halls.get(plan.key);
    if (!plan || !mine || !hall || this.busy || !plan.n) return;
    const now = game.now();
    const all = this.soldiers(mine, now);
    // The general first, then the healthiest.
    const who = all.sort((a, b) => Number(b.general) - Number(a.general) || b.hp - a.hp).slice(0, plan.n);
    const arms = this.armsFor(who.length, this.stock(mine), who.some((f) => f.general));
    if (await this.march(mine, hall, who, arms)) {
      this.host.toast('Військо вирушило.\nЩо з ним, видно в журналі.', false, 5000);
      this.host.close(this.modal);
    } else this.host.toast('Військо не вийшло. Спробуйте ще раз за мить.', true);
  }

  private async march(from: Hall, to: Hall, who: Omit<Fighter, 'arm'>[], arms: Arms): Promise<boolean> {
    const { game } = this.host;
    const town = this.host.town(from.key);
    if (!who.length || !town?.caughtUp || !game.leads(from) || !game.atWar(from.uid, to.uid)) return false;
    const some = WEAPONS.some((kind) => (arms[kind] ?? 0) > 0);
    if (some && !town.takeArms(arms)) return false;
    this.busy = true;
    try {
      await game.sendArmy(from, to, armed(who, arms), some ? town.itemsNow() : null);
      return true;
    } catch (error) {
      console.error(error);
      if (some) town.putArms(arms);
      return false;
    } finally {
      this.busy = false;
      this.host.changed();
    }
  }

  // The general in the town hall window

  private order(stance: number): void {
    const { game } = this.host;
    const hall = game.myHall;
    if (!hall) return;
    const was = stanceOf(game.staffOf(hall));
    if (stance === was) return;
    if (!was && this.host.adults(hall) < 1) {
      this.host.toast('Для генерала потрібен дорослий.', true);
      return;
    }
    game.setStaff(hall, GENERAL_POST, stance).then(
      () => {
        if (!was && stance) this.host.toast('Генерал тепер керує військом.\nВиберіть, що для нього головне: захист чи агресія. Війну оголошуєте лише ви.', false, 6000);
      },
      (error) => {
        console.error(error);
        this.host.toast('Сервер цього не зберіг. Спробуйте ще раз.', true);
      },
    );
  }

  showGeneral(hall: Hall): void {
    const { game } = this.host;
    const box = byId('hall-general');
    const mine = hall.uid === game.user?.uid;
    const stance = stanceOf(game.staffOf(hall));
    box.hidden = (!mine && !stance) || (mine && !game.staffReady);
    if (box.hidden) return;
    const pick = (to: Stance, icon: string, name: string) => `<button type="button" class="stance" data-general="${to}" aria-pressed="${stance === to}"${mine ? '' : ' disabled'}>${icon}<span>${name}</span></button>`;
    const n = this.soldiers(hall, game.now()).length;
    const says = stance === ATTACK ? 'Виходить назустріч ворогу. Під час війни сам веде військо на міста, де воно сильніше.' : 'Тримає військо біля ратуші й б\'є тих, хто прийшов.';
    const html =
      `<div class="slots-boss"><strong>Генерал</strong><div class="slots"><button type="button" class="slot ${stance ? 'filled general' : 'empty'}" style="--job:#7b4fc9" data-general="${stance ? 0 : DEFEND}" aria-pressed="${!!stance}" aria-label="${stance ? 'Генерал є, натисніть, щоб зняти' : 'Генерала немає, натисніть, щоб найняти'}"${mine ? '' : ' disabled'}>${stance ? GENERAL_ICON : PLUS}</button></div></div>` +
      (stance ? `<div class="stances" role="group" aria-label="Що головне для генерала">${pick(DEFEND, SHIELD_ICON, 'Захист')}${pick(ATTACK, SWORDS_ICON, 'Агресія')}</div>` : '') +
      (stance && mine ? `<small>${says}</small><small class="army-stock">Солдатів у місті: ${n}. Зброя на складах:</small>${this.chipsOf(this.stock(hall))}` : '');
    this.fill(box, html);
  }

  private chipsOf(stock: Arms): string {
    return `<div class="army-chips">${WEAPONS.map((kind) => `<span class="army-chip" style="--job:${this.host.look(kind).color}" title="${ARM_NAMES[kind]}"><span class="job-icon" aria-hidden="true">${this.host.look(kind).icon}</span><b aria-label="${ARM_NAMES[kind]}: ${stock[kind] ?? 0}">${stock[kind] ?? 0}</b></span>`).join('')}</div>`;
  }

  // What this browser sees to

  /** One thing at a time, of the countries this page runs. Called often. */
  run(): void {
    const { game } = this.host;
    if (this.busy || Date.now() < this.rests || !game.battlesReady || !game.settled || game.status !== 'ready') return;
    const now = game.now();
    this.warn(now);
    for (const b of game.battles.values()) {
      if ((this.failed.get(b.id) ?? 0) >= TRIES) continue;
      const from = game.halls.get(b.from);
      const hall = game.halls.get(b.hall);
      const [runsFrom, runsHall] = [!!from && game.leads(from), !!hall && game.leads(hall)];
      if (!runsFrom && !runsHall) continue;
      const phase = phaseOf(b, now);
      // Peace was made, or the other country is no more: they turn back.
      if (phase === 'out' && !b.met && runsFrom && (!hall || !game.atWar(b.uid, b.foe, now))) return this.write(b.id, game.callBack(b));
      // A moment before they are there, so that the battle begins as they come.
      if (!b.met && b.back === null && now > arrives(b) - MEET_BEFORE) {
        // Those who run the country attacked know best who is there: they go first.
        const held = game.hosts.get(b.hall);
        if (!runsHall && held && held.until > now && now - arrives(b) < 20_000) continue;
        const town = hall && this.host.town(hall.key);
        // Its people just being brought up to now: as stored.
        const defenders = hall ? (runsHall && town?.caughtUp ? this.defence(hall, now) : this.storedDefence(hall, arrives(b))) : [];
        const sally = !!hall && stanceOf(game.staffOf(hall)) === ATTACK && defenders.some((f) => f.general);
        const ground = groundText(hall ? game.zonesOf(hall) : null);
        const angle = hall && from ? Math.atan2(from.row - hall.row, wrapDx(from.col - hall.col)) : 0;
        return this.write(b.id, game.meetArmy(b, defenders, sally, ground, fight(b.army, defenders, ground, angle, sally, b.id)));
      }
      if (b.met && runsFrom && !b.told && this.tell(b, from!, true)) return;
      if (b.met && runsHall && !b.foeTold && this.tell(b, hall!, false)) return;
      if (phase === 'over' && runsFrom && !b.home) {
        const town = this.host.town(b.from);
        if (!town?.caughtUp) continue;
        const arms = armsHome(b);
        const some = Object.keys(arms).length > 0;
        if (some) town.putArms(arms);
        return this.write(b.id, game.armyHome(b, from!, some ? town.itemsNow() : null), undefined, () => some && town.takeArms(arms));
      }
      if (phase === 'over' && now - homeAt(b) > BATTLE_SHOWN && (b.back !== null || ((b.told || !from) && (b.foeTold || !hall))) && (b.home || !from)) return this.write(b.id, game.forgetBattle(b));
    }
    if (Date.now() - this.looked < 10_000) return;
    this.looked = Date.now();
    for (const hall of game.halls.values()) if (game.leads(hall) && stanceOf(game.staffOf(hall)) === ATTACK && this.lead(hall, now)) return;
  }

  private storedDefence(hall: Hall, now: number): Fighter[] {
    const who = this.stored(hall, now);
    return armed(who, handOut(who.length, this.stock(hall)));
  }

  /** Puts the dead and wounded of one side into its country's record of meals. False when that has to wait. */
  private tell(b: Battle, hall: Hall, attackers: boolean): boolean {
    const { game } = this.host;
    const town = this.host.town(hall.key);
    const toll = tollOf(b, attackers);
    let meals: string | null = null;
    if (town?.caughtUp) meals = town.suffer(toll);
    else {
      const folk = game.folkOf(hall);
      if (folk && game.mealsReady) {
        const created = game.countryOf(hall)?.created;
        const f = feedFrom(copyFolk(folk), game.mealsOf(hall) ?? null, fedFloorOf(typeof created === 'number' ? created / 1000 : null));
        for (const { id, hp, t } of toll) hurt(f, id, t, hp, true);
        meals = encodeMeals(f);
      }
    }
    this.write(b.id, game.tellToll(b, hall, attackers, meals));
    return true;
  }

  /** A general told to attack leads the army against a city of the enemy, when it is the stronger one. True when it went. */
  private lead(hall: Hall, now: number): boolean {
    const { game } = this.host;
    if (!this.host.town(hall.key)?.caughtUp) return false;
    for (const b of game.battles.values()) if (b.from === hall.key && now < homeAt(b) + GENERAL_RESTS) return false;
    // Not while somebody comes for their own city.
    for (const b of game.battles.values()) if (b.hall === hall.key && ['out', 'waits', 'fight'].includes(phaseOf(b, now))) return false;
    const who = this.soldiers(hall, now).filter((f) => f.general || f.hp >= 2 * FIT);
    if (!who.some((f) => f.general)) return false;
    const arms = handOut(who.length, this.stock(hall));
    const might = mightOf(armed(who, arms));
    const goals = [...game.halls.values()]
      .filter((it) => it.uid !== hall.uid && game.countryOf(it) && game.atWar(hall.uid, it.uid, now))
      .map((it) => ({ it, foe: mightOf(this.defence(it, now)), way: marchTime(hall, it) }))
      .filter(({ foe }) => might >= STRONGER * foe)
      .sort((a, b) => a.way - b.way || a.foe - b.foe);
    if (!goals.length) return false;
    void this.march(hall, goals[0].it, who, arms).then((went) => {
      if (went && hall.uid === game.user?.uid) this.host.toast('Генерал повів військо в атаку.\nПодробиці в журналі.', false, 5000);
    });
    return true;
  }

  /** The player is told of an army coming for them as it sets out. */
  private warn(now: number): void {
    const { game } = this.host;
    for (const b of game.battles.values()) {
      if (b.foe !== game.user?.uid || this.said.has(b.id)) continue;
      this.said.add(b.id);
      if (phaseOf(b, now) !== 'out') continue;
      this.host.toast(`На ваше місто йде військо: ${b.army.length}!\nБуде тут ${this.host.when(arrives(b))}.`, true, 8000);
    }
  }

  private write(id: string, sent: Promise<void>, done?: () => void, undo?: () => void): void {
    this.busy = true;
    sent
      .then(
        () => {
          this.failed.delete(id);
          done?.();
        },
        (error) => {
          console.error(error);
          this.failed.set(id, (this.failed.get(id) ?? 0) + 1);
          this.rests = Date.now() + RETRY_AFTER;
          undo?.();
        },
      )
      .finally(() => {
        this.busy = false;
        this.host.changed();
      });
  }
}
