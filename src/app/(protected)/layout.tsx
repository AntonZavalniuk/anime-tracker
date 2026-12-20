import { Suspense } from "react";
import { headers } from "next/headers";
import {
  getCurrentUser,
  readSessionUserId,
  redirectToExpiredSession,
} from "@/lib/dal";
import { getAnimeBatch, getAnimeCounts } from "@/data/anime";
import { getTableSettings } from "@/data/table-settings";
import { ANIME_PAGE_SIZE } from "@/constants/anime";
import { LIST_SEARCH_HEADER } from "@/constants";
import { parseListUrlState } from "@/lib/list-url-state";
import { AnimeProvider } from "@/context/anime-context";
import { Navbar, NavbarFallback } from "@/components/navbar";
import { SakuraLoader } from "@/components/sakura-loader";
import { ScrollToTopButton } from "@/components/scroll-to-top-button";
import { Toaster } from "@/components/ui/toast";

const ProtectedLayoutContent = async ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const userId = await readSessionUserId();

  // Filters from the URL (?status=&q=&sort=), forwarded by the proxy, so a
  // shared or reloaded link gets the right first page without a refetch.
  const listState = parseListUrlState(
    new URLSearchParams((await headers()).get(LIST_SEARCH_HEADER) ?? ""),
  );

  // getCurrentUser validates the session in parallel with the list, so the
  // page does not wait for it first (its result is shared through React `cache`).
  const [user, initialBatch, counts, tableSettings] = await Promise.all([
    getCurrentUser(),
    getAnimeBatch(userId, {
      offset: 0,
      limit: ANIME_PAGE_SIZE,
      status: listState.status,
      query: listState.query,
      sort: listState.sort,
    }),
    getAnimeCounts(userId),
    getTableSettings(userId),
  ]);

  if (!user) redirectToExpiredSession();

  return (
    <AnimeProvider
      initialBatch={initialBatch}
      initialCounts={counts}
      initialListState={listState}
      initialTableSettings={{
        viewMode: tableSettings.viewMode,
        showOriginalTitle: tableSettings.showOriginalTitle,
        showPosterInTableRow: tableSettings.showPosterInTableRow,
      }}
    >
      <Navbar />
      {children}
    </AnimeProvider>
  );
};

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-transparent font-sans selection:bg-indigo-500/20 selection:text-indigo-500">
      <Suspense
        fallback={
          <>
            <NavbarFallback />
            <SakuraLoader />
          </>
        }
      >
        <ProtectedLayoutContent>{children}</ProtectedLayoutContent>
      </Suspense>
      <ScrollToTopButton />
      <Toaster />
    </div>
  );
}
