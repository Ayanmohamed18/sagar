import { create } from "zustand";
import type { SortByField, SortFilterState, SortOrder } from "@/types/items";

type ThemeMode = "light" | "dark";

interface SortStoreState {
  // Controlled inputs in Left Panel Footer
  min: string;
  max: string;
  sortBy: SortByField;
  sortOrder: SortOrder;

  // Snapshot committed when user clicks "sort →" or presses Enter
  appliedFilters: SortFilterState;

  // Incremented on each sort trigger to pulse the center => transfer arrow
  pulseTick: number;

  // Light/Dark theme preference
  theme: ThemeMode;

  setMin: (min: string) => void;
  setMax: (max: string) => void;
  setSortBy: (sortBy: SortByField) => void;
  toggleSortOrder: () => void;
  setSortOrder: (order: SortOrder) => void;
  applyFilters: () => void;
  resetFilters: () => void;
  toggleTheme: () => void;
}

const DEFAULT_FILTERS: SortFilterState = {
  min: "",
  max: "",
  sortBy: "value",
  sortOrder: "asc",
};

function getInitialTheme(): ThemeMode {
  if (typeof window === "undefined") return "light";
  const saved = window.localStorage.getItem("itemsort-theme");
  if (saved === "dark" || saved === "light") return saved;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export const useSortStore = create<SortStoreState>((set, get) => ({
  min: DEFAULT_FILTERS.min,
  max: DEFAULT_FILTERS.max,
  sortBy: DEFAULT_FILTERS.sortBy,
  sortOrder: DEFAULT_FILTERS.sortOrder,
  appliedFilters: { ...DEFAULT_FILTERS },
  pulseTick: 0,
  theme: getInitialTheme(),

  setMin: (min) => set({ min }),
  setMax: (max) => set({ max }),
  setSortBy: (sortBy) => set({ sortBy }),
  toggleSortOrder: () =>
    set((state) => ({ sortOrder: state.sortOrder === "asc" ? "desc" : "asc" })),
  setSortOrder: (sortOrder) => set({ sortOrder }),

  applyFilters: () => {
    const { min, max, sortBy, sortOrder, pulseTick } = get();
    set({
      appliedFilters: {
        min: min.trim(),
        max: max.trim(),
        sortBy,
        sortOrder,
      },
      pulseTick: pulseTick + 1,
    });
  },

  resetFilters: () =>
    set((state) => ({
      min: "",
      max: "",
      sortBy: "value",
      sortOrder: "asc",
      appliedFilters: { ...DEFAULT_FILTERS },
      pulseTick: state.pulseTick + 1,
    })),

  toggleTheme: () =>
    set((state) => {
      const next: ThemeMode = state.theme === "dark" ? "light" : "dark";
      if (typeof window !== "undefined") {
        window.localStorage.setItem("itemsort-theme", next);
      }
      return { theme: next };
    }),
}));

