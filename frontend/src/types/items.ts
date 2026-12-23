export type SortByField = "value" | "name";
export type SortOrder = "asc" | "desc";
export type ExportFormat = "csv" | "txt" | "xlsx";

export interface RawItem {
  id: number;
  name: string;
  value: number;
  position: number;
}

export interface ItemListResponse {
  total: number;
  items: RawItem[];
}

export interface SortedItem {
  rank: number;
  id: number;
  name: string;
  value: number;
}

export interface SortFilterState {
  min: string;
  max: string;
  sortBy: SortByField;
  sortOrder: SortOrder;
}

export interface SortedItemsResponse {
  count: number;
  filters: {
    min: number | null;
    max: number | null;
    sort_by: string;
    order: string;
  };
  items: SortedItem[];
}

export interface CreateItemPayload {
  name: string;
  value: number;
}

export interface UpdateItemPayload {
  name?: string;
  value?: number;
}

export interface SwapItemsPayload {
  item_a_id: number;
  item_b_id: number;
}

export interface MoveItemPayload {
  item_id: number;
  target_item_id: number;
}

export interface BulkCreateResponse {
  inserted: number;
  items: RawItem[];
}
