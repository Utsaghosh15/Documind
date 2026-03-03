#!/usr/bin/env bash
# Run the evaluation service using the venv and asyncio loop (required by ragas/nest_asyncio).
set -e
cd "$(dirname "$0")"
if [ -d ".venv" ]; then
  .venv/bin/python -m uvicorn main:app --host 0.0.0.0 --port 8002 --loop asyncio
else
  python -m uvicorn main:app --host 0.0.0.0 --port 8002 --loop asyncio
fi
