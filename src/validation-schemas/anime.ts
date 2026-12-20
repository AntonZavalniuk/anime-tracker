import { z } from "zod";
import { ExpectedError } from "@/lib/action-result";

import { ANIME_STATUSES, VIEW_MODES } from "@/constants/anime";

const MAX_TITLE_LENGTH = 300;
const MAX_URL_LENGTH = 2048;
export const MAX_NOTE_LENGTH = 500;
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

const isHttpUrl = (value: string) => {
  try {
    const { protocol } = new URL(value);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
};

const NoteSchema = z
  .string()
  .trim()
  .max(MAX_NOTE_LENGTH, { message: `Note is too long (max ${MAX_NOTE_LENGTH} characters)` })
  .nullish()
  .transform((value) => value || null);

const POSTER_URL_MESSAGE = "Poster URL must be a valid http(s) link";

/** Only http(s) URLs are accepted so a poster can never be e.g. `javascript:`. */
const PosterUrlSchema = z
  .string()
  .trim()
  .max(MAX_URL_LENGTH)
  .nullish()
  .transform((value) => value || null)
  .refine((value) => value === null || isHttpUrl(value), {
    message: POSTER_URL_MESSAGE,
  });

export const AnimeInputSchema = z.object({
  id: z.cuid2().optional(),
  title: z
    .string()
    .trim()
    .min(1, { message: "Title is required" })
    .max(MAX_TITLE_LENGTH, { message: "Title is too long" }),
  originalTitle: optionalText(MAX_TITLE_LENGTH),
  posterUrl: PosterUrlSchema,
  note: NoteSchema,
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

/**
 * The add/edit form. Number inputs use `valueAsNumber`, so an empty field
 * arrives as NaN and gets a readable message. Watched episodes may exceed the
 * total on purpose (totals are often unknown for airing shows).
 */
const formNumber = (
  label: string,
  min: number,
  max: number,
  { integer = true }: { integer?: boolean } = {},
) =>
  z
    .number({ error: `${label} is required` })
    .refine(Number.isFinite, { message: `${label} is required` })
    .refine((value) => !integer || Number.isInteger(value), {
      message: `${label} must be a whole number`,
    })
    .min(min, { message: `${label} must be at least ${min}` })
    .max(max, { message: `${label} is too large` });

export const AnimeFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, { message: "Title is required" })
    .max(MAX_TITLE_LENGTH, { message: "Title is too long" }),
  originalTitle: z.string().trim().max(MAX_TITLE_LENGTH),
  posterUrl: z
    .string()
    .trim()
    .max(MAX_URL_LENGTH)
    .refine((value) => !value || isHttpUrl(value), {
      message: POSTER_URL_MESSAGE,
    }),
  note: z
    .string()
    .trim()
    .max(MAX_NOTE_LENGTH, { message: `Note is too long (max ${MAX_NOTE_LENGTH} characters)` }),
  // Season is stored as a float (e.g. 2.5 for specials between seasons)
  season: formNumber("Season", 1, MAX_SEASON, { integer: false }),
  episode: formNumber("Watched episodes", 0, MAX_EPISODES),
  episodes: formNumber("Total episodes", 0, MAX_EPISODES),
  status: AnimeStatusSchema,
});

export type AnimeFormValues = z.infer<typeof AnimeFormSchema>;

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
  // Left out (undefined) when the file has no note column, so an overwrite
  // import keeps the notes already saved
  note: z
    .string()
    .trim()
    .max(MAX_NOTE_LENGTH)
    .nullish()
    .transform((value) => (value === undefined ? undefined : value || null))
    .catch(undefined),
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
