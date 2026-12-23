import { cn } from "@/lib/utils";
import { useSortStore } from "@/store/useSortStore";

export function TransferDivider() {
  const pulseTick = useSortStore((s) => s.pulseTick);

  return (
    <div
      aria-hidden="true"
      className="relative flex items-center justify-center py-1 lg:w-12 lg:py-0"
    >
      {/* Subtle connector line */}
      <div className="h-px w-full bg-line lg:h-full lg:w-px" />

      {/* Center animated => transfer badge */}
      <div className="absolute flex items-center justify-center">
        {pulseTick > 0 && (
          <span
            key={`ring-${pulseTick}`}
            className="animate-flow-ring pointer-events-none absolute h-10 w-10 rounded-full border-2 border-accent/60"
          />
        )}
        <div
          key={`arrow-${pulseTick}`}
          title="Sorted data flow"
          className={cn(
            "flex h-9 w-9 items-center justify-center rounded-full border border-line-strong bg-surface font-mono text-xs font-bold tracking-tight text-accent shadow-sm transition-colors",
            pulseTick > 0 &&
              "border-accent/60 bg-accent-soft lg:animate-transfer-pulse animate-transfer-pulse-vertical"
          )}
        >
          <span className="hidden lg:inline">=&gt;</span>
          <span className="inline rotate-90 lg:hidden">=&gt;</span>
        </div>
      </div>
    </div>
  );
}

