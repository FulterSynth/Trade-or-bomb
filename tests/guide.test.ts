import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TOPICS } from '../src/guide';
import { ANY_STONE, ITEM_TITLES, WOOD } from '../src/items';

const page = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');

describe('guide', () => {
  it('has something in every topic, each with an id and a name of its own', () => {
    expect(new Set(TOPICS.map((topic) => topic.id)).size).toBe(TOPICS.length);
    expect(new Set(TOPICS.map((topic) => topic.title)).size).toBe(TOPICS.length);
    for (const topic of TOPICS) {
      expect(topic.steps.length + (topic.list?.length ?? 0), topic.id).toBeGreaterThan(0);
    }
  });

  it('shows only buttons that the page has', () => {
    for (const topic of TOPICS) {
      for (const step of topic.steps) {
        for (const press of step.press ?? []) {
          if ('button' in press) expect(page).toContain(`id="${press.button}"`);
        }
      }
    }
  });

  it('keeps the words under a picture short', () => {
    for (const topic of TOPICS) {
      for (const step of topic.steps) expect(step.text.length, step.text).toBeLessThanOrEqual(130);
    }
  });

  it('names every resource of the game', () => {
    const named = new Set(TOPICS.flatMap((topic) => topic.list ?? []).map((entry) => entry.name));
    for (const [kind, title] of Object.entries(ITEM_TITLES)) {
      if (Number(kind) !== WOOD && Number(kind) !== ANY_STONE) expect(named).toContain(title);
    }
  });
});
