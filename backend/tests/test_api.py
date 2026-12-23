"""Comprehensive API tests for ItemSort Studio."""

import io
from openpyxl import load_workbook
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.seed import seed_database_if_empty


@pytest.fixture()
def client() -> TestClient:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
        future=True,
    )
    TestingSessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)
    Base.metadata.create_all(bind=engine)

    with TestingSessionLocal() as db:
        seed_database_if_empty(db)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        yield TestClient(app)
    finally:
        app.dependency_overrides.clear()


def test_health_and_seeded_items(client: TestClient) -> None:
    health = client.get("/api/health")
    assert health.status_code == 200
    health_data = health.json()
    assert health_data["status"] == "ok"
    assert health_data["total_items"] == 50
    assert "database_dialect" in health_data

    resp = client.get("/api/items?page=1&limit=100")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 50
    assert len(data["items"]) == 50
    first_three = [(item["name"], item["value"]) for item in data["items"][:3]]
    assert first_three == [("ABC", 140.0), ("PQR", 105.0), ("XYZ", 108.0)]


def test_sorted_range_and_tie_breakers(client: TestClient) -> None:
    resp = client.get("/api/items/sorted?min=140&max=140&sort_by=value&order=asc")
    assert resp.status_code == 200
    body = resp.json()
    assert body["count"] == 2
    assert [row["name"] for row in body["items"]] == ["ABC", "GAMMA-SYNC"]
    assert [row["rank"] for row in body["items"]] == [1, 2]

    blank_resp = client.get("/api/items/sorted?min=&max=&sort_by=name&order=desc")
    assert blank_resp.status_code == 200
    assert blank_resp.json()["count"] == 50


def test_invalid_range_and_allow_list(client: TestClient) -> None:
    bad_range = client.get("/api/items/sorted?min=200&max=100")
    assert bad_range.status_code == 400
    assert "min" in bad_range.json()["detail"].lower()

    bad_sort = client.get("/api/items/sorted?sort_by=value;DROP%20TABLE%20items")
    assert bad_sort.status_code == 400

    bad_order = client.get("/api/items/sorted?order=random")
    assert bad_order.status_code == 400

    bad_fmt = client.get("/api/items/export?format=pdf")
    assert bad_fmt.status_code == 400


def test_exports_and_formula_injection_mitigation(client: TestClient) -> None:
    bulk = client.post(
        "/api/items/bulk",
        json={
            "items": [
                {"name": "=SUM(A1:A2)", "value": 999.5},
                {"name": "+CMD", "value": 999.6},
                {"name": "-ALERT", "value": 999.7},
                {"name": "@EXEC", "value": 999.8},
            ]
        },
    )
    assert bulk.status_code == 201
    assert bulk.json()["inserted"] == 4

    csv_resp = client.get("/api/items/export?format=csv&min=999&max=1000&sort_by=value&order=asc")
    assert csv_resp.status_code == 200
    assert csv_resp.headers["content-type"].startswith("text/csv")
    assert "attachment;" in csv_resp.headers["content-disposition"]
    assert csv_resp.content.startswith(b"\xef\xbb\xbf")
    csv_text = csv_resp.content.decode("utf-8-sig")
    assert csv_text.splitlines()[0] == "Rank,Name,Value"
    assert "'=SUM(A1:A2)" in csv_text
    assert "'+CMD" in csv_text
    assert "'-ALERT" in csv_text
    assert "'@EXEC" in csv_text

    txt_resp = client.get("/api/items/export?format=txt&min=105&max=108&sort_by=value&order=asc")
    assert txt_resp.status_code == 200
    assert txt_resp.headers["content-type"].startswith("text/plain")
    txt_text = txt_resp.content.decode("utf-8")
    assert txt_text.startswith("Sorted List")
    assert "PQR" in txt_text and "XYZ" in txt_text

    xlsx_resp = client.get("/api/items/export?format=xlsx&min=999&max=1000&sort_by=value&order=asc")
    assert xlsx_resp.status_code == 200
    assert "spreadsheetml.sheet" in xlsx_resp.headers["content-type"]
    wb = load_workbook(io.BytesIO(xlsx_resp.content))
    ws = wb.active
    assert ws.freeze_panes == "A2"
    assert [ws.cell(1, c).value for c in (1, 2, 3)] == ["Rank", "Name", "Value"]
    assert ws.cell(1, 1).font.bold is True
    assert ws.cell(2, 2).value == "'=SUM(A1:A2)"
    assert isinstance(ws.cell(2, 3).value, (int, float))
    assert ws.cell(2, 3).value == 999.5


def test_single_item_create_edit_and_delete(client: TestClient) -> None:
    created = client.post("/api/items", json={"name": "  DELTA-NEW  ", "value": 123.45})
    assert created.status_code == 201
    created_data = created.json()
    assert created_data["name"] == "DELTA-NEW"
    assert created_data["value"] == 123.45

    item_id = created_data["id"]
    patched = client.patch(f"/api/items/{item_id}", json={"name": "DELTA-UPDATED", "value": 250})
    assert patched.status_code == 200
    assert patched.json()["name"] == "DELTA-UPDATED"
    assert patched.json()["value"] == 250.0

    deleted = client.delete(f"/api/items/{item_id}")
    assert deleted.status_code == 200
    assert deleted.json()["status"] == "deleted"

    missing = client.delete(f"/api/items/{item_id}")
    assert missing.status_code == 404

    invalid = client.post("/api/items", json={"name": "   ", "value": 10})
    assert invalid.status_code == 422


def test_swap_and_drag_drop_move_persist_order(client: TestClient) -> None:
    initial = client.get("/api/items?page=1&limit=5").json()["items"]
    assert [row["name"] for row in initial[:4]] == ["ABC", "PQR", "XYZ", "ALPHA-CORE"]

    # Swap ABC (pos 1) and XYZ (pos 3)
    swap_resp = client.post(
        "/api/items/swap",
        json={"item_a_id": initial[0]["id"], "item_b_id": initial[2]["id"]},
    )
    assert swap_resp.status_code == 200

    after_swap = client.get("/api/items?page=1&limit=5").json()["items"]
    assert [row["name"] for row in after_swap[:4]] == ["XYZ", "PQR", "ABC", "ALPHA-CORE"]

    # Drag ALPHA-CORE (pos 4) up to position 1 (onto XYZ)
    move_resp = client.post(
        "/api/items/move",
        json={"item_id": after_swap[3]["id"], "target_item_id": after_swap[0]["id"]},
    )
    assert move_resp.status_code == 200

    after_move_up = client.get("/api/items?page=1&limit=5").json()["items"]
    assert [row["name"] for row in after_move_up[:4]] == ["ALPHA-CORE", "XYZ", "PQR", "ABC"]

    # Drag ALPHA-CORE (pos 1) back down to position 3 (onto PQR)
    move_down = client.post(
        "/api/items/move",
        json={"item_id": after_move_up[0]["id"], "target_item_id": after_move_up[2]["id"]},
    )
    assert move_down.status_code == 200

    after_move_down = client.get("/api/items?page=1&limit=5").json()["items"]
    assert [row["name"] for row in after_move_down[:4]] == ["XYZ", "PQR", "ALPHA-CORE", "ABC"]

    # Guard against swapping item with itself
    bad_swap = client.post(
        "/api/items/swap",
        json={"item_a_id": initial[0]["id"], "item_b_id": initial[0]["id"]},
    )
    assert bad_swap.status_code == 400
