import { z } from "zod";
import { ExpectedError } from "@/lib/action-result";

import { ANIME_STATUSES, VIEW_MODES } from "@/constants/anime";

const MAX_TITLE_LENGTH = 300;
const MAX_URL_LENGTH = 2048;
const MAX_EPISODES = 10_000;
const MAX_SEASON = 1_000;
export const MAX_IMPORT_ITEMS = 5_000;

export const AnimeStatusSchema = z.enum(ANIME_STATUSES);

/** Empty / whitespace-only strings become null. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => value || null);

/** Only http(s) URLs are accepted so a poster can never be e.g. `javascript:`. */
const PosterUrlSchema = z
  .string()
  .trim()
  .max(MAX_URL_LENGTH)
  .nullish()
  .transform((value) => value || null)
  .refine(
    (value) => {
      if (value === null) return true;
      try {
        const { protocol } = new URL(value);
        return protocol === "https:" || protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "Poster URL must be a valid http(s) link" },
  );

export const AnimeInputSchema = z.object({
  id: z.cuid2().optional(),
  title: z
    .string()
    .trim()
    .min(1, { message: "Title is required" })
    .max(MAX_TITLE_LENGTH, { message: "Title is too long" }),
  originalTitle: optionalText(MAX_TITLE_LENGTH),
  posterUrl: PosterUrlSchema,
  season: z
    .number()
    .min(1, { message: "Season must be at least 1" })
    .max(MAX_SEASON),
  episode: z
    .number()
    .int()
    .min(0, { message: "Watched episodes can't be negative" })
    .max(MAX_EPISODES),
  episodes: z
    .number()
    .int()
    .min(0, { message: "Total episodes can't be negative" })
    .max(MAX_EPISODES),
  status: AnimeStatusSchema,
});

/** Anime fields without the client-generated id (used for updates) */
export const AnimeFieldsSchema = AnimeInputSchema.omit({ id: true });

export const AnimeIdSchema = z.string().min(1).max(64);

export const EpisodeSchema = z.number().int().min(0).max(MAX_EPISODES);

/**
 * Import rows come from user files, so every field is optional and invalid
 * values fall back to defaults instead of rejecting the whole row.
 */
export const ImportAnimeItemSchema = z.object({
  title: z.string().trim().min(1).max(MAX_TITLE_LENGTH),
  originalTitle: optionalText(MAX_TITLE_LENGTH).catch(null),
  posterUrl: PosterUrlSchema.catch(null),
  season: z.number().min(1).max(MAX_SEASON).catch(1),
  episode: z.number().int().min(0).max(MAX_EPISODES).catch(0),
  episodes: z.number().int().min(0).max(MAX_EPISODES).catch(0),
  status: AnimeStatusSchema.catch("AIRING"),
});

export const ImportAnimeListSchema = z
  .array(z.unknown())
  .max(MAX_IMPORT_ITEMS, {
    message: `You can import at most ${MAX_IMPORT_ITEMS} titles at once`,
  });

export const DuplicateModeSchema = z.enum(["skip", "overwrite"]);

export const TableSettingsInputSchema = z
  .object({
    viewMode: z.enum(VIEW_MODES),
    showOriginalTitle: z.boolean(),
    showPosterInTableRow: z.boolean(),
  })
  .partial()
  .strict();

/** Throws an Error with the first validation message, for use in server actions. */
export const parseOrThrow = <T extends z.ZodType>(
  schema: T,
  value: unknown,
): z.output<T> => {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new ExpectedError(result.error.issues[0]?.message ?? "Invalid input");
  }
  return result.data;
};
