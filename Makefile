
.PHONY: run destroy

run:
	docker compose up --build -d

destroy:
	docker compose down --volumes --remove-orphans
