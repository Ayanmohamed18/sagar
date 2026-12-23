import { ArrowDown, ArrowRight, ArrowUp, RotateCcw, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { cn, validateRangeInputs } from "@/lib/utils";
import { useSortStore } from "@/store/useSortStore";
import type { SortByField } from "@/types/items";

interface FilterSortBarProps {
  isSorting: boolean;
}

export function FilterSortBar({ isSorting }: FilterSortBarProps) {
  const min = useSortStore((s) => s.min);
  const max = useSortStore((s) => s.max);
  const sortBy = useSortStore((s) => s.sortBy);
  const sortOrder = useSortStore((s) => s.sortOrder);
  const setMin = useSortStore((s) => s.setMin);
  const setMax = useSortStore((s) => s.setMax);
  const setSortBy = useSortStore((s) => s.setSortBy);
  const toggleSortOrder = useSortStore((s) => s.toggleSortOrder);
  const applyFilters = useSortStore((s) => s.applyFilters);
  const resetFilters = useSortStore((s) => s.resetFilters);

  const validation = validateRangeInputs(min, max);
  const hasCustomFilters =
    min.trim() !== "" || max.trim() !== "" || sortBy !== "value" || sortOrder !== "asc";

  const handleSubmit = (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!validation.isValid) {
      toast.error(validation.error ?? "Invalid range values.");
      return;
    }
    applyFilters();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="border-t border-line bg-surface-elevated px-3.5 py-3 sm:px-4"
      noValidate
    >
      <div className="flex flex-col gap-2.5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-12 sm:items-end">
          {/* Min bound */}
          <div className="sm:col-span-3">
            <label
              htmlFor="filter-min"
              className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-muted"
            >
              Min
            </label>
            <input
              id="filter-min"
              type="number"
              step="any"
              inputMode="decimal"
              value={min}
              onChange={(e) => setMin(e.target.value)}
              placeholder="No limit"
              aria-invalid={!validation.isValid}
              className={cn(
                "h-9 w-full rounded-md border bg-surface px-2.5 font-mono text-xs text-ink placeholder:font-sans placeholder:text-ink-muted/70 focus:outline-none focus:ring-2",
                validation.isValid
                  ? "border-line focus:border-accent focus:ring-accent/25"
                  : "border-rose-500/80 focus:border-rose-500 focus:ring-rose-500/20"
              )}
            />
          </div>

          {/* Max bound */}
          <div className="sm:col-span-3">
            <label
              htmlFor="filter-max"
              className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-muted"
            >
              Max
            </label>
            <input
              id="filter-max"
              type="number"
              step="any"
              inputMode="decimal"
              value={max}
              onChange={(e) => setMax(e.target.value)}
              placeholder="No limit"
              aria-invalid={!validation.isValid}
              className={cn(
                "h-9 w-full rounded-md border bg-surface px-2.5 font-mono text-xs text-ink placeholder:font-sans placeholder:text-ink-muted/70 focus:outline-none focus:ring-2",
                validation.isValid
                  ? "border-line focus:border-accent focus:ring-accent/25"
                  : "border-rose-500/80 focus:border-rose-500 focus:ring-rose-500/20"
              )}
            />
          </div>

          {/* Sort field */}
          <div className="sm:col-span-3">
            <label
              htmlFor="filter-sort-by"
              className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-muted"
            >
              Sort by
            </label>
            <select
              id="filter-sort-by"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortByField)}
              className="h-9 w-full rounded-md border border-line bg-surface px-2.5 text-xs font-medium text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
            >
              <option value="value">Value</option>
              <option value="name">Name</option>
            </select>
          </div>

          {/* Direction toggle */}
          <div className="sm:col-span-3">
            <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              Direction
            </span>
            <button
              type="button"
              onClick={toggleSortOrder}
              aria-label={`Sort direction: ${sortOrder === "asc" ? "Ascending" : "Descending"}. Click to toggle.`}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-line bg-surface px-2.5 text-xs font-medium text-ink transition hover:border-line-strong hover:bg-surface-muted focus:outline-none focus:ring-2 focus:ring-accent/25"
            >
              {sortOrder === "asc" ? (
                <>
                  <ArrowUp className="h-3.5 w-3.5 text-accent" />
                  <span>Asc</span>
                </>
              ) : (
                <>
                  <ArrowDown className="h-3.5 w-3.5 text-accent" />
                  <span>Desc</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Inline validation error + actions */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-h-[20px] flex-1">
            {!validation.isValid ? (
              <p
                role="alert"
                className="flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{validation.error}</span>
              </p>
            ) : hasCustomFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted transition hover:text-ink focus:outline-none focus:underline"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset filters</span>
              </button>
            ) : (
              <p className="text-[11px] text-ink-muted">
                Leave blank for unbounded range · Press{" "}
                <kbd className="rounded border border-line bg-surface px-1 py-0.5 font-mono text-[10px]">
                  Enter
                </kbd>{" "}
                to sort
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={!validation.isValid || isSorting}
            className={cn(
              "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md px-4 text-xs font-semibold tracking-wide text-white shadow-sm transition focus:outline-none focus:ring-2 focus:ring-accent/40",
              !validation.isValid
                ? "cursor-not-allowed bg-slate-400/70 dark:bg-slate-600/70"
                : "bg-accent hover:bg-accent-hover active:scale-[0.98]"
            )}
          >
            <span>{isSorting ? "sorting..." : "sort"}</span>
            <ArrowRight className={cn("h-3.5 w-3.5", isSorting && "animate-pulse")} />
          </button>
        </div>
      </div>
    </form>
  );
}

