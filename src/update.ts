/**
 * New versions of the game reach pages that are already open: the page keeps
 * asking the site which version is out, and when it is another one, says
 * «ОНОВЛЕННЯ», counts down and loads itself again.
 *
 * The version is a mark in index.html (`game-version`, put there by the build,
 * see vite.config.ts), so the page asked for and the version read are always
 * the same file. The local dev server has no such mark, and checks nothing.
 */

/** How often to ask (ms). Usually answered "not modified", so it costs next to nothing. */
const CHECK_EVERY = 60_000;
/** Coming back to the page asks too, but not more often than this (ms). */
const CHECK_GAP = 10_000;
/** Seconds to finish what one is doing before the page loads again. */
const COUNTDOWN = 10;
/** Someone writing a name, or watching their country being founded, is waited for: at most this long (ms). */
const PATIENCE = 60_000;
/** Between storing the last things and leaving the page, for them to reach the server (ms). */
const SAVE_TIME = 900;
/** Versions just left or just asked for are not loaded again this soon (ms): some server may still hand out the old page. */
const RETRY_AFTER = 10 * 60_000;

const KEY = 'update';

/** The last time this tab loaded itself again: from which version to which, and when. */
export interface Reload {
  from: string;
  to: string;
  at: number;
}

/** The version an index.html is marked with, if any. */
export function versionOf(html: string): string | null {
  return /<meta name="game-version" content="([\w-]+)"/.exec(html)?.[1] ?? null;
}

/** Whether to load the page again for version `to`, so that it never goes round in circles. */
export function shouldReload(current: string, to: string | null, last: Reload | null, now: number): boolean {
  if (!to || to === current) return false;
  if (last && now - last.at < RETRY_AFTER && (to === last.to || to === last.from)) return false;
  return true;
}

function readLast(): Reload | null {
  try {
    const last = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Reload | null;
    return last && typeof last.at === 'number' ? last : null;
  } catch {
    return null;
  }
}

/** False when the browser keeps nothing: then nothing would stop the page from loading again and again. */
function writeLast(last: Reload): boolean {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(last));
    return true;
  } catch {
    return false;
  }
}

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** Not to be interrupted right now: text being typed in, or the founding cutscene. */
function busy(): boolean {
  const focused = document.activeElement;
  const typing = focused instanceof HTMLInputElement && focused.type !== 'range' && focused.value !== '';
  return typing || !byId('cut').hidden;
}

/** Starts looking out for new versions. `save` stores whatever is not on the server yet. */
export function watchUpdates(save: () => void): void {
  const current = versionOf(document.head.innerHTML);
  if (!current) return;

  const box = byId('update');
  const text = byId('update-text');
  const track = byId('update-track');
  const bar = byId('update-bar');
  const now = byId<HTMLButtonElement>('update-now');
  const loading = byId('loading');
  const loadingTitle = byId('loading-title');

  // This very page was opened by an update: its opening screen says so, and so does a note once the game is on.
  const last = readLast();
  if (last?.to === current && Date.now() - last.at < 60_000) {
    loadingTitle.textContent = 'ОНОВЛЕННЯ';
    const wait = window.setInterval(() => {
      if (!loading.hidden || document.hidden) return;
      window.clearInterval(wait);
      if (updating) return;
      text.textContent = 'Готово! Ви вже у новій версії гри.';
      track.hidden = true;
      now.hidden = true;
      box.hidden = false;
      window.setTimeout(() => {
        if (!updating) box.hidden = true;
      }, 5000);
    }, 300);
  }

  /** From the moment a new version is seen until the page loads again (or the update is put off). */
  let updating = false;
  let checkedAt = 0;

  /** The version out now, or null when there is no telling (no connection, say). */
  async function latest(): Promise<string | null> {
    try {
      const answer = await fetch(location.pathname, { cache: 'no-cache' });
      return answer.ok ? versionOf(await answer.text()) : null;
    } catch {
      return null;
    }
  }

  async function check(): Promise<void> {
    if (updating || Date.now() - checkedAt < CHECK_GAP) return;
    checkedAt = Date.now();
    const to = await latest();
    if (updating || !shouldReload(current!, to, readLast(), Date.now())) return;
    updating = true;
    const since = Date.now();
    while (!document.hidden && busy() && Date.now() - since < PATIENCE) await new Promise((done) => setTimeout(done, 500));
    await countDown();
    await reload();
  }

  /** Shows why the page is about to load again. Nobody is looking at a hidden page: it does not wait. */
  function countDown(): Promise<void> {
    if (document.hidden) return Promise.resolve();
    return new Promise((done) => {
      const end = Date.now() + COUNTDOWN * 1000;
      const tick = () => {
        const left = Math.max(0, end - Date.now());
        text.textContent = `Вийшла нова версія. Усе збережемо й перезавантажимо за ${Math.ceil(left / 1000)} с.`;
        bar.style.width = `${(left / COUNTDOWN / 10).toFixed(1)}%`;
        if (left <= 0 || document.hidden) finish();
      };
      const timer = window.setInterval(tick, 100);
      const finish = () => {
        window.clearInterval(timer);
        now.removeEventListener('click', finish);
        done();
      };
      now.addEventListener('click', finish);
      track.hidden = false;
      now.hidden = false;
      tick();
      box.hidden = false;
    });
  }

  async function reload(): Promise<void> {
    // Asked once more: with the connection gone, loading again would leave the player with no game at all.
    const to = await latest();
    box.hidden = true;
    if (!shouldReload(current!, to, readLast(), Date.now()) || !writeLast({ from: current!, to: to!, at: Date.now() })) {
      updating = false;
      return;
    }
    loadingTitle.textContent = 'ОНОВЛЕННЯ';
    byId('loading-text').textContent = 'Завантажуємо нову версію гри…';
    byId('loading-bar').style.width = '8%';
    loading.hidden = false;
    loading.classList.remove('done');
    try {
      save();
    } catch (error) {
      console.error(error);
    }
    window.setTimeout(() => location.reload(), SAVE_TIME);
  }

  window.setInterval(() => void check(), CHECK_EVERY);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void check();
  });
  window.addEventListener('online', () => void check());
}
