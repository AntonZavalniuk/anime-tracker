export const NAVIGATION_LINKS = {
  home: "/",
  login: "/login",
  register: "/register",
  userSettings: "/user-settings",
} as const;

export const SESSION_COOKIE = "session";

/**
 * Request header the proxy uses to pass the page's query string to the
 * protected layout (layouts don't receive searchParams).
 */
export const LIST_SEARCH_HEADER = "x-anime-list-search";
export const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
