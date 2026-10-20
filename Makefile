
.PHONY: run destroy

run:
	docker compose up --build

destroy:
	docker compose down --volumes --remove-orphans
