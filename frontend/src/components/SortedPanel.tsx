import { useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  AlertTriangle,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  FilterX,
  ListOrdered,
  Loader2,
} from "lucide-react";
import { cn, formatValue } from "@/lib/utils";
import { useSortStore } from "@/store/useSortStore";
import type { SortedItemsResponse, SortFilterState } from "@/types/items";
import { ExportMenu } from "./ExportMenu";

interface SortedPanelProps {
  totalRawItems: number;
  appliedFilters: SortFilterState;
  data?: SortedItemsResponse;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
}

const ROW_HEIGHT = 40;

export function SortedPanel({
  totalRawItems,
  appliedFilters,
  data,
  isLoading,
  isFetching,
  isError,
  error,
  onRetry,
}: SortedPanelProps) {
  const scrollParentRef = useRef<HTMLDivElement>(null);
  const resetFilters = useSortStore((s) => s.resetFilters);

  const items = data?.items ?? [];
  const matchedCount = data?.count ?? 0;

  const rowVirtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollParentRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 16,
  });

  const virtualItems = rowVirtualizer.getVirtualItems();

  const rangeSummary =
    appliedFilters.min || appliedFilters.max
      ? `${appliedFilters.min || "−∞"} to ${appliedFilters.max || "+∞"}`
      : "All values";

  return (
    <section
      aria-label="Sorted Results List"
      className="flex h-[520px] flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-sm lg:h-full lg:min-h-0"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-4 py-3">
        <div className="flex items-center gap-2">
          <ListOrdered className="h-4 w-4 text-accent" />
          <h2 className="text-sm font-semibold text-ink">Sorted List</h2>
          <span className="inline-flex items-center rounded-full border border-accent/30 bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent tabular-nums">
            Showing {matchedCount.toLocaleString("en-US")} of{" "}
            {totalRawItems.toLocaleString("en-US")} items
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
          <span className="rounded border border-line bg-surface-muted px-1.5 py-0.5 font-mono">
            {rangeSummary}
          </span>
          <span className="inline-flex items-center gap-1 rounded border border-line bg-surface-muted px-1.5 py-0.5 capitalize">
            {appliedFilters.sortOrder === "asc" ? (
              <ArrowUpNarrowWide className="h-3 w-3 text-accent" />
            ) : (
              <ArrowDownWideNarrow className="h-3 w-3 text-accent" />
            )}
            {appliedFilters.sortBy}
          </span>
          {isFetching && !isLoading && (
            <Loader2 className="ml-0.5 h-3.5 w-3.5 animate-spin text-accent" />
          )}
        </div>
      </div>

      {/* Column Headers */}
      <div
        role="row"
        className="grid grid-cols-[72px_1fr_110px] items-center border-b border-line bg-surface-elevated px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted"
      >
        <div role="columnheader">Rank</div>
        <div role="columnheader">Name</div>
        <div role="columnheader" className="text-right">
          Value
        </div>
      </div>

      {/* Virtualized Results Area */}
      <div
        ref={scrollParentRef}
        className="studio-scroll relative flex-1 overflow-auto bg-surface"
        role="table"
        aria-label="Sorted results"
      >
        {isLoading ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-ink-muted">
            <Loader2 className="h-5 w-5 animate-spin text-accent" />
            <span className="text-xs font-medium">Sorting items...</span>
          </div>
        ) : isError ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-ink">Unable to sort items</p>
              <p className="mt-0.5 text-xs text-ink-muted">
                {error instanceof Error ? error.message : "An unexpected error occurred."}
              </p>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:bg-surface-muted"
            >
              Retry
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface-muted text-ink-muted">
              <FilterX className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-ink">No matching items</p>
              <p className="mt-1 max-w-xs text-xs text-ink-muted">
                No entries fall within <span className="font-mono">{rangeSummary}</span>. Adjust your
                min/max bounds and click <span className="font-medium text-ink">sort &rarr;</span>.
              </p>
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:border-line-strong hover:bg-surface-muted"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div
            role="rowgroup"
            style={{
              height: `${rowVirtualizer.getTotalSize()}px`,
              width: "100%",
              position: "relative",
            }}
          >
            {virtualItems.map((virtualRow) => {
              const item = items[virtualRow.index];
              if (!item) return null;
              const isTopThree = item.rank <= 3;

              return (
                <div
                  key={`${item.id}-${item.rank}`}
                  role="row"
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: `${virtualRow.size}px`,
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                  className={cn(
                    "grid grid-cols-[72px_1fr_110px] items-center border-b border-line/60 px-4 text-xs transition-colors hover:bg-accent-soft/50",
                    virtualRow.index % 2 === 1 && "bg-surface-elevated/40"
                  )}
                >
                  <div role="cell">
                    <span
                      className={cn(
                        "inline-flex min-w-[26px] items-center justify-center rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums",
                        isTopThree
                          ? "bg-accent-soft text-accent"
                          : "text-ink-muted"
                      )}
                    >
                      {item.rank}
                    </span>
                  </div>
                  <div
                    role="cell"
                    className="truncate pr-3 font-medium text-ink"
                    title={item.name}
                  >
                    {item.name}
                  </div>
                  <div
                    role="cell"
                    className="text-right font-mono font-semibold text-ink tabular-nums"
                  >
                    {formatValue(item.value)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Export Footer */}
      <ExportMenu
        disabled={isLoading || isError || items.length === 0}
        itemCount={matchedCount}
        filters={appliedFilters}
      />
    </section>
  );
}

