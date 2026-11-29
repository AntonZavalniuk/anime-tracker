import type {
  AnimeBatchResult,
  AnimeCounts,
  GetAnimeBatchParams,
} from "@/types/anime";
import { NAVIGATION_LINKS } from "@/constants";

const getJson = async <T>(url: string, signal?: AbortSignal): Promise<T> => {
  const res = await fetch(url, { signal, cache: "no-store" });

  if (res.status === 401) {
    window.location.assign(NAVIGATION_LINKS.login);
    throw new Error("Your session has expired. Please log in again.");
  }

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(body?.error ?? `Request failed (${res.status}).`);
  }

  return (await res.json()) as T;
};

/** Client-side read of one page of the anime list (GET, runs in parallel with actions). */
export const fetchAnimeBatch = (
  { offset = 0, limit, status = "ALL", query = "", sort }: GetAnimeBatchParams,
  signal?: AbortSignal,
) => {
  const params = new URLSearchParams({ offset: String(offset), status });
  if (limit) params.set("limit", String(limit));
  if (query.trim()) params.set("q", query.trim());
  if (sort && sort !== "title") params.set("sort", sort);
  return getJson<AnimeBatchResult>(`/api/anime?${params}`, signal);
};

export const fetchAnimeCounts = (signal?: AbortSignal) =>
  getJson<AnimeCounts>("/api/anime/counts", signal);
