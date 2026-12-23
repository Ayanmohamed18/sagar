import { useEffect, useMemo, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Database,
  GripVertical,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  useAddItemMutation,
  useDeleteItemMutation,
  useMoveItemMutation,
  useRawItemsInfinite,
  useSwapItemsMutation,
  useUpdateItemMutation,
} from "@/hooks/useItems";
import { cn, formatValue } from "@/lib/utils";
import type { RawItem } from "@/types/items";
import { FilterSortBar } from "./FilterSortBar";

interface ItemsPanelProps {
  isSorting: boolean;
}

const ROW_HEIGHT = 42;

export function ItemsPanel({ isSorting }: ItemsPanelProps) {
  const scrollParentRef = useRef<HTMLDivElement>(null);
  const quickNameRef = useRef<HTMLInputElement>(null);

  // Quick manual insert bar state
  const [newName, setNewName] = useState("");
  const [newValue, setNewValue] = useState("");

  // Inline edit state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editValue, setEditValue] = useState("");

  // Drag-and-drop state
  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [dragOverId, setDragOverId] = useState<number | null>(null);

  // Explicit click-to-swap mode state
  const [swapMode, setSwapMode] = useState(false);
  const [swapFirstId, setSwapFirstId] = useState<number | null>(null);

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useRawItemsInfinite();

  const addMutation = useAddItemMutation();
  const updateMutation = useUpdateItemMutation();
  const deleteMutation = useDeleteItemMutation();
  const swapMutation = useSwapItemsMutation();
  const moveMutation = useMoveItemMutation();

  const items = useMemo(
    () => data?.pages.flatMap((page) => page.items) ?? [],
    [data]
  );
  const totalCount = data?.pages[0]?.total ?? 0;

  const rowVirtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollParentRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 16,
  });

  const virtualItems = rowVirtualizer.getVirtualItems();

  useEffect(() => {
    if (!virtualItems.length || !hasNextPage || isFetchingNextPage) return;
    const lastVisibleIndex = virtualItems[virtualItems.length - 1].index;
    if (lastVisibleIndex >= items.length - 20) {
      void fetchNextPage();
    }
  }, [virtualItems, hasNextPage, isFetchingNextPage, items.length, fetchNextPage]);

  // Allow Escape to cancel swap mode or inline edit cleanly.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setEditingId(null);
        setSwapMode(false);
        setSwapFirstId(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleQuickAdd = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleanedName = newName.trim();
    const parsedValue = Number(newValue);

    if (!cleanedName) {
      toast.error("Enter an item name before adding.");
      quickNameRef.current?.focus();
      return;
    }
    if (newValue.trim() === "" || !Number.isFinite(parsedValue)) {
      toast.error("Enter a valid numeric value.");
      return;
    }

    try {
      const created = await addMutation.mutateAsync({
        name: cleanedName,
        value: parsedValue,
      });
      setNewName("");
      setNewValue("");
      toast.success(`Added "${created.name}" (${formatValue(created.value)})`);
      quickNameRef.current?.focus();
    } catch (err) {
      toast.error("Could not add item", {
        description: err instanceof Error ? err.message : "Unknown error.",
      });
    }
  };

  const startEditing = (item: RawItem) => {
    if (swapMode) return;
    setEditingId(item.id);
    setEditName(item.name);
    setEditValue(String(item.value));
  };

  const saveEdit = async (itemId: number) => {
    const cleanedName = editName.trim();
    const parsedValue = Number(editValue);

    if (!cleanedName) {
      toast.error("Item name cannot be blank.");
      return;
    }
    if (editValue.trim() === "" || !Number.isFinite(parsedValue)) {
      toast.error("Value must be a valid finite number.");
      return;
    }

    try {
      await updateMutation.mutateAsync({
        id: itemId,
        payload: { name: cleanedName, value: parsedValue },
      });
      setEditingId(null);
      toast.success("Item updated");
    } catch (err) {
      toast.error("Could not update item", {
        description: err instanceof Error ? err.message : "Unknown error.",
      });
    }
  };

  const handleDelete = async (item: RawItem) => {
    try {
      await deleteMutation.mutateAsync(item.id);
      if (swapFirstId === item.id) setSwapFirstId(null);
      if (editingId === item.id) setEditingId(null);
      toast.success(`Deleted "${item.name}"`);
    } catch (err) {
      toast.error("Could not delete item", {
        description: err instanceof Error ? err.message : "Unknown error.",
      });
    }
  };

  const handleSwapRowClick = async (item: RawItem) => {
    if (!swapMode) return;
    if (swapFirstId === null) {
      setSwapFirstId(item.id);
      return;
    }
    if (swapFirstId === item.id) {
      setSwapFirstId(null);
      return;
    }
    const firstItem = items.find((i) => i.id === swapFirstId);
    try {
      await swapMutation.mutateAsync({
        item_a_id: swapFirstId,
        item_b_id: item.id,
      });
      toast.success(
        firstItem
          ? `Swapped "${firstItem.name}" and "${item.name}"`
          : "Swapped items"
      );
      setSwapFirstId(null);
    } catch (err) {
      toast.error("Could not swap items", {
        description: err instanceof Error ? err.message : "Unknown error.",
      });
    }
  };

  const handleDrop = async (targetItem: RawItem) => {
    const sourceId = draggedId;
    setDraggedId(null);
    setDragOverId(null);

    if (sourceId === null || sourceId === targetItem.id) return;
    const sourceItem = items.find((i) => i.id === sourceId);

    try {
      await moveMutation.mutateAsync({
        item_id: sourceId,
        target_item_id: targetItem.id,
      });
      toast.success(
        sourceItem
          ? `Moved "${sourceItem.name}" to row ${items.findIndex((i) => i.id === targetItem.id) + 1}`
          : "Reordered items"
      );
    } catch (err) {
      toast.error("Could not reorder item", {
        description: err instanceof Error ? err.message : "Unknown error.",
      });
    }
  };

  const toggleSwapMode = () => {
    setEditingId(null);
    setSwapMode((prev) => {
      const next = !prev;
      if (!next) setSwapFirstId(null);
      return next;
    });
  };

  const isMutatingOrder = swapMutation.isPending || moveMutation.isPending;

  return (
    <section
      aria-label="Raw Items List"
      className="flex h-[560px] flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-sm lg:h-full lg:min-h-0"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-line bg-surface px-4 py-3">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-ink-muted" />
          <h2 className="text-sm font-semibold text-ink">Items List</h2>
          <span className="inline-flex items-center rounded-full border border-line bg-surface-muted px-2 py-0.5 font-mono text-[11px] font-medium text-ink-secondary tabular-nums">
            {totalCount.toLocaleString("en-US")} {totalCount === 1 ? "item" : "items"}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {totalCount > items.length && items.length > 0 && (
            <span className="hidden text-[11px] text-ink-muted tabular-nums sm:inline">
              Loaded {items.length.toLocaleString("en-US")}
            </span>
          )}

          <button
            type="button"
            onClick={toggleSwapMode}
            disabled={items.length < 2}
            title="Toggle swap mode to swap any two rows"
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition focus:outline-none focus:ring-2 focus:ring-accent/30 disabled:cursor-not-allowed disabled:opacity-45",
              swapMode
                ? "border-accent bg-accent text-white shadow-sm"
                : "border-line bg-surface text-ink-secondary hover:border-line-strong hover:bg-surface-muted hover:text-ink"
            )}
          >
            <ArrowLeftRight className="h-3 w-3" />
            <span>{swapMode ? "Swapping" : "Swap"}</span>
          </button>

          <button
            type="button"
            onClick={() => void refetch()}
            title="Refresh items list"
            aria-label="Refresh items list"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-transparent text-ink-muted transition hover:border-line hover:bg-surface-muted hover:text-ink focus:outline-none focus:ring-2 focus:ring-accent/30"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", isLoading && "animate-spin")} />
          </button>
        </div>
      </div>

      {/* Inline Manual Insert Bar */}
      <form
        onSubmit={(e) => void handleQuickAdd(e)}
        className="flex items-center gap-2 border-b border-line bg-surface-elevated/80 px-3 py-2"
      >
        <input
          ref={quickNameRef}
          type="text"
          maxLength={120}
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Item name (e.g., ABC)"
          aria-label="New item name"
          className="h-8 min-w-0 flex-1 rounded-md border border-line bg-surface px-2.5 text-xs text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
        />
        <input
          type="number"
          step="any"
          inputMode="decimal"
          value={newValue}
          onChange={(e) => setNewValue(e.target.value)}
          placeholder="Value"
          aria-label="New item value"
          className="h-8 w-24 shrink-0 rounded-md border border-line bg-surface px-2.5 font-mono text-xs text-ink placeholder:font-sans placeholder:text-ink-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 sm:w-28"
        />
        <button
          type="submit"
          disabled={addMutation.isPending}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md bg-accent px-2.5 text-xs font-semibold text-white transition hover:bg-accent-hover disabled:opacity-60"
        >
          {addMutation.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
          )}
          <span className="hidden sm:inline">Add</span>
        </button>
      </form>

      {/* Swap Mode Banner */}
      {swapMode && (
        <div className="flex items-center justify-between border-b border-accent/25 bg-accent-soft px-3.5 py-1.5 text-[11px] font-medium text-accent">
          <span>
            {swapFirstId === null
              ? "Click the first row you want to swap."
              : "Now click a second row to swap positions."}
          </span>
          <button
            type="button"
            onClick={toggleSwapMode}
            className="font-semibold underline hover:opacity-80"
          >
            Done
          </button>
        </div>
      )}

      {/* Column Headers */}
      <div
        role="row"
        className="grid grid-cols-[24px_48px_1fr_92px_58px] items-center gap-1 border-b border-line bg-surface-elevated px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted"
      >
        <div aria-hidden="true" />
        <div role="columnheader">Index</div>
        <div role="columnheader">Name</div>
        <div role="columnheader" className="text-right">
          Value
        </div>
        <div role="columnheader" className="text-right">
          Edit
        </div>
      </div>

      {/* Virtualized Scroll Area */}
      <div
        ref={scrollParentRef}
        className="studio-scroll relative flex-1 overflow-auto bg-surface"
        role="table"
        aria-label="Source items"
      >
        {isLoading ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-ink-muted">
            <Loader2 className="h-5 w-5 animate-spin text-accent" />
            <span className="text-xs font-medium">Loading items...</span>
          </div>
        ) : isError ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-ink">Failed to load items</p>
              <p className="mt-0.5 text-xs text-ink-muted">
                {error instanceof Error ? error.message : "Could not reach backend API."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void refetch()}
              className="rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:bg-surface-muted"
            >
              Retry
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface-muted text-ink-muted">
              <Database className="h-4 w-4" />
            </div>
            <p className="text-sm font-semibold text-ink">Database is empty</p>
            <p className="max-w-xs text-xs text-ink-muted">
              Add your first real item using the <span className="font-medium text-ink">Name / Value</span>{" "}
              bar above or click <span className="font-medium text-ink">Import CSV</span> in the top bar.
            </p>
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

              const isEditing = editingId === item.id;
              const isDragged = draggedId === item.id;
              const isDragTarget = dragOverId === item.id && draggedId !== item.id;
              const isSwapSelected = swapFirstId === item.id;

              return (
                <div
                  key={item.id}
                  role="row"
                  draggable={!isEditing && !swapMode && !isMutatingOrder}
                  onDragStart={(e) => {
                    if (isEditing || swapMode) {
                      e.preventDefault();
                      return;
                    }
                    setDraggedId(item.id);
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", String(item.id));
                  }}
                  onDragOver={(e) => {
                    if (draggedId === null || draggedId === item.id) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dragOverId !== item.id) setDragOverId(item.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverId === item.id) setDragOverId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    void handleDrop(item);
                  }}
                  onDragEnd={() => {
                    setDraggedId(null);
                    setDragOverId(null);
                  }}
                  onClick={() => {
                    if (swapMode) void handleSwapRowClick(item);
                  }}
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: `${virtualRow.size}px`,
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                  className={cn(
                    "group grid grid-cols-[24px_48px_1fr_92px_58px] items-center gap-1 border-b border-line/60 px-3 text-xs transition-colors",
                    virtualRow.index % 2 === 1 && "bg-surface-elevated/40",
                    !swapMode && !isEditing && "hover:bg-accent-soft/50",
                    swapMode && "cursor-pointer hover:bg-accent-soft/80",
                    isSwapSelected && "bg-accent-soft ring-2 ring-inset ring-accent",
                    isDragged && "opacity-45",
                    isDragTarget && "border-t-2 border-t-accent bg-accent-soft/70"
                  )}
                >
                  {/* Drag Handle */}
                  <div
                    role="cell"
                    title={swapMode ? "Click row to swap" : "Drag to reorder"}
                    className={cn(
                      "flex items-center justify-center text-ink-muted/60",
                      !isEditing && !swapMode && "cursor-grab active:cursor-grabbing group-hover:text-ink-muted"
                    )}
                  >
                    {swapMode ? (
                      <ArrowLeftRight
                        className={cn(
                          "h-3.5 w-3.5",
                          isSwapSelected ? "text-accent" : "text-ink-muted/50"
                        )}
                      />
                    ) : (
                      <GripVertical className="h-3.5 w-3.5" />
                    )}
                  </div>

                  {/* Index */}
                  <div
                    role="cell"
                    className="font-mono text-[11px] text-ink-muted tabular-nums"
                  >
                    {virtualRow.index + 1}
                  </div>

                  {isEditing ? (
                    <>
                      <div role="cell" className="pr-1">
                        <input
                          type="text"
                          maxLength={120}
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void saveEdit(item.id);
                            } else if (e.key === "Escape") {
                              setEditingId(null);
                            }
                          }}
                          autoFocus
                          aria-label="Edit item name"
                          className="h-7 w-full rounded border border-accent bg-surface px-2 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-accent"
                        />
                      </div>
                      <div role="cell">
                        <input
                          type="number"
                          step="any"
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void saveEdit(item.id);
                            } else if (e.key === "Escape") {
                              setEditingId(null);
                            }
                          }}
                          aria-label="Edit item value"
                          className="h-7 w-full rounded border border-accent bg-surface px-2 text-right font-mono text-xs text-ink focus:outline-none focus:ring-1 focus:ring-accent"
                        />
                      </div>
                      <div role="cell" className="flex items-center justify-end gap-0.5">
                        <button
                          type="button"
                          onClick={() => void saveEdit(item.id)}
                          disabled={updateMutation.isPending}
                          title="Save"
                          aria-label="Save changes"
                          className="inline-flex h-6 w-6 items-center justify-center rounded text-emerald-600 hover:bg-emerald-500/15 dark:text-emerald-400"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          title="Cancel"
                          aria-label="Cancel edit"
                          className="inline-flex h-6 w-6 items-center justify-center rounded text-ink-muted hover:bg-surface-muted hover:text-ink"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div
                        role="cell"
                        onDoubleClick={() => startEditing(item)}
                        className="truncate pr-2 font-medium text-ink"
                        title={`${item.name} (double-click to edit)`}
                      >
                        {item.name}
                      </div>
                      <div
                        role="cell"
                        onDoubleClick={() => startEditing(item)}
                        className="text-right font-mono font-medium text-ink-secondary tabular-nums"
                        title="Double-click to edit"
                      >
                        {formatValue(item.value)}
                      </div>
                      <div role="cell" className="flex items-center justify-end gap-0.5">
                        {!swapMode && (
                          <>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                startEditing(item);
                              }}
                              title="Edit item"
                              aria-label={`Edit ${item.name}`}
                              className="inline-flex h-6 w-6 items-center justify-center rounded text-ink-muted opacity-70 transition hover:bg-surface-muted hover:text-accent hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleDelete(item);
                              }}
                              disabled={deleteMutation.isPending}
                              title="Delete item"
                              aria-label={`Delete ${item.name}`}
                              className="inline-flex h-6 w-6 items-center justify-center rounded text-ink-muted opacity-70 transition hover:bg-rose-500/15 hover:text-rose-600 hover:opacity-100 dark:hover:text-rose-400 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {(isFetchingNextPage || isMutatingOrder) && (
          <div className="sticky bottom-0 flex items-center justify-center gap-2 border-t border-line bg-surface/90 py-2 text-[11px] text-ink-muted backdrop-blur-sm">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
            <span>{isMutatingOrder ? "Saving order..." : "Loading more rows..."}</span>
          </div>
        )}
      </div>

      {/* Filter & Sort Footer */}
      <FilterSortBar isSorting={isSorting} />
    </section>
  );
}
