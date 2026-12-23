"""Idempotent optional sample data loader for ItemSort Studio.

Only executed when SEED_ON_STARTUP=true in backend/.env or environment variables.
"""

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Item

# 50 sample entries starting with ABC: 140, PQR: 105, XYZ: 108, including decimals & ties.
SEED_ITEMS: list[tuple[str, float]] = [
    ("ABC", 140),
    ("PQR", 105),
    ("XYZ", 108),
    ("ALPHA-CORE", 215.5),
    ("BETA-NODE", 89.25),
    ("GAMMA-SYNC", 140),
    ("DELTA-API", 64.75),
    ("EPSILON-DB", 312.4),
    ("ZETA-CACHE", 42.1),
    ("OMEGA-EDGE", 198.9),
    ("SIGMA-QUEUE", 105),
    ("THETA-AUTH", 77.5),
    ("LAMBDA-JOB", 156.8),
    ("KAPPA-LOGS", 23.45),
    ("NOVA-SEARCH", 284.0),
    ("ORION-MAIL", 91.6),
    ("PULSE-METRICS", 132.35),
    ("QUARTZ-CRON", 54.0),
    ("RADAR-ALERT", 173.25),
    ("SONAR-TRACE", 118.7),
    ("TITAN-STORE", 420.5),
    ("ULTRA-CDN", 265.15),
    ("VORTEX-GW", 149.9),
    ("WAVE-STREAM", 83.8),
    ("XENON-PROXY", 192.0),
    ("YIELD-BILL", 67.2),
    ("ZINC-VAULT", 308.65),
    ("AMBER-UI", 45.5),
    ("BRASS-SDK", 111.1),
    ("COBALT-CLI", 96.4),
    ("DRIFT-SYNC", 128.0),
    ("EMBER-HOOK", 74.95),
    ("FLINT-BUILD", 234.8),
    ("GRAPH-ENGINE", 355.25),
    ("HELIX-PIPE", 187.4),
    ("INDEX-BOT", 58.3),
    ("JADE-FORM", 102.75),
    ("KINETIC-ML", 489.99),
    ("LUMEN-CHART", 121.5),
    ("MIRAGE-MOCK", 31.0),
    ("NEXUS-RPC", 164.6),
    ("OPAL-THEME", 19.75),
    ("PRISM-DOCS", 86.2),
    ("QUILL-NOTES", 144.3),
    ("RIFT-BACKUP", 276.45),
    ("SOLAR-GRID", 205.0),
    ("TERRA-MESH", 342.15),
    ("UNITY-SSO", 138.85),
    ("VECTOR-IDX", 251.9),
    ("WREN-TASK", 12.5),
]


def seed_database_if_empty(db: Session) -> int:
    """Seed the items table with 50 sample entries if it is currently empty."""
    existing_count = db.scalar(select(func.count(Item.id))) or 0
    if existing_count > 0:
        return 0

    objects = [
        Item(name=name, value=float(value), position=index)
        for index, (name, value) in enumerate(SEED_ITEMS, start=1)
    ]
    db.add_all(objects)
    db.commit()
    return len(objects)
