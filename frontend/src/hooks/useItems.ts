import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createBulkItems,
  createSingleItem,
  deleteItem,
  fetchItemsPage,
  fetchSortedItems,
  moveItem,
  swapItems,
  updateItem,
} from "@/lib/api";
import type {
  CreateItemPayload,
  MoveItemPayload,
  SortFilterState,
  SwapItemsPayload,
  UpdateItemPayload,
} from "@/types/items";

const PAGE_LIMIT = 100;

export const itemsKeys = {
  all: ["items"] as const,
  rawList: () => [...itemsKeys.all, "raw"] as const,
  sorted: (filters: SortFilterState) => [...itemsKeys.all, "sorted", filters] as const,
};

export function useRawItemsInfinite() {
  return useInfiniteQuery({
    queryKey: itemsKeys.rawList(),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchItemsPage(pageParam, PAGE_LIMIT),
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((sum, page) => sum + page.items.length, 0);
      if (loaded >= lastPage.total || lastPage.items.length === 0) {
        return undefined;
      }
      return allPages.length + 1;
    },
    staleTime: 30_000,
  });
}

export function useSortedItemsQuery(filters: SortFilterState) {
  return useQuery({
    queryKey: itemsKeys.sorted(filters),
    queryFn: () => fetchSortedItems(filters),
    placeholderData: (previous) => previous,
    staleTime: 15_000,
  });
}

export function useAddItemMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateItemPayload) => createSingleItem(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: itemsKeys.all });
    },
  });
}

export function useBulkAddItemsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (items: CreateItemPayload[]) => createBulkItems(items),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: itemsKeys.all });
    },
  });
}

export function useUpdateItemMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdateItemPayload }) =>
      updateItem(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: itemsKeys.all });
    },
  });
}

export function useDeleteItemMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteItem(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: itemsKeys.all });
    },
  });
}

export function useSwapItemsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: SwapItemsPayload) => swapItems(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: itemsKeys.rawList() });
    },
  });
}

export function useMoveItemMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: MoveItemPayload) => moveItem(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: itemsKeys.rawList() });
    },
  });
}
