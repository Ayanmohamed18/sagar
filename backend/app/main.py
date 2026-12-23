"""FastAPI application entrypoint for ItemSort Studio."""

from contextlib import asynccontextmanager
from datetime import datetime, timezone
import io

from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import Base, SessionLocal, engine, get_db
from app.exporters import generate_csv_bytes, generate_txt_bytes, generate_xlsx_bytes
from app.models import Item
from app.schemas import (
    BulkCreateResponse,
    HealthResponse,
    ItemBulkCreate,
    ItemCreate,
    ItemListResponse,
    ItemOut,
    ItemUpdate,
    MessageResponse,
    MoveItemRequest,
    SortedItemOut,
    SortedItemsResponse,
    SortFilters,
    SwapItemsRequest,
)
from app.seed import seed_database_if_empty
from app.services import (
    create_item,
    create_items_bulk,
    delete_item,
    ensure_schema_migrations,
    list_items_paginated,
    move_item,
    query_sorted_items,
    swap_items,
    update_item,
    validate_sort_params,
)

settings = get_settings()

EXPORT_MEDIA_TYPES = {
    "csv": "text/csv; charset=utf-8",
    "txt": "text/plain; charset=utf-8",
    "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
}


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Ensure schema exists, apply safe migrations, and optionally seed sample data."""
    Base.metadata.create_all(bind=engine)
    ensure_schema_migrations(engine)
    if settings.seed_on_startup:
        db = SessionLocal()
        try:
            seed_database_if_empty(db)
        finally:
            db.close()
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    lifespan=lifespan,
    description="High-performance filtering, manual ordering, sorting, and export API for ItemSort Studio.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)


@app.get("/api/health", response_model=HealthResponse, tags=["system"])
def health_check(db: Session = Depends(get_db)) -> HealthResponse:
    total = int(db.scalar(select(func.count(Item.id))) or 0)
    return HealthResponse(
        status="ok",
        total_items=total,
        database_dialect=engine.dialect.name,
        seed_enabled=settings.seed_on_startup,
    )


@app.get("/api/items", response_model=ItemListResponse, tags=["items"])
def get_items(
    page: int = Query(1, ge=1, description="1-based page number."),
    limit: int = Query(100, ge=1, le=500, description="Items per page (max 500)."),
    db: Session = Depends(get_db),
) -> ItemListResponse:
    total, rows = list_items_paginated(db, page=page, limit=limit)
    return ItemListResponse(
        total=total,
        items=[ItemOut.model_validate(row) for row in rows],
    )


@app.get("/api/items/sorted", response_model=SortedItemsResponse, tags=["items"])
def get_sorted_items(
    min_val: str | None = Query(None, alias="min", description="Inclusive lower bound on value."),
    max_val: str | None = Query(None, alias="max", description="Inclusive upper bound on value."),
    sort_by: str = Query("value", description="Allow-listed sort column: value, name, id."),
    order: str = Query("asc", description="Allow-listed sort direction: asc, desc."),
    db: Session = Depends(get_db),
) -> SortedItemsResponse:
    parsed_min, parsed_max, norm_sort_by, norm_order = validate_sort_params(
        min_val, max_val, sort_by, order
    )
    rows = query_sorted_items(db, parsed_min, parsed_max, norm_sort_by, norm_order)
    ranked = [
        SortedItemOut(rank=index, id=row.id, name=row.name, value=row.value)
        for index, row in enumerate(rows, start=1)
    ]
    return SortedItemsResponse(
        count=len(ranked),
        filters=SortFilters(
            min=parsed_min,
            max=parsed_max,
            sort_by=norm_sort_by,
            order=norm_order,
        ),
        items=ranked,
    )


@app.get("/api/items/export", tags=["export"])
def export_sorted_items(
    export_format: str = Query(..., alias="format", description="Export format: csv, txt, or xlsx."),
    min_val: str | None = Query(None, alias="min", description="Inclusive lower bound on value."),
    max_val: str | None = Query(None, alias="max", description="Inclusive upper bound on value."),
    sort_by: str = Query("value", description="Allow-listed sort column: value, name, id."),
    order: str = Query("asc", description="Allow-listed sort direction: asc, desc."),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    fmt = export_format.strip().lower()
    if fmt not in EXPORT_MEDIA_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid format '{export_format}'. Allowed values: csv, txt, xlsx.",
        )

    parsed_min, parsed_max, norm_sort_by, norm_order = validate_sort_params(
        min_val, max_val, sort_by, order
    )
    rows = query_sorted_items(db, parsed_min, parsed_max, norm_sort_by, norm_order)

    if fmt == "csv":
        payload = generate_csv_bytes(rows)
    elif fmt == "txt":
        payload = generate_txt_bytes(rows)
    else:
        payload = generate_xlsx_bytes(rows)

    timestamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    filename = f"itemsort_sorted_{timestamp}.{fmt}"

    return StreamingResponse(
        io.BytesIO(payload),
        media_type=EXPORT_MEDIA_TYPES[fmt],
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "X-Content-Type-Options": "nosniff",
        },
    )


@app.post("/api/items", response_model=ItemOut, status_code=status.HTTP_201_CREATED, tags=["items"])
def add_item(payload: ItemCreate, db: Session = Depends(get_db)) -> ItemOut:
    item = create_item(db, payload)
    return ItemOut.model_validate(item)


@app.post(
    "/api/items/bulk",
    response_model=BulkCreateResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["items"],
)
def add_items_bulk(payload: ItemBulkCreate, db: Session = Depends(get_db)) -> BulkCreateResponse:
    if len(payload.items) > settings.max_bulk_items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Batch exceeds maximum limit of {settings.max_bulk_items} items.",
        )
    created = create_items_bulk(db, payload.items)
    return BulkCreateResponse(
        inserted=len(created),
        items=[ItemOut.model_validate(item) for item in created],
    )


@app.patch("/api/items/{item_id}", response_model=ItemOut, tags=["items"])
def patch_item(item_id: int, payload: ItemUpdate, db: Session = Depends(get_db)) -> ItemOut:
    updated = update_item(db, item_id, payload)
    return ItemOut.model_validate(updated)


@app.delete("/api/items/{item_id}", response_model=MessageResponse, tags=["items"])
def remove_item(item_id: int, db: Session = Depends(get_db)) -> MessageResponse:
    delete_item(db, item_id)
    return MessageResponse(status="deleted", detail=f"Item {item_id} deleted.")


@app.post("/api/items/swap", response_model=list[ItemOut], tags=["items"])
def swap_two_items(payload: SwapItemsRequest, db: Session = Depends(get_db)) -> list[ItemOut]:
    item_a, item_b = swap_items(db, payload.item_a_id, payload.item_b_id)
    return [ItemOut.model_validate(item_a), ItemOut.model_validate(item_b)]


@app.post("/api/items/move", response_model=ItemOut, tags=["items"])
def move_single_item(payload: MoveItemRequest, db: Session = Depends(get_db)) -> ItemOut:
    moved = move_item(db, payload.item_id, payload.target_item_id)
    return ItemOut.model_validate(moved)
