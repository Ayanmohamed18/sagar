"""SQLAlchemy ORM models for ItemSort Studio."""

from datetime import datetime, timezone
from sqlalchemy import DateTime, Float, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Item(Base):
    """Represents a sortable item with a human-readable name, value, and manual order position."""

    __tablename__ = "items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    value: Mapped[float] = mapped_column(Float, nullable=False, index=True)
    position: Mapped[int] = mapped_column(Integer, nullable=False, index=True, default=0)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    def __repr__(self) -> str:
        return (
            f"Item(id={self.id!r}, name={self.name!r}, "
            f"value={self.value!r}, position={self.position!r})"
        )
