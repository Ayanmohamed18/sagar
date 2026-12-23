import type {
  BulkCreateResponse,
  CreateItemPayload,
  ExportFormat,
  ItemListResponse,
  MoveItemPayload,
  RawItem,
  SortedItemsResponse,
  SortFilterState,
  SwapItemsPayload,
  UpdateItemPayload,
} from "@/types/items";

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json();
    if (typeof body?.detail === "string") {
      return body.detail;
    }
    if (Array.isArray(body?.detail) && body.detail[0]?.msg) {
      return String(body.detail[0].msg);
    }
  } catch {
    // Fallback to status text below.
  }
  return response.statusText || `Request failed with status ${response.status}`;
}

function buildSortSearchParams(filters: SortFilterState): URLSearchParams {
  const params = new URLSearchParams();
  params.set("min", filters.min.trim());
  params.set("max", filters.max.trim());
  params.set("sort_by", filters.sortBy);
  params.set("order", filters.sortOrder);
  return params;
}

function extractFilenameFromHeader(headerValue: string | null, fallback: string): string {
  if (!headerValue) return fallback;
  const match = headerValue.match(/filename\*?=(?:UTF-8''|")?([^";\n]+)"?/i);
  if (match?.[1]) {
    try {
      return decodeURIComponent(match[1].trim());
    } catch {
      return match[1].trim();
    }
  }
  return fallback;
}

export async function fetchItemsPage(page: number, limit = 100): Promise<ItemListResponse> {
  const url = `${API_BASE}/api/items?page=${page}&limit=${limit}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new ApiError(await parseErrorMessage(response), response.status);
  }
  return response.json() as Promise<ItemListResponse>;
}

export async function fetchSortedItems(filters: SortFilterState): Promise<SortedItemsResponse> {
  const params = buildSortSearchParams(filters);
  const url = `${API_BASE}/api/items/sorted?${params.toString()}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new ApiError(await parseErrorMessage(response), response.status);
  }
  return response.json() as Promise<SortedItemsResponse>;
}

export async function createSingleItem(payload: CreateItemPayload): Promise<RawItem> {
  const response = await fetch(`${API_BASE}/api/items`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new ApiError(await parseErrorMessage(response), response.status);
  }
  return response.json() as Promise<RawItem>;
}

export async function createBulkItems(items: CreateItemPayload[]): Promise<BulkCreateResponse> {
  const response = await fetch(`${API_BASE}/api/items/bulk`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items }),
  });
  if (!response.ok) {
    throw new ApiError(await parseErrorMessage(response), response.status);
  }
  return response.json() as Promise<BulkCreateResponse>;
}

export async function updateItem(itemId: number, payload: UpdateItemPayload): Promise<RawItem> {
  const response = await fetch(`${API_BASE}/api/items/${itemId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new ApiError(await parseErrorMessage(response), response.status);
  }
  return response.json() as Promise<RawItem>;
}

export async function deleteItem(itemId: number): Promise<void> {
  const response = await fetch(`${API_BASE}/api/items/${itemId}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    throw new ApiError(await parseErrorMessage(response), response.status);
  }
}

export async function swapItems(payload: SwapItemsPayload): Promise<RawItem[]> {
  const response = await fetch(`${API_BASE}/api/items/swap`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new ApiError(await parseErrorMessage(response), response.status);
  }
  return response.json() as Promise<RawItem[]>;
}

export async function moveItem(payload: MoveItemPayload): Promise<RawItem> {
  const response = await fetch(`${API_BASE}/api/items/move`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new ApiError(await parseErrorMessage(response), response.status);
  }
  return response.json() as Promise<RawItem>;
}

export async function downloadSortedExport(
  format: ExportFormat,
  filters: SortFilterState
): Promise<string> {
  const params = buildSortSearchParams(filters);
  params.set("format", format);

  const response = await fetch(`${API_BASE}/api/items/export?${params.toString()}`);
  if (!response.ok) {
    throw new ApiError(await parseErrorMessage(response), response.status);
  }

  const blob = await response.blob();
  const fallbackName = `itemsort_sorted.${format}`;
  const filename = extractFilenameFromHeader(
    response.headers.get("Content-Disposition"),
    fallbackName
  );

  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

  return filename;
}
