import { useEffect, useState } from "react";
import { Toaster } from "sonner";
import { AddImportModal, type ModalTab } from "@/components/AddImportModal";
import { ItemsPanel } from "@/components/ItemsPanel";
import { SortedPanel } from "@/components/SortedPanel";
import { TopBar } from "@/components/TopBar";
import { TransferDivider } from "@/components/TransferDivider";
import { useRawItemsInfinite, useSortedItemsQuery } from "@/hooks/useItems";
import { useSortStore } from "@/store/useSortStore";

export default function App() {
  const theme = useSortStore((s) => s.theme);
  const appliedFilters = useSortStore((s) => s.appliedFilters);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<ModalTab>("add");

  // Keep <html> dark class in sync with Zustand store.
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [theme]);

  const rawQuery = useRawItemsInfinite();
  const sortedQuery = useSortedItemsQuery(appliedFilters);

  const totalRawItems = rawQuery.data?.pages[0]?.total ?? 0;

  const openModal = (tab: ModalTab) => {
    setModalTab(tab);
    setModalOpen(true);
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface-muted text-ink lg:h-screen lg:overflow-hidden">
      <TopBar
        onOpenAdd={() => openModal("add")}
        onOpenImport={() => openModal("import")}
      />

      {/* Responsive 2-column split-pane workbench */}
      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-3 p-4 sm:p-5 lg:min-h-0 lg:flex-row lg:items-stretch lg:gap-2">
        <div className="min-w-0 flex-1 lg:min-h-0">
          <ItemsPanel isSorting={sortedQuery.isFetching} />
        </div>

        <TransferDivider />

        <div className="min-w-0 flex-1 lg:min-h-0">
          <SortedPanel
            totalRawItems={totalRawItems}
            appliedFilters={appliedFilters}
            data={sortedQuery.data}
            isLoading={sortedQuery.isLoading}
            isFetching={sortedQuery.isFetching}
            isError={sortedQuery.isError}
            error={sortedQuery.error}
            onRetry={() => void sortedQuery.refetch()}
          />
        </div>
      </main>

      <AddImportModal
        open={modalOpen}
        initialTab={modalTab}
        onClose={() => setModalOpen(false)}
      />

      <Toaster
        theme={theme}
        position="bottom-right"
        richColors
        closeButton
        toastOptions={{
          duration: 3200,
        }}
      />
    </div>
  );
}

