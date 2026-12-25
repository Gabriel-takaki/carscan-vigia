.PHONY: dev test

dev:
	cd apps/api && PYTHONPATH=. uvicorn carscan.main:app --reload --host 127.0.0.1 --port 8000

test:
	cd apps/api && PYTHONPATH=. pytest -q
