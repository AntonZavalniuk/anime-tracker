"use client";

import { Button } from "@/components/ui/button";
import { useState } from "react";
import {
  useForm,
  useWatch,
  type FieldPath,
  type PathValue,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  X,
  Loader2,
  Sparkles,
  Film,
  Search,
  PenLine,
  StickyNote,
  Image as ImageIcon,
} from "lucide-react";
import { AppDialog } from "@/components/ui/dialog";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useAnimeActions } from "@/context/anime-context";
import type { FilterableAnime, UpdateAnimeInput } from "@/types/anime";
import {
  findShikimoriPosterMatch,
  type ShikimoriSearchResult,
} from "@/actions/shikimori";
import { ShikimoriSearchCombobox } from "@/components/shikimori-search-combobox";
import { toast } from "@/lib/toast";
import { unwrapActionResult } from "@/lib/action-result";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { shouldAutoFocus } from "@/lib/focus";
import { toRealPosterUrl } from "@/lib/poster";
import { ANIME_STATUS_OPTIONS } from "@/constants/anime";
import {
  AnimeFormSchema,
  MAX_NOTE_LENGTH,
  type AnimeFormValues,
} from "@/validation-schemas/anime";

type AnimeDialogProps = {
  isOpen: boolean;
  onClose: () => void;
  anime?: FilterableAnime | null;
};

type AnimeDialogFormProps = {
  anime?: FilterableAnime | null;
  onClose: () => void;
};

const INPUT_CLASS =
  "w-full rounded-xl border border-border/60 bg-background/50 px-3.5 py-2 text-base sm:text-sm text-foreground transition-all outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 aria-invalid:border-destructive/60";

const LABEL_CLASS = "text-xs font-medium text-muted-foreground";

const FieldError = ({ message }: { message?: string }) =>
  message ? (
    <p className="text-[11px] font-medium text-destructive">{message}</p>
  ) : null;

const toFormValues = (anime?: FilterableAnime | null): AnimeFormValues => ({
  title: anime?.title ?? "",
  originalTitle: anime?.originalTitle ?? "",
  // A saved Shikimori "no image" placeholder is shown as an empty field
  posterUrl: toRealPosterUrl(anime?.posterUrl) ?? "",
  note: anime?.note ?? "",
  season: anime?.season || 1,
  episode: anime?.episode || 0,
  episodes: anime?.episodes ?? 12,
  status: anime?.status ?? "AIRING",
});

const toInput = (values: AnimeFormValues): UpdateAnimeInput => ({
  title: values.title,
  originalTitle: values.originalTitle || null,
  posterUrl: values.posterUrl || null,
  note: values.note || null,
  season: values.season,
  episode: values.episode,
  episodes: values.episodes,
  status: values.status,
});

const AnimeDialogForm = ({ anime, onClose }: AnimeDialogFormProps) => {
  const { addAnime, updateAnime } = useAnimeActions();
  const isEditing = Boolean(anime);

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AnimeFormValues>({
    resolver: zodResolver(AnimeFormSchema),
    defaultValues: toFormValues(anime),
  });

  // New anime start with a Shikimori search (fills title, poster, season and
  // episodes); manual entry is one click away.
  const [showShikimoriSearch, setShowShikimoriSearch] = useState(!isEditing);
  const [isFindingPoster, setIsFindingPoster] = useState(false);

  const [title, posterUrl, status, note] = useWatch({
    control,
    name: ["title", "posterUrl", "status", "note"],
  });

  const setField = <K extends FieldPath<AnimeFormValues>>(
    name: K,
    value: PathValue<AnimeFormValues, K>,
  ) => setValue(name, value, { shouldDirty: true, shouldValidate: true });

  const handleShikimoriSelect = (result: ShikimoriSearchResult) => {
    setField("title", result.title);
    setField("originalTitle", result.originalTitle);
    if (result.posterUrl) setField("posterUrl", result.posterUrl);
    setField("season", result.seasonOrdinal);
    if (result.episodes > 0) setField("episodes", result.episodes);
    setShowShikimoriSearch(false);
  };

  const handleFindPoster = async () => {
    if (!title.trim()) return;

    setIsFindingPoster(true);
    try {
      const season = getValues("season");
      const match = await toast.promise(
        unwrapActionResult(
          findShikimoriPosterMatch(
            title.trim(),
            Number.isFinite(season) ? Math.max(1, season) : 1,
          ),
        ),
        {
          loading: "Searching poster on Shikimori...",
          success: (m) =>
            m?.posterUrl
              ? `Matched "${m.title}" on Shikimori.`
              : m
                ? `"${m.title}" is on Shikimori, but has no poster yet.`
                : "Couldn't find this anime on Shikimori.",
          error: (err) => getErrorMessage(err, "Shikimori search failed."),
        },
      );
      if (match?.posterUrl) {
        setField("posterUrl", match.posterUrl);
      }
    } catch {
      // Handled by toast.promise
    } finally {
      setIsFindingPoster(false);
    }
  };

  const onSubmit = handleSubmit(async (values) => {
    try {
      const input = toInput(values);
      if (isEditing && anime) {
        await updateAnime(anime.id, input);
      } else {
        await addAnime(input);
      }
      onClose();
    } catch (err) {
      // Keep the dialog open with the user's input
      setError("root", { message: getErrorMessage(err, "An error occurred") });
    }
  });

  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-4" noValidate>
      {errors.root?.message && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/20 bg-destructive/10 px-3.5 py-2 text-xs font-medium text-destructive"
        >
          {errors.root.message}
        </div>
      )}

      {/* Title */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor={showShikimoriSearch ? undefined : "anime-title"}
            className={LABEL_CLASS}
          >
            {showShikimoriSearch ? "Find on Shikimori" : "Title"}{" "}
            <span className="text-destructive">*</span>
          </label>
          {!isEditing && (
            <button
              type="button"
              onClick={() => setShowShikimoriSearch((v) => !v)}
              className="flex cursor-pointer items-center gap-1 text-[11px] font-medium text-indigo-500 transition-colors hover:text-indigo-400"
            >
              {showShikimoriSearch ? (
                <>
                  <PenLine className="h-3 w-3" />
                  Enter manually
                </>
              ) : (
                <>
                  <Search className="h-3 w-3" />
                  Search Shikimori
                </>
              )}
            </button>
          )}
        </div>
        {showShikimoriSearch ? (
          <ShikimoriSearchCombobox
            autoFocus={shouldAutoFocus()}
            placeholder="e.g. Attack on Titan"
            onSelect={handleShikimoriSelect}
          />
        ) : (
          <input
            id="anime-title"
            type="text"
            placeholder="e.g. Безупречный мир / Perfect World"
            aria-invalid={Boolean(errors.title)}
            className={INPUT_CLASS}
            {...register("title")}
          />
        )}
        <FieldError message={errors.title?.message} />
      </div>

      {/* Original Title */}
      <div className="space-y-1.5">
        <label htmlFor="anime-original-title" className={LABEL_CLASS}>
          Original Title
        </label>
        <input
          id="anime-original-title"
          type="text"
          placeholder="e.g. 完美世界 / Wanmei Shijie"
          aria-invalid={Boolean(errors.originalTitle)}
          className={INPUT_CLASS}
          {...register("originalTitle")}
        />
        <FieldError message={errors.originalTitle?.message} />
      </div>

      {/* Poster Image */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="anime-poster-url"
            className={cn(LABEL_CLASS, "flex items-center gap-1.5")}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            Poster Image
          </label>
          {isEditing && (
            <button
              type="button"
              onClick={handleFindPoster}
              disabled={isFindingPoster || !title.trim()}
              className="flex items-center gap-1 text-[11px] font-medium text-indigo-500 transition-colors hover:text-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isFindingPoster ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Sparkles className="h-3 w-3" />
              )}
              Find on Shikimori
            </button>
          )}
        </div>

        <div className="relative">
          <input
            id="anime-poster-url"
            type="url"
            placeholder="https://example.com/poster.jpg"
            aria-invalid={Boolean(errors.posterUrl)}
            className={cn(INPUT_CLASS, "pr-8")}
            {...register("posterUrl")}
          />
          {posterUrl && (
            <button
              type="button"
              onClick={() => setField("posterUrl", "")}
              aria-label="Clear poster URL"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <FieldError message={errors.posterUrl?.message} />

        {posterUrl.trim() && !errors.posterUrl && (
          <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-background/30 p-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={posterUrl}
              alt=""
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
              className="h-14 w-10 shrink-0 rounded-lg border border-border/60 bg-muted object-cover"
            />
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-xs font-medium text-foreground">
                Poster preview attached
              </p>
              <p
                className="truncate text-[11px] text-muted-foreground"
                title={posterUrl}
              >
                {posterUrl}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Season, Episode, Episodes */}
      <div className="grid grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <label htmlFor="anime-season" className={LABEL_CLASS}>
            Season
          </label>
          <input
            id="anime-season"
            type="number"
            min="1"
            step="any"
            aria-invalid={Boolean(errors.season)}
            className={INPUT_CLASS}
            {...register("season", { valueAsNumber: true })}
          />
          <FieldError message={errors.season?.message} />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="anime-episode" className={LABEL_CLASS}>
            Watched Ep
          </label>
          <input
            id="anime-episode"
            type="number"
            min="0"
            aria-invalid={Boolean(errors.episode)}
            className={INPUT_CLASS}
            {...register("episode", { valueAsNumber: true })}
          />
          <FieldError message={errors.episode?.message} />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="anime-episodes" className={LABEL_CLASS}>
            Total Eps
          </label>
          <input
            id="anime-episodes"
            type="number"
            min="0"
            aria-invalid={Boolean(errors.episodes)}
            className={INPUT_CLASS}
            {...register("episodes", { valueAsNumber: true })}
          />
          <FieldError message={errors.episodes?.message} />
        </div>
      </div>

      {/* Status Tabs */}
      <div className="space-y-1.5">
        <p className={LABEL_CLASS}>Status</p>
        <SegmentedControl
          aria-label="Status"
          options={ANIME_STATUS_OPTIONS}
          value={status}
          onChange={(value) => setField("status", value)}
        />
      </div>

      {/* Note */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="anime-note"
            className={cn(LABEL_CLASS, "flex items-center gap-1.5")}
          >
            <StickyNote className="h-3.5 w-3.5" />
            Note
          </label>
          <span
            className={cn(
              "text-[11px] tabular-nums text-muted-foreground",
              note.length > MAX_NOTE_LENGTH && "font-medium text-destructive",
            )}
          >
            {note.length}/{MAX_NOTE_LENGTH}
          </span>
        </div>
        <textarea
          id="anime-note"
          rows={2}
          placeholder="e.g. watch with subs, great OST, continue from the manga"
          aria-invalid={Boolean(errors.note)}
          className={cn(INPUT_CLASS, "resize-none")}
          {...register("note")}
        />
        <FieldError message={errors.note?.message} />
      </div>

      {/* Footer Buttons */}
      <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border/50">
        <Button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          variant="subtle"
          size="dialog"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isSubmitting}
          variant="brand"
          size="dialog"
        >
          {isSubmitting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          {isEditing ? "Save Changes" : "Create Anime"}
        </Button>
      </div>
    </form>
  );
};

export const AnimeDialog = ({ isOpen, onClose, anime }: AnimeDialogProps) => {
  const isEditing = Boolean(anime);

  return (
    <AppDialog
      open={isOpen}
      onClose={onClose}
      size="lg"
      icon={Film}
      title={isEditing ? "Edit Anime" : "Add New Anime"}
      titleClassName="text-lg"
    >
      <AnimeDialogForm
        key={anime?.id ?? "new"}
        anime={anime}
        onClose={onClose}
      />
    </AppDialog>
  );
};
