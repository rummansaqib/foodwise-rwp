#!/bin/sh
# Starts the backend (internal, port 8000) and the gateway (public, $PORT or 8080).
set -e
cd /app/backend
python -m app.seed_data --if-empty
uvicorn app.main:app --host 127.0.0.1 --port 8000 &
cd /app/gateway
exec uvicorn gateway:app --host 0.0.0.0 --port "${PORT:-8080}"
