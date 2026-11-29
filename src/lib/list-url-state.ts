import {
  ANIME_SORTS,
  DEFAULT_SORT,
  DEFAULT_STATUS_FILTER,
  STATUS_FILTER_TABS,
} from "@/constants/anime";
import type { AnimeSort, StatusFilter } from "@/types/anime";

/** List filters kept in the URL: ?status=COMPLETED&q=naruto&sort=updated */
export type ListUrlState = {
  status: StatusFilter;
  query: string;
  sort: AnimeSort;
};

export const DEFAULT_LIST_URL_STATE: ListUrlState = {
  status: DEFAULT_STATUS_FILTER,
  query: "",
  sort: DEFAULT_SORT,
};

const isStatusFilter = (value: string | null): value is StatusFilter =>
  STATUS_FILTER_TABS.some((tab) => tab.value === value);

const isSort = (value: string | null): value is AnimeSort =>
  (ANIME_SORTS as readonly (string | null)[]).includes(value);

/** Unknown or missing values fall back to the defaults. */
export const parseListUrlState = (params: {
  get: (key: string) => string | null;
}): ListUrlState => {
  const status = params.get("status");
  const sort = params.get("sort");
  return {
    status: isStatusFilter(status) ? status : DEFAULT_STATUS_FILTER,
    query: (params.get("q") ?? "").slice(0, 200),
    sort: isSort(sort) ? sort : DEFAULT_SORT,
  };
};

/** Query string for the state; defaults are left out to keep URLs short. */
export const toListSearch = (state: ListUrlState): string => {
  const params = new URLSearchParams();
  if (state.status !== DEFAULT_STATUS_FILTER) params.set("status", state.status);
  if (state.query.trim()) params.set("q", state.query.trim());
  if (state.sort !== DEFAULT_SORT) params.set("sort", state.sort);
  const search = params.toString();
  return search ? `?${search}` : "";
};

export const listStateKey = (state: ListUrlState) =>
  `${state.status}|${state.query.trim()}|${state.sort}`;
