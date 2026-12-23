import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  FileType,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { downloadSortedExport } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { ExportFormat, SortFilterState } from "@/types/items";

interface ExportMenuProps {
  disabled: boolean;
  itemCount: number;
  filters: SortFilterState;
}

const EXPORT_OPTIONS: Array<{
  format: ExportFormat;
  label: string;
  extension: string;
  description: string;
  icon: typeof FileSpreadsheet;
}> = [
  {
    format: "csv",
    label: "CSV",
    extension: ".csv",
    description: "RFC-4180, UTF-8 with BOM",
    icon: FileType,
  },
  {
    format: "txt",
    label: "Notepad / Text",
    extension: ".txt",
    description: "Human-readable aligned table",
    icon: FileText,
  },
  {
    format: "xlsx",
    label: "Excel",
    extension: ".xlsx",
    description: "Formatted workbook & numeric cells",
    icon: FileSpreadsheet,
  },
];

export function ExportMenu({ disabled, itemCount, filters }: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const [downloadingFormat, setDownloadingFormat] = useState<ExportFormat | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const handleExport = async (format: ExportFormat) => {
    setOpen(false);
    setDownloadingFormat(format);
    try {
      const filename = await downloadSortedExport(format, filters);
      toast.success(`Downloaded ${filename}`, {
        description: `Exported ${itemCount.toLocaleString("en-US")} sorted ${itemCount === 1 ? "item" : "items"}.`,
      });
    } catch (err) {
      toast.error("Export failed", {
        description: err instanceof Error ? err.message : "Could not generate file.",
      });
    } finally {
      setDownloadingFormat(null);
    }
  };

  const isDisabled = disabled || downloadingFormat !== null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface-elevated px-3.5 py-3 sm:px-4">
      <p className="text-xs text-ink-muted">
        {disabled ? (
          "No matching rows to export."
        ) : (
          <>
            Ready to export{" "}
            <span className="font-mono font-semibold text-ink tabular-nums">
              {itemCount.toLocaleString("en-US")}
            </span>{" "}
            ranked {itemCount === 1 ? "row" : "rows"}
          </>
        )}
      </p>

      <div ref={containerRef} className="relative">
        <button
          type="button"
          disabled={isDisabled}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
          className={cn(
            "inline-flex h-9 items-center gap-2 rounded-md px-3.5 text-xs font-semibold shadow-sm transition focus:outline-none focus:ring-2 focus:ring-accent/40",
            isDisabled
              ? "cursor-not-allowed border border-line bg-surface-muted text-ink-muted"
              : "border border-line-strong bg-surface text-ink hover:border-accent/60 hover:bg-accent-soft/40"
          )}
        >
          {downloadingFormat ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
          ) : (
            <Download className="h-3.5 w-3.5 text-accent" />
          )}
          <span>{downloadingFormat ? `Exporting ${downloadingFormat.toUpperCase()}...` : "Download"}</span>
          <ChevronDown
            className={cn(
              "h-3.5 w-3.5 text-ink-muted transition-transform",
              open && "rotate-180"
            )}
          />
        </button>

        {open && !isDisabled && (
          <div
            role="menu"
            aria-label="Export formats"
            className="absolute bottom-11 right-0 z-20 w-64 overflow-hidden rounded-lg border border-line bg-surface p-1 shadow-xl"
          >
            {EXPORT_OPTIONS.map((option) => {
              const Icon = option.icon;
              return (
                <button
                  key={option.format}
                  type="button"
                  role="menuitem"
                  onClick={() => void handleExport(option.format)}
                  className="flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition hover:bg-accent-soft/70 focus:bg-accent-soft/70 focus:outline-none"
                >
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-surface-elevated text-accent">
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-ink">{option.label}</span>
                      <span className="font-mono text-[10px] font-medium text-ink-muted">
                        {option.extension}
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-muted">{option.description}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

