import { describe, expect, it } from 'vitest';
import { readsBack } from '../src/easel';

describe('browsers that hand a canvas to WebGL by way of the processor', () => {
  it('are Safari and all there are on iPhone, and no other', () => {
    const iPhone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
    expect(readsBack(`${iPhone} Version/18.5 Mobile/15E148 Safari/604.1`)).toBe(true);
    expect(readsBack(`${iPhone} CriOS/138.0.0.0 Mobile/15E148 Safari/604.1`)).toBe(true);
    expect(readsBack(`${iPhone} Mobile/15E148 Telegram-iOS`)).toBe(true);
    expect(readsBack('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15')).toBe(true);
    expect(readsBack('Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36')).toBe(false);
    expect(readsBack('Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0')).toBe(false);
  });
});
