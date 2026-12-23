import { useEffect, useMemo, useRef, useState } from "react";
import { FileSpreadsheet, Loader2, Plus, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { useAddItemMutation, useBulkAddItemsMutation } from "@/hooks/useItems";
import { cn, parseItemsCsv } from "@/lib/utils";

export type ModalTab = "add" | "import";

interface AddImportModalProps {
  open: boolean;
  initialTab: ModalTab;
  onClose: () => void;
}

const SAMPLE_CSV = `Name,Value
OMEGA-FAST,195.25
DELTA-PRIME,106.5
SIGMA-LITE,112`;

export function AddImportModal({ open, initialTab, onClose }: AddImportModalProps) {
  const [tab, setTab] = useState<ModalTab>(initialTab);
  const [name, setName] = useState("");
  const [valueRaw, setValueRaw] = useState("");
  const [csvText, setCsvText] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const addMutation = useAddItemMutation();
  const bulkMutation = useBulkAddItemsMutation();

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const parsedCsv = useMemo(() => {
    if (!csvText.trim()) return null;
    return parseItemsCsv(csvText);
  }, [csvText]);

  if (!open) return null;

  const handleAddSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim();
    const parsedValue = Number(valueRaw);

    if (!trimmedName) {
      toast.error("Please enter an item name.");
      return;
    }
    if (valueRaw.trim() === "" || !Number.isFinite(parsedValue)) {
      toast.error("Please enter a valid finite number for value.");
      return;
    }

    try {
      const created = await addMutation.mutateAsync({
        name: trimmedName,
        value: parsedValue,
      });
      toast.success(`Added "${created.name}" (${created.value})`);
      setName("");
      setValueRaw("");
      onClose();
    } catch (err) {
      toast.error("Could not add item", {
        description: err instanceof Error ? err.message : "Unknown error.",
      });
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setCsvText(text);
    } catch {
      toast.error("Could not read selected file.");
    } finally {
      event.target.value = "";
    }
  };

  const handleImportSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = parseItemsCsv(csvText);
    if (parsed.error || parsed.items.length === 0) {
      toast.error(parsed.error ?? "No valid CSV rows to import.");
      return;
    }

    try {
      const result = await bulkMutation.mutateAsync(parsed.items);
      toast.success(`Imported ${result.inserted.toLocaleString("en-US")} items`, {
        description:
          parsed.skippedRows > 0
            ? `Skipped ${parsed.skippedRows} invalid row(s).`
            : "Both panels have been refreshed.",
      });
      setCsvText("");
      onClose();
    } catch (err) {
      toast.error("Import failed", {
        description: err instanceof Error ? err.message : "Unknown error.",
      });
    }
  };

  const isBusy = addMutation.isPending || bulkMutation.isPending;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isBusy) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-line bg-surface shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 id="modal-title" className="text-sm font-semibold text-ink">
            Manage Dataset
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            aria-label="Close modal"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-muted transition hover:bg-surface-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 border-b border-line bg-surface-elevated p-1.5">
          <button
            type="button"
            onClick={() => setTab("add")}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition",
              tab === "add"
                ? "bg-surface text-ink shadow-sm ring-1 ring-line"
                : "text-ink-muted hover:text-ink"
            )}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Single Item</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("import")}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition",
              tab === "import"
                ? "bg-surface text-ink shadow-sm ring-1 ring-line"
                : "text-ink-muted hover:text-ink"
            )}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Import CSV</span>
          </button>
        </div>

        {/* Body */}
        {tab === "add" ? (
          <form onSubmit={(e) => void handleAddSubmit(e)} className="space-y-4 p-5">
            <div>
              <label
                htmlFor="new-item-name"
                className="mb-1.5 block text-xs font-medium text-ink-secondary"
              >
                Item Name
              </label>
              <input
                id="new-item-name"
                type="text"
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., ABC or CORE-NODE"
                autoFocus
                className="h-9 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
              />
            </div>

            <div>
              <label
                htmlFor="new-item-value"
                className="mb-1.5 block text-xs font-medium text-ink-secondary"
              >
                Numeric Value
              </label>
              <input
                id="new-item-value"
                type="number"
                step="any"
                value={valueRaw}
                onChange={(e) => setValueRaw(e.target.value)}
                placeholder="e.g., 140 or 98.75"
                className="h-9 w-full rounded-md border border-line bg-surface px-3 font-mono text-sm text-ink placeholder:font-sans placeholder:text-ink-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isBusy}
                className="h-9 rounded-md border border-line bg-surface px-3.5 text-xs font-medium text-ink-secondary transition hover:bg-surface-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-accent px-4 text-xs font-semibold text-white transition hover:bg-accent-hover disabled:opacity-60"
              >
                {addMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Add Item</span>
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={(e) => void handleImportSubmit(e)} className="space-y-3.5 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-ink-muted">
                Format: <code className="font-mono text-ink">Name,Value</code> or{" "}
                <code className="font-mono text-ink">Rank,Name,Value</code>
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCsvText(SAMPLE_CSV)}
                  className="text-xs font-medium text-accent hover:underline"
                >
                  Load sample
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink-secondary transition hover:border-line-strong hover:bg-surface-muted"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Choose file</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.txt,text/csv,text/plain"
                  onChange={(e) => void handleFileChange(e)}
                  className="hidden"
                />
              </div>
            </div>

            <textarea
              rows={7}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder={"Name,Value\nABC,140\nPQR,105\nXYZ,108"}
              className="studio-scroll w-full rounded-md border border-line bg-surface p-3 font-mono text-xs text-ink placeholder:text-ink-muted/60 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
            />

            {parsedCsv && (
              <div
                className={cn(
                  "rounded-md border px-3 py-2 text-xs",
                  parsedCsv.error
                    ? "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                    : "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                )}
              >
                {parsedCsv.error
                  ? parsedCsv.error
                  : `Ready to import ${parsedCsv.items.length.toLocaleString("en-US")} valid row(s)${
                      parsedCsv.skippedRows > 0
                        ? ` (${parsedCsv.skippedRows} skipped)`
                        : ""
                    }.`}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                disabled={isBusy}
                className="h-9 rounded-md border border-line bg-surface px-3.5 text-xs font-medium text-ink-secondary transition hover:bg-surface-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isBusy || !parsedCsv || Boolean(parsedCsv.error)}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-accent px-4 text-xs font-semibold text-white transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {bulkMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Import Rows</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

