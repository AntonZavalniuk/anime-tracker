export type PosterSize = "original" | "preview" | "x96" | "x48";

const SHIKIMORI_HOST = "shikimori.io";

/**
 * Shikimori answers with this grey "no image" file for anime that have no
 * poster yet (e.g. a brand-new season). It must not be stored or shown as one.
 */
export const MISSING_POSTER_PATH = "/assets/globals/missing";

/** True for an empty URL or Shikimori's "no image" placeholder. */
export const isMissingPosterUrl = (url: string | null | undefined): boolean =>
  !url || url.includes(MISSING_POSTER_PATH);

/** The URL itself, or null when there is no real poster. */
export const toRealPosterUrl = (url: string | null | undefined) =>
  isMissingPosterUrl(url) ? null : (url ?? null);

/**
 * Shikimori serves the same poster in several sizes by path segment:
 * /system/animes/original/1.jpg -> /system/animes/x96/1.jpg
 * URLs from other hosts, or in an unexpected format, are returned unchanged.
 */
export const getPosterUrl = (url: string, size: PosterSize): string => {
  if (size === "original") return url;

  try {
    const parsed = new URL(url);
    if (parsed.hostname !== SHIKIMORI_HOST) return url;
    if (!/\/original\//.test(parsed.pathname)) return url;

    parsed.pathname = parsed.pathname.replace("/original/", `/${size}/`);
    return parsed.toString();
  } catch {
    return url;
  }
};
