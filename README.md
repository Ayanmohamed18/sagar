# ItemSort Studio

Production-grade, full-stack split-pane workbench for managing real numeric item datasets, reordering items via drag-and-drop or click-to-swap, filtering by inclusive `min`/`max` range, applying deterministic sorting, and exporting clean `.csv`, `.txt`, and `.xlsx` reports.

## Project Structure

```text
ItemSort Studio/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── config.py        # Loads backend/.env (SQLite or PostgreSQL, SEED_ON_STARTUP)
│   │   ├── database.py      # SQLAlchemy 2.x engine, session & SQLite WAL pragma
│   │   ├── models.py        # `items` table (id, name, value, position, created_at)
│   │   ├── schemas.py       # Pydantic v2 validation & response models
│   │   ├── seed.py          # Optional opt-in seeder (disabled by default)
│   │   ├── services.py      # Safe migration, CRUD, swap/move reorder & allow-listed sorting
│   │   ├── exporters.py     # Formula-safe CSV, TXT & styled XLSX builders
│   │   └── main.py          # FastAPI routes, CORS & startup lifespan
│   ├── tests/
│   │   └── test_api.py      # Pytest coverage for CRUD, swap/move, sorting, 400s & exports
│   ├── .env.example
│   └── requirements.txt
└── frontend/
    ├── index.html
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── .env.example
    └── src/
        ├── main.tsx
        ├── index.css
        ├── App.tsx
        ├── types/items.ts
        ├── lib/
        │   ├── api.ts
        │   └── utils.ts
        ├── store/useSortStore.ts
        ├── hooks/useItems.ts
        └── components/
            ├── TopBar.tsx
            ├── ItemsPanel.tsx      # Inline insert, edit, delete, drag-and-drop & swap mode
            ├── FilterSortBar.tsx
            ├── TransferDivider.tsx
            ├── SortedPanel.tsx
            ├── ExportMenu.tsx
            └── AddImportModal.tsx
```

## Database Setup (Real Data — No Mock Seed)

By default, **`SEED_ON_STARTUP=false`**, so no fake or mock rows are ever auto-inserted. Configuration is read automatically from `backend/.env`.

### Option A: Persistent Local SQLite (Zero Install)
1. Copy `backend/.env.example` to `backend/.env`:
   ```powershell
   Copy-Item backend\.env.example backend\.env
   ```
2. Keep the default values:
   ```env
   DATABASE_URL=sqlite:///./itemsort.db
   SEED_ON_STARTUP=false
   ```
3. To wipe any previous test database and start completely empty:
   ```powershell
   Remove-Item backend\itemsort.db, backend\itemsort.db-wal, backend\itemsort.db-shm -ErrorAction SilentlyContinue
   ```
   Restart the backend and it creates a fresh empty `items` table ready for real entries.

### Option B: PostgreSQL (Production Database)
1. Install the PostgreSQL driver inside the backend virtualenv:
   ```powershell
   backend\.venv\Scripts\pip.exe install "psycopg[binary]"
   ```
2. Create an empty database in PostgreSQL:
   ```sql
   CREATE DATABASE itemsort;
   ```
3. Update `backend/.env`:
   ```env
   DATABASE_URL=postgresql+psycopg://postgres:YOUR_PASSWORD@localhost:5432/itemsort
   SEED_ON_STARTUP=false
   ```
4. Start the backend — SQLAlchemy automatically creates the `items` table with indexes on `name`, `value`, and `position`.

*(If you ever want 50 sample demo rows loaded into an empty database, temporarily set `SEED_ON_STARTUP=true`.)*

## Quick Start

### 1. Backend (FastAPI + SQLAlchemy + openpyxl)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (React + Vite + TypeScript + Tailwind)
```powershell
cd frontend
npm install
npm run dev
```
Open [http://localhost:5173](http://localhost:5173).

## Manual List Controls (Persisted in DB)

- **Quick Insert:** Type `Name` and `Value` directly in the **Items List** top input bar and press `Enter` (or click **Add**).
- **Bulk CSV Import:** Click **Import CSV** in the top bar to upload a `.csv`/`.txt` file or paste `Name,Value` rows.
- **Inline Edit:** Click the pencil icon (or double-click any row's Name or Value), edit, and press `Enter` to save (`Esc` cancels).
- **Delete:** Hover a row and click the trash icon.
- **Drag & Drop Reorder:** Grab the grip handle (`⋮⋮`) on any row and drop it onto another row — order persists in the `position` column.
- **Click-to-Swap Mode:** Click **Swap** in the **Items List** header, click row A, then click row B to atomically swap their positions.

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health status, row count, DB dialect & seed flag |
| `GET` | `/api/items?page=1&limit=100` | Paginated raw items ordered by persistent `position ASC, id ASC` |
| `POST` | `/api/items` | Insert a single item (appended at next `position`) |
| `POST` | `/api/items/bulk` | Batch insert items atomically |
| `PATCH` | `/api/items/{item_id}` | Update an item's `name` and/or `value` |
| `DELETE` | `/api/items/{item_id}` | Delete a single item |
| `POST` | `/api/items/swap` | Atomically swap positions of `{ item_a_id, item_b_id }` |
| `POST` | `/api/items/move` | Move `{ item_id }` to `{ target_item_id }`'s position |
| `GET` | `/api/items/sorted?min=&max=&sort_by=value&order=asc` | Filtered & deterministically sorted items (`name ASC, id ASC` tie-breaker) |
| `GET` | `/api/items/export?format=csv\|txt\|xlsx&min=&max=&sort_by=value&order=asc` | Streams downloadable file with formula-injection protection |

## Verify Tests & Exports

```powershell
cd backend
.\.venv\Scripts\pytest.exe -v

curl.exe -OJ "http://127.0.0.1:8000/api/items/export?format=csv&min=100&max=150&sort_by=value&order=asc"
curl.exe -OJ "http://127.0.0.1:8000/api/items/export?format=txt&min=100&max=150&sort_by=value&order=asc"
curl.exe -OJ "http://127.0.0.1:8000/api/items/export?format=xlsx&min=100&max=150&sort_by=value&order=asc"
```
