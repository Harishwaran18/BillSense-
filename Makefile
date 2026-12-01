.PHONY: install test lint typecheck build dev-api dev-web up down seed openapi

install:
	cd backend && python -m pip install -e ".[dev]"
	cd frontend && npm ci

test:
	cd backend && PYTHONPATH=. python -m pytest
	cd frontend && npm test

lint:
	cd backend && python -m ruff check app tests && python -m ruff format --check app tests
	cd frontend && npm run lint

typecheck:
	cd frontend && npm run typecheck

build:
	cd frontend && npm run build

dev-api:
	cd backend && PYTHONPATH=. uvicorn app.main:app --reload --port 8000

dev-web:
	cd frontend && npm run dev

up:
	docker compose up --build

down:
	docker compose down -v

seed:
	cd backend && PYTHONPATH=. python -c "import asyncio; from app.db import init_db; asyncio.run(init_db())"

openapi:
	cd backend && PYTHONPATH=. python scripts/export_openapi.py
	cd frontend && npm run api:generate
