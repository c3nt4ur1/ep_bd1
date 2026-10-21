
.PHONY: run destroy restart restart-frontend restart-backend

run:
	docker compose up --build -d

destroy:
	docker compose down --volumes --remove-orphans

restart: destroy run

restart-frontend:
	docker compose up --build --force-recreate -d frontend

restart-backend:
	docker compose up --build --force-recreate -d backend
