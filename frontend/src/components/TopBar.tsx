import { ArrowUpDown, FileSpreadsheet, Moon, Plus, Sun } from "lucide-react";
import { useSortStore } from "@/store/useSortStore";

interface TopBarProps {
  onOpenAdd: () => void;
  onOpenImport: () => void;
}

export function TopBar({ onOpenAdd, onOpenImport }: TopBarProps) {
  const theme = useSortStore((s) => s.theme);
  const toggleTheme = useSortStore((s) => s.toggleTheme);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-white shadow-sm">
            <ArrowUpDown className="h-4 w-4" strokeWidth={2.2} />
          </div>
          <div className="leading-tight">
            <h1 className="text-sm font-semibold tracking-tight text-ink sm:text-base">
              ItemSort Studio
            </h1>
            <p className="hidden text-xs text-ink-muted sm:block">
              Range filter, deterministic sort &amp; export workbench
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 text-xs font-medium text-ink-secondary transition hover:border-line-strong hover:bg-surface-elevated hover:text-ink focus:outline-none focus:ring-2 focus:ring-accent/40 sm:px-3"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-ink-muted" />
            <span className="hidden sm:inline">Import CSV</span>
            <span className="sm:hidden">Import</span>
          </button>

          <button
            type="button"
            onClick={onOpenAdd}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-2.5 text-xs font-medium text-white shadow-sm transition hover:bg-accent-hover focus:outline-none focus:ring-2 focus:ring-accent/40 sm:px-3"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.4} />
            <span>Add Item</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-line bg-surface text-ink-secondary transition hover:border-line-strong hover:bg-surface-elevated hover:text-ink focus:outline-none focus:ring-2 focus:ring-accent/40"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

