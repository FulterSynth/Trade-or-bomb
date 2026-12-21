// Storeys of homes. A home is built with one; its player can have more put
// on (in its window, «Добудувати поверх»), up to MAX_STOREYS: its builders
// bring what a storey is built of (a log a cell, as the home itself, or its
// material) onto its cells and build it, and each storey gives room for as
// many people again. Kept in stores/<uid>/<hall>/e/a<anchor> as two digits:
// the storeys built, then the storeys wanted (no entry: one built, none more
// wanted).

/** The most storeys a home can have. */
export const MAX_STOREYS = 3;

/** A home's storeys: built, and wanted (at least as many as built). */
export interface Storeys {
  built: number;
  wanted: number;
}

const ONE: Storeys = { built: 1, wanted: 1 };

/** The storeys as the database keeps them, or null when the text is not that. */
export function readStoreys(text: unknown): string | null {
  return typeof text === 'string' && /^[1-3][1-3]$/.test(text) ? text : null;
}

/** The storeys of the home at `anchor` (one, unless more are kept for it). */
export function storeysOf(kept: ReadonlyMap<number, string> | null | undefined, anchor: number): Storeys {
  const text = kept?.get(anchor);
  if (!text) return ONE;
  const built = Math.max(1, Math.min(MAX_STOREYS, Number(text[0]) || 1));
  return { built, wanted: Math.max(built, Math.min(MAX_STOREYS, Number(text[1]) || built)) };
}

/** The text kept for storeys, null for a home of one storey wanting no more. */
export function encodeStoreys(s: Storeys): string | null {
  const built = Math.max(1, Math.min(MAX_STOREYS, Math.round(s.built)));
  const wanted = Math.max(built, Math.min(MAX_STOREYS, Math.round(s.wanted)));
  return built === 1 && wanted === 1 ? null : `${built}${wanted}`;
}

/** The storeys built of the home at `anchor` (1 if none kept). */
export const builtStoreys = (kept: ReadonlyMap<number, string> | null | undefined, anchor: number): number => storeysOf(kept, anchor).built;
