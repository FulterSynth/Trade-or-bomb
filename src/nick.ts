// Players sign in with a nickname. Firebase Auth needs an e-mail, so each
// nickname maps to a fixed technical address that nobody ever sees or mails.
// The mapping is case-insensitive, which also makes nicknames unique.

export const NICK_MIN = 3;
export const NICK_MAX = 16;
export const PASSWORD_MIN = 6;

const NICK_PATTERN = /^[\p{L}\p{N}_-]+$/u;

/** Returns an error message for an invalid nickname, or null if it is fine. */
export function nickError(nick: string): string | null {
  const length = [...nick].length;
  if (length < NICK_MIN) return `Нік має бути щонайменше з ${NICK_MIN} символів`;
  if (length > NICK_MAX) return `Нік має бути не довшим за ${NICK_MAX} символів`;
  if (!NICK_PATTERN.test(nick)) return 'У ніку можна використовувати лише літери, цифри, _ і -';
  return null;
}

/** Technical e-mail for a nickname: hex of its lower-cased UTF-8 bytes. */
export function nickToEmail(nick: string): string {
  const bytes = new TextEncoder().encode(nick.normalize('NFC').toLowerCase());
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `p${hex}@players.kovel-game.firebaseapp.com`;
}

/** The (lower-cased) nickname behind a technical e-mail, or '' for any other address. */
export function emailToNick(email: string | null | undefined): string {
  const match = /^p((?:[0-9a-f]{2})+)@players\./.exec(email ?? '');
  if (!match) return '';
  const bytes = new Uint8Array(match[1].match(/../g)!.map((h) => parseInt(h, 16)));
  return new TextDecoder().decode(bytes);
}
