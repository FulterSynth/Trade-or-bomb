import { type Entry, type Press, type Step, type Topic, TOPICS } from './guide';
import { paintScene, type Scene } from './guide-art';

// The guide's window: every topic as a picture with its name, and a topic
// opened: its pictures, each with a line under it and the buttons to press.
// It is all made when it is opened and let go when it is closed.

/** Milliseconds of a frame that go to painting pictures. */
const PAINT_MS = 8;

const STEP_ON =
  '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, ...inside: (Node | string)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.className = className;
  el.append(...inside);
  return el;
}

export class GuideWindow {
  private readonly title: HTMLElement;
  private readonly back: HTMLButtonElement;
  private readonly body: HTMLElement;
  /** Pictures still to be painted, in the order they are on the page. */
  private waiting: { canvas: HTMLCanvasElement; scene: Scene }[] = [];
  private painting = 0;
  /** The topic open last, for the list to go back to its place. */
  private last = '';

  constructor(root: HTMLElement) {
    this.title = root.querySelector<HTMLElement>('.sheet-title')!;
    this.back = root.querySelector<HTMLButtonElement>('.guide-back')!;
    this.body = root.querySelector<HTMLElement>('.guide-body')!;
    this.back.addEventListener('click', () => this.showTopics());
  }

  /** Every topic. */
  showTopics(): void {
    this.clear();
    this.title.textContent = 'Гайд';
    this.back.hidden = true;
    const cards = TOPICS.map((topic) => {
      const card = make('button', 'guide-topic', this.picture(topic.cover), make('span', 'guide-name', topic.title));
      card.type = 'button';
      card.addEventListener('click', () => this.showTopic(topic));
      return card;
    });
    this.body.append(make('div', 'guide-topics', ...cards));
    const from = cards[TOPICS.findIndex((t) => t.id === this.last)];
    from?.focus({ preventScroll: true });
    from?.scrollIntoView({ block: 'nearest' });
    this.last = '';
  }

  /** Lets go of the pictures. */
  clear(): void {
    this.waiting = [];
    // Safari holds on to a canvas' memory for a while unless it is made small.
    for (const canvas of this.body.querySelectorAll('canvas')) canvas.width = canvas.height = 0;
    this.body.replaceChildren();
    this.body.scrollTop = 0;
  }

  private showTopic(topic: Topic): void {
    this.clear();
    this.last = topic.id;
    this.title.textContent = topic.title;
    this.back.hidden = false;
    if (topic.steps.length) this.body.append(make('ol', 'guide-steps', ...topic.steps.map((s) => this.step(s))));
    if (topic.list) this.body.append(make('ul', 'guide-list', ...topic.list.map((e) => this.entry(e))));
    const next = TOPICS[TOPICS.indexOf(topic) + 1];
    if (next) {
      const go = make('button', 'button primary guide-next', `Далі: ${next.title}`);
      go.type = 'button';
      go.addEventListener('click', () => this.showTopic(next));
      this.body.append(go);
    }
    this.back.focus({ preventScroll: true });
  }

  private step({ scene, text, press }: Step): HTMLElement {
    const step = make('li', 'guide-step', this.picture(scene), make('p', 'guide-text', text));
    if (press) step.append(make('p', 'guide-press', ...press.flatMap((p, k) => (k ? [arrow(), chip(p)] : [chip(p)]))));
    return step;
  }

  private entry({ scene, name, text }: Entry): HTMLElement {
    return make('li', 'guide-entry', this.picture(scene), make('p', 'guide-text', make('strong', '', name), text));
  }

  /** A canvas that is painted as soon as there is time. */
  private picture(scene: Scene): HTMLCanvasElement {
    const canvas = make('canvas', 'guide-picture');
    canvas.setAttribute('aria-hidden', 'true');
    this.waiting.push({ canvas, scene });
    this.painting ||= requestAnimationFrame(() => this.paint());
    return canvas;
  }

  private paint(): void {
    this.painting = 0;
    const scale = Math.min(3, window.devicePixelRatio || 1);
    const until = performance.now() + PAINT_MS;
    do {
      const next = this.waiting.shift();
      if (!next) return;
      paintScene(next.canvas, next.scene, Math.round(next.canvas.clientWidth * scale), scale);
    } while (performance.now() < until);
    if (this.waiting.length) this.painting = requestAnimationFrame(() => this.paint());
  }
}

function arrow(): HTMLElement {
  const el = make('span', 'guide-then');
  el.innerHTML = STEP_ON;
  return el;
}

/** A button to press, as it looks on the page, or words to press on. */
function chip(press: Press): HTMLElement {
  if ('say' in press) {
    const el = make('span', 'guide-chip', press.say);
    if (press.color) {
      el.classList.add('coloured');
      el.style.setProperty('--chip', press.color);
    }
    return el;
  }
  const button = document.getElementById(press.button);
  const icon = button?.querySelector('svg')?.cloneNode(true);
  const el = make('span', 'guide-chip icon', ...(icon ? [icon] : []));
  if (button) {
    const name = button.getAttribute('aria-label') ?? button.title;
    el.title = name;
    el.append(make('span', 'sr-only', name));
    const { color, backgroundColor } = getComputedStyle(button);
    el.style.color = color;
    el.style.backgroundColor = backgroundColor;
  }
  return el;
}
