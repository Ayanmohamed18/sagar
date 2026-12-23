"""Pydantic v2 schemas for request validation and API responses."""

import math
from pydantic import BaseModel, ConfigDict, Field, field_validator


def _validate_finite_float(val: float) -> float:
    if not math.isfinite(val):
        raise ValueError("Value must be a finite number.")
    return val


class ItemCreate(BaseModel):
    """Payload for creating a single item."""

    name: str = Field(..., min_length=1, max_length=120, description="Item label/name.")
    value: float = Field(..., description="Numeric value used for filtering and sorting.")

    @field_validator("name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Item name cannot be blank.")
        return cleaned

    @field_validator("value")
    @classmethod
    def check_finite(cls, v: float) -> float:
        return _validate_finite_float(v)


class ItemUpdate(BaseModel):
    """Payload for updating an existing item's name and/or value."""

    name: str | None = Field(None, min_length=1, max_length=120)
    value: float | None = Field(None)

    @field_validator("name")
    @classmethod
    def strip_optional_name(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Item name cannot be blank.")
        return cleaned

    @field_validator("value")
    @classmethod
    def check_optional_finite(cls, v: float | None) -> float | None:
        if v is None:
            return None
        return _validate_finite_float(v)


class ItemBulkCreate(BaseModel):
    """Payload for batch item creation."""

    items: list[ItemCreate] = Field(..., min_length=1)


class SwapItemsRequest(BaseModel):
    """Payload for swapping two items' positions in the Items List."""

    item_a_id: int = Field(..., ge=1)
    item_b_id: int = Field(..., ge=1)


class MoveItemRequest(BaseModel):
    """Payload for moving one item to another item's position (drag-and-drop)."""

    item_id: int = Field(..., ge=1)
    target_item_id: int = Field(..., ge=1)


class ItemOut(BaseModel):
    """Serialized raw item."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    value: float
    position: int


class ItemListResponse(BaseModel):
    """Paginated response for GET /api/items."""

    total: int
    items: list[ItemOut]


class SortedItemOut(BaseModel):
    """Serialized ranked item after filtering and sorting."""

    rank: int
    id: int
    name: str
    value: float


class SortFilters(BaseModel):
    """Echoed filter and sort parameters."""

    min: float | None = None
    max: float | None = None
    sort_by: str
    order: str


class SortedItemsResponse(BaseModel):
    """Response for GET /api/items/sorted."""

    count: int
    filters: SortFilters
    items: list[SortedItemOut]


class BulkCreateResponse(BaseModel):
    """Response for POST /api/items/bulk."""

    inserted: int
    items: list[ItemOut]


class MessageResponse(BaseModel):
    """Simple confirmation message response."""

    status: str
    detail: str


class HealthResponse(BaseModel):
    """Health check response."""

    status: str
    total_items: int
    database_dialect: str
    seed_enabled: bool
