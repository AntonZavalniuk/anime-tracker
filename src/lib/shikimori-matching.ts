/**
 * Heuristics for matching titles from the user's list to Shikimori results.
 * Pure functions (no network), shared by the search and poster sync.
 */

/** Season number from a title like "… 2nd Season", "… 3 сезон", "… II" or "… 2"; 1 if none. */
export const parseSeasonOrdinal = (name: string): number => {
  const text = name.trim();

  let match = text.match(/(\d+)[-\s]?(?:й|ый|ой)?\s*сезон/i);
  if (match) return parseInt(match[1], 10);

  match = text.match(/season\s+(\d+)/i);
  if (match) return parseInt(match[1], 10);

  match = text.match(/(\d+)(?:st|nd|rd|th)\s+season/i);
  if (match) return parseInt(match[1], 10);

  const romanMatch = text.match(/\s(I{1,3}|IV|V)\s*$/);
  const ROMAN_NUMERALS: Record<string, number> = { II: 2, III: 3, IV: 4, V: 5 };
  if (romanMatch && ROMAN_NUMERALS[romanMatch[1]]) {
    return ROMAN_NUMERALS[romanMatch[1]];
  }

  match = text.match(/\s(\d{1,2})\s*$/);
  if (match) return parseInt(match[1], 10);

  return 1;
};

export const stripSeasonMarkers = (text: string): string => {
  return text
    .replace(/\d+[-\s]?(?:й|ый|ой)?\s*сезон/gi, "")
    .replace(/season\s*\d+/gi, "")
    .replace(/\d+(?:st|nd|rd|th)\s+season/gi, "")
    .replace(/\bfinal season\b/gi, "")
    .replace(/\s(I{1,3}|IV|V)\s*$/i, "")
    .replace(/\s\d{1,2}\s*$/, "")
    .replace(/[:\-–—]\s*$/, "")
    .trim()
    .toLowerCase();
};

export const isLikelyMatch = (candidateTitle: string, queryTitle: string): boolean => {
  const a = stripSeasonMarkers(candidateTitle);
  const b = stripSeasonMarkers(queryTitle);
  if (!a || !b) return false;
  return a.includes(b) || b.includes(a) || a.slice(0, 4) === b.slice(0, 4);
};

/**
 * Prefers the candidate for the requested season, then the first season,
 * then Shikimori's top result.
 */
export const pickBestCandidate = <T extends { seasonOrdinal: number }>(
  candidates: T[],
  targetSeason: number,
): T | null => {
  if (candidates.length === 0) return null;

  const exact = candidates.find((c) => c.seasonOrdinal === targetSeason);
  if (exact) return exact;

  const base = candidates.find((c) => c.seasonOrdinal === 1);
  if (base) return base;

  return candidates[0];
};
