.PHONY: dev dev-docker lint typecheck test validate install

install:
	pnpm install --frozen-lockfile || pnpm install

dev: ## start web + worker on dev storage (PGlite + .data/), no Docker
	BB_STORAGE=dev pnpm -r --parallel --filter web --filter worker dev

dev-docker: ## production-like: Postgres + MinIO + web + worker
	docker compose up --build

lint:
	pnpm exec biome lint .

typecheck:
	pnpm -r --if-present typecheck

test:
	pnpm -r --if-present test

validate:
	scripts/validate.sh
