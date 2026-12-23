import type { CreateItemPayload } from "@/types/items";

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function formatValue(value: number): string {
  if (Number.isInteger(value)) {
    return value.toLocaleString("en-US");
  }
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 4,
  });
}

export function validateRangeInputs(
  minRaw: string,
  maxRaw: string
): { isValid: boolean; error: string | null } {
  const minTrimmed = minRaw.trim();
  const maxTrimmed = maxRaw.trim();

  const parsedMin = minTrimmed === "" ? null : Number(minTrimmed);
  const parsedMax = maxTrimmed === "" ? null : Number(maxTrimmed);

  if (parsedMin !== null && !Number.isFinite(parsedMin)) {
    return { isValid: false, error: "Min must be a valid finite number." };
  }
  if (parsedMax !== null && !Number.isFinite(parsedMax)) {
    return { isValid: false, error: "Max must be a valid finite number." };
  }
  if (parsedMin !== null && parsedMax !== null && parsedMin > parsedMax) {
    return { isValid: false, error: "Min must be less than or equal to Max." };
  }
  return { isValid: true, error: null };
}

export interface ParsedCsvResult {
  items: CreateItemPayload[];
  skippedRows: number;
  error: string | null;
}

/**
 * Minimal RFC-4180 aware CSV line splitter supporting quoted fields.
 */
function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Parse CSV text expecting either `name,value` or `index,name,value` columns.
 * Skips blank lines and an optional header row.
 */
export function parseItemsCsv(rawText: string): ParsedCsvResult {
  const lines = rawText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    return { items: [], skippedRows: 0, error: "No rows found in CSV input." };
  }

  const items: CreateItemPayload[] = [];
  let skippedRows = 0;

  lines.forEach((line, idx) => {
    const cols = splitCsvLine(line);
    if (cols.length < 2) {
      skippedRows += 1;
      return;
    }

    // Detect header row on first line.
    if (idx === 0) {
      const lowered = cols.map((c) => c.toLowerCase());
      if (lowered.includes("name") && lowered.includes("value")) {
        return;
      }
    }

    // Accept either [name, value] or [rank/index, name, value].
    const name = cols.length >= 3 ? cols[1] : cols[0];
    const valueRaw = cols.length >= 3 ? cols[2] : cols[1];
    const value = Number(valueRaw);

    if (!name || name.length > 120 || !Number.isFinite(value)) {
      skippedRows += 1;
      return;
    }

    items.push({ name, value });
  });

  if (items.length === 0) {
    return {
      items: [],
      skippedRows,
      error: "No valid rows found. Expected format: Name,Value (e.g., ABC,140).",
    };
  }

  return { items, skippedRows, error: null };
}

