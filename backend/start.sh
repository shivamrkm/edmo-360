#!/bin/bash
set -e

# Run seed (idempotent — skips existing users)
python seed.py

# Start server
exec uvicorn app.main:app --host 0.0.0.0 --port 8080
