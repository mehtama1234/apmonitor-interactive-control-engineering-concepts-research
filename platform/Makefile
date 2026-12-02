PYTHON ?= python3
.PHONY: dev test build export-static
dev:
	docker compose up --build

test:
	cd backend && $(PYTHON) -m pytest -v
	cd frontend && npm run test:historian && npx tsc --noEmit
	cd .. && $(PYTHON) labs/run_all_labs.py

build:
	cd frontend && npm run build

export-static:
	cd backend && $(PYTHON) export_static.py
	cd frontend && npm run build
