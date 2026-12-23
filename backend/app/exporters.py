"""Export generators for CSV, TXT, and Excel (.xlsx) with formula injection protection."""

import csv
import io
from collections.abc import Sequence

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

from app.models import Item

DANGEROUS_FORMULA_PREFIXES = ("=", "+", "-", "@")


def sanitize_spreadsheet_text(value: str) -> str:
    """Mitigate CSV/Excel formula injection by prefixing risky strings with a single quote."""
    if value and value.startswith(DANGEROUS_FORMULA_PREFIXES):
        return f"'{value}"
    return value


def format_numeric_value(val: float) -> str:
    """Format numeric value cleanly without redundant trailing .0."""
    if float(val).is_integer():
        return str(int(val))
    return f"{val:g}"


def generate_csv_bytes(items: Sequence[Item]) -> bytes:
    """Generate RFC-4180 compliant UTF-8 with BOM CSV bytes."""
    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\r\n", quoting=csv.QUOTE_MINIMAL)
    writer.writerow(["Rank", "Name", "Value"])
    for rank, item in enumerate(items, start=1):
        safe_name = sanitize_spreadsheet_text(item.name)
        writer.writerow([rank, safe_name, format_numeric_value(item.value)])
    # Prefix UTF-8 BOM so Excel opens international characters reliably.
    return buffer.getvalue().encode("utf-8-sig")


def generate_txt_bytes(items: Sequence[Item]) -> bytes:
    """Generate a clean, human-readable fixed-width/tab-delimited text file starting with 'Sorted List'."""
    rank_header = "Rank"
    name_header = "Name"
    value_header = "Value"

    formatted_rows = [
        (str(rank), item.name, format_numeric_value(item.value))
        for rank, item in enumerate(items, start=1)
    ]

    rank_width = max([len(rank_header), *(len(r[0]) for r in formatted_rows)], default=len(rank_header))
    name_width = max([len(name_header), *(len(r[1]) for r in formatted_rows)], default=len(name_header))
    val_width = max([len(value_header), *(len(r[2]) for r in formatted_rows)], default=len(value_header))

    # Clamp extreme name width so lines remain pleasant to inspect in Notepad.
    name_width = min(name_width, 60)

    lines: list[str] = [
        "Sorted List",
        f"{rank_header:<{rank_width}}\t{name_header:<{name_width}}\t{value_header:>{val_width}}",
        f"{'-' * rank_width}\t{'-' * name_width}\t{'-' * val_width}",
    ]
    for rank_str, name_str, val_str in formatted_rows:
        lines.append(
            f"{rank_str:<{rank_width}}\t{name_str:<{name_width}}\t{val_str:>{val_width}}"
        )

    return ("\r\n".join(lines) + "\r\n").encode("utf-8")


def generate_xlsx_bytes(items: Sequence[Item]) -> bytes:
    """Generate a styled Excel workbook (.xlsx) with bold headers, frozen top row,
    auto-fitted column widths, numeric Value cells, and formula-injection protection.
    """
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Sorted List"

    headers = ["Rank", "Name", "Value"]
    sheet.append(headers)

    header_fill = PatternFill(start_color="0F172A", end_color="0F172A", fill_type="solid")
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    body_font = Font(name="Calibri", size=11, color="0F172A")
    zebra_fill = PatternFill(start_color="F8FAFC", end_color="F8FAFC", fill_type="solid")

    for col_idx in range(1, len(headers) + 1):
        cell = sheet.cell(row=1, column=col_idx)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = Alignment(
            horizontal="right" if col_idx == 3 else ("center" if col_idx == 1 else "left"),
            vertical="center",
        )
    sheet.row_dimensions[1].height = 24

    max_lengths = [len(h) for h in headers]

    for rank, item in enumerate(items, start=1):
        row_idx = rank + 1
        safe_name = sanitize_spreadsheet_text(item.name)

        rank_cell = sheet.cell(row=row_idx, column=1, value=rank)
        rank_cell.data_type = "n"
        rank_cell.number_format = "0"
        rank_cell.font = body_font
        rank_cell.alignment = Alignment(horizontal="center", vertical="center")

        name_cell = sheet.cell(row=row_idx, column=2, value=safe_name)
        name_cell.data_type = "s"
        name_cell.font = body_font
        name_cell.alignment = Alignment(horizontal="left", vertical="center")

        val_cell = sheet.cell(row=row_idx, column=3, value=float(item.value))
        val_cell.data_type = "n"
        val_cell.number_format = "0" if float(item.value).is_integer() else "0.00##"
        val_cell.font = body_font
        val_cell.alignment = Alignment(horizontal="right", vertical="center")

        if rank % 2 == 0:
            rank_cell.fill = zebra_fill
            name_cell.fill = zebra_fill
            val_cell.fill = zebra_fill

        max_lengths[0] = max(max_lengths[0], len(str(rank)))
        max_lengths[1] = max(max_lengths[1], len(safe_name))
        max_lengths[2] = max(max_lengths[2], len(format_numeric_value(item.value)))

    # Auto-fit column widths with comfortable padding.
    for col_idx, length in enumerate(max_lengths, start=1):
        letter = get_column_letter(col_idx)
        sheet.column_dimensions[letter].width = min(max(length + 4, 10), 64)

    # Freeze top header row and enable autofilter.
    sheet.freeze_panes = "A2"
    sheet.auto_filter.ref = f"A1:C{max(len(items) + 1, 1)}"

    output = io.BytesIO()
    workbook.save(output)
    output.seek(0)
    return output.getvalue()

