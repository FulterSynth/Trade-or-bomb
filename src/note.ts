/** Longer than this without a line break, a text is folded after its first sentence. */
const LONG = 70;

/**
 * A hint or a message as a phone shows it: the short part, and the rest, seen
 * at a tap. A line break in the text parts them; a long text without one is
 * parted after its first sentence.
 */
export function foldText(text: string): [brief: string, rest: string] {
  const at = text.indexOf('\n');
  if (at >= 0) return [text.slice(0, at).trim(), text.slice(at + 1).replaceAll('\n', ' ').trim()];
  const first = text.length > LONG ? /^.{8,}?[.!?](?= )/.exec(text) : null;
  return first ? [first[0], text.slice(first[0].length).trim()] : [text, ''];
}
