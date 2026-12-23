"""Domain query services with strict allow-listing, manual ordering, and CRUD."""

import math
from fastapi import HTTPException, status
from sqlalchemy import asc, desc, func, inspect, select, text, update
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.models import Item
from app.schemas import ItemCreate, ItemUpdate

# Strictly allow-listed sort fields and directions to prevent injection/tampering.
ALLOWED_SORT_COLUMNS = {
    "value": Item.value,
    "name": Item.name,
    "id": Item.id,
}
ALLOWED_SORT_ORDERS = {"asc", "desc"}


def ensure_schema_migrations(target_engine: Engine) -> None:
    """Add missing columns safely for pre-existing local databases (non-destructive)."""
    inspector = inspect(target_engine)
    if not inspector.has_table("items"):
        return

    columns = {col["name"] for col in inspector.get_columns("items")}
    if "position" not in columns:
        with target_engine.begin() as conn:
            conn.execute(text("ALTER TABLE items ADD COLUMN position INTEGER NOT NULL DEFAULT 0"))
            conn.execute(text("UPDATE items SET position = id"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS ix_items_position ON items (position)"))


def parse_optional_bound(raw: str | None, param_name: str) -> float | None:
    """Parse optional query bound string; blank strings become None."""
    if raw is None:
        return None
    stripped = raw.strip()
    if stripped == "":
        return None
    try:
        parsed = float(stripped)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Parameter '{param_name}' must be a valid number.",
        ) from exc
    if not math.isfinite(parsed):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Parameter '{param_name}' must be a finite number.",
        )
    return parsed


def validate_sort_params(
    min_raw: str | None,
    max_raw: str | None,
    sort_by: str,
    order: str,
) -> tuple[float | None, float | None, str, str]:
    """Validate and normalize filter/sort parameters."""
    min_val = parse_optional_bound(min_raw, "min")
    max_val = parse_optional_bound(max_raw, "max")

    if min_val is not None and max_val is not None and min_val > max_val:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid range: min ({min_val}) cannot be greater than max ({max_val}).",
        )

    normalized_sort_by = sort_by.strip().lower()
    if normalized_sort_by not in ALLOWED_SORT_COLUMNS:
        allowed = ", ".join(sorted(ALLOWED_SORT_COLUMNS.keys()))
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid sort_by '{sort_by}'. Allowed values: {allowed}.",
        )

    normalized_order = order.strip().lower()
    if normalized_order not in ALLOWED_SORT_ORDERS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid order '{order}'. Allowed values: asc, desc.",
        )

    return min_val, max_val, normalized_sort_by, normalized_order


def list_items_paginated(db: Session, page: int, limit: int) -> tuple[int, list[Item]]:
    """Return total row count and a page ordered by persistent manual position."""
    total = int(db.scalar(select(func.count(Item.id))) or 0)
    offset = (page - 1) * limit
    stmt = (
        select(Item)
        .order_by(asc(Item.position), asc(Item.id))
        .offset(offset)
        .limit(limit)
    )
    rows = list(db.scalars(stmt).all())
    return total, rows


def query_sorted_items(
    db: Session,
    min_val: float | None,
    max_val: float | None,
    sort_by: str,
    order: str,
) -> list[Item]:
    """Query filtered items with deterministic tie-breaker sorting (name ASC, id ASC)."""
    stmt = select(Item)
    if min_val is not None:
        stmt = stmt.where(Item.value >= min_val)
    if max_val is not None:
        stmt = stmt.where(Item.value <= max_val)

    primary_col = ALLOWED_SORT_COLUMNS[sort_by]
    primary_expr = asc(primary_col) if order == "asc" else desc(primary_col)

    order_clauses = [primary_expr]
    if sort_by != "name":
        order_clauses.append(asc(Item.name))
    if sort_by != "id":
        order_clauses.append(asc(Item.id))

    stmt = stmt.order_by(*order_clauses)
    return list(db.scalars(stmt).all())


def _next_position(db: Session) -> int:
    max_pos = db.scalar(select(func.max(Item.position)))
    return int(max_pos or 0) + 1


def create_item(db: Session, payload: ItemCreate) -> Item:
    """Insert a single item appended at the end of the manual list order."""
    item = Item(
        name=payload.name,
        value=payload.value,
        position=_next_position(db),
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


def create_items_bulk(db: Session, payloads: list[ItemCreate]) -> list[Item]:
    """Insert a batch of items atomically with sequential manual positions."""
    start_pos = _next_position(db)
    objects = [
        Item(name=entry.name, value=entry.value, position=start_pos + idx)
        for idx, entry in enumerate(payloads)
    ]
    db.add_all(objects)
    db.commit()
    for obj in objects:
        db.refresh(obj)
    return objects


def update_item(db: Session, item_id: int, payload: ItemUpdate) -> Item:
    """Update an item's name and/or value."""
    item = db.get(Item, item_id)
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Item {item_id} not found.",
        )
    if payload.name is None and payload.value is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide at least one field ('name' or 'value') to update.",
        )
    if payload.name is not None:
        item.name = payload.name
    if payload.value is not None:
        item.value = payload.value
    db.commit()
    db.refresh(item)
    return item


def delete_item(db: Session, item_id: int) -> None:
    """Delete a single item from the database."""
    item = db.get(Item, item_id)
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Item {item_id} not found.",
        )
    db.delete(item)
    db.commit()


def swap_items(db: Session, item_a_id: int, item_b_id: int) -> tuple[Item, Item]:
    """Atomically swap the persistent manual positions of two items."""
    if item_a_id == item_b_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot swap an item with itself.",
        )
    item_a = db.get(Item, item_a_id)
    item_b = db.get(Item, item_b_id)
    if item_a is None or item_b is None:
        missing = item_a_id if item_a is None else item_b_id
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Item {missing} not found.",
        )

    pos_a, pos_b = item_a.position, item_b.position
    # Handle legacy duplicate positions gracefully by normalizing if needed.
    if pos_a == pos_b:
        _normalize_positions(db)
        db.refresh(item_a)
        db.refresh(item_b)
        pos_a, pos_b = item_a.position, item_b.position

    item_a.position = pos_b
    item_b.position = pos_a
    db.commit()
    db.refresh(item_a)
    db.refresh(item_b)
    return item_a, item_b


def move_item(db: Session, item_id: int, target_item_id: int) -> Item:
    """Move item_id to target_item_id's position, shifting intervening items cleanly."""
    if item_id == target_item_id:
        item = db.get(Item, item_id)
        if item is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Item {item_id} not found.",
            )
        return item

    source = db.get(Item, item_id)
    target = db.get(Item, target_item_id)
    if source is None or target is None:
        missing = item_id if source is None else target_item_id
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Item {missing} not found.",
        )

    if source.position == target.position:
        _normalize_positions(db)
        db.refresh(source)
        db.refresh(target)

    old_pos = source.position
    new_pos = target.position

    if old_pos < new_pos:
        # Moving down: shift rows in (old_pos, new_pos] up by 1.
        db.execute(
            update(Item)
            .where(Item.position > old_pos, Item.position <= new_pos)
            .values(position=Item.position - 1)
        )
    else:
        # Moving up: shift rows in [new_pos, old_pos) down by 1.
        db.execute(
            update(Item)
            .where(Item.position >= new_pos, Item.position < old_pos)
            .values(position=Item.position + 1)
        )

    source.position = new_pos
    db.commit()
    db.refresh(source)
    return source


def _normalize_positions(db: Session) -> None:
    """Ensure every row has a strictly unique sequential position."""
    rows = list(db.scalars(select(Item).order_by(asc(Item.position), asc(Item.id))).all())
    for idx, row in enumerate(rows, start=1):
        row.position = idx
    db.commit()
