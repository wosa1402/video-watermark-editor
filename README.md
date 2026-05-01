# Video Watermark Editor

Web-based video watermark editor with a React canvas UI and FastAPI/FFmpeg backend.

## Structure

- `frontend/`: React + TypeScript + Vite + react-konva editor
- `backend/`: FastAPI API and FFmpeg processing
- `backend/storage/`: runtime uploads, previews, watermark assets, and processed output

## Requirements

- Node.js 18+
- Python 3.11+
- FFmpeg available on `PATH`

On Ubuntu/Debian, FFmpeg can usually be installed with:

```bash
apt install ffmpeg
```

## Backend

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn app.main:app --reload --app-dir backend
```

The API runs at `http://localhost:8000`.

If `python3-venv` is not available in the current container, install dependencies into a local target directory:

```bash
python3 -m pip install --target backend/.python-packages -r backend/requirements.txt
PYTHONPATH=backend/.python-packages:backend python3 -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

## Frontend

```bash
cd frontend
npm install
npm run dev
```

The web UI runs at `http://localhost:5173`.

If the API is not on `http://localhost:8000`, set:

```bash
VITE_API_BASE_URL=http://your-api-host npm run dev
```
