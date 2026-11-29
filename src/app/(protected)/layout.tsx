import { Suspense } from "react";
import { verifySession } from "@/lib/dal";
import { getAnimeBatch, getAnimeCounts } from "@/data/anime";
import { getTableSettings } from "@/data/table-settings";
import { ANIME_PAGE_SIZE, DEFAULT_STATUS_FILTER } from "@/constants/anime";
import { AnimeProvider } from "@/context/anime-context";
import { Navbar, NavbarFallback } from "@/components/navbar";
import { ScrollToTopButton } from "@/components/scroll-to-top-button";
import { Toaster } from "@/components/ui/toast";

const ProtectedLayoutContent = async ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const { userId } = await verifySession();

  const [initialBatch, counts, tableSettings] = await Promise.all([
    getAnimeBatch(userId, {
      offset: 0,
      limit: ANIME_PAGE_SIZE,
      status: DEFAULT_STATUS_FILTER,
    }),
    getAnimeCounts(userId),
    getTableSettings(userId),
  ]);

  return (
    <AnimeProvider
      initialBatch={initialBatch}
      initialCounts={counts}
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
      <Suspense fallback={<NavbarFallback />}>
        <ProtectedLayoutContent>{children}</ProtectedLayoutContent>
      </Suspense>
      <ScrollToTopButton />
      <Toaster />
    </div>
  );
}
