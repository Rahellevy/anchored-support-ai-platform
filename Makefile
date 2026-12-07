# ============================================================
#  Anchored Support Platform — Docker Makefile
#  Usage: make <target>
#  Supports: macOS, Linux, Windows (Git Bash / WSL)
# ============================================================

APP_NAME        = AnchoredSupportPlatform
DOCKER_TIMEOUT  = 60

# ── Environment tier ───────────────────────────────────────
#   make <target>            → local (default): docker-compose.yml + docker-compose.local.yml, reads .env
#   make <target> ENV=prod   → production:      docker-compose.yml only, reads .env.prod
ENV ?= local

ifeq ($(ENV),prod)
  ENV_FILE := .env.prod
  COMPOSE  := docker compose -f docker-compose.yml --env-file $(ENV_FILE)
  APP_URL  := https://$$(grep -E '^SITE_ADDRESS=' $(ENV_FILE) | cut -d= -f2)
else ifeq ($(ENV),local)
  ENV_FILE := .env
  COMPOSE  := docker compose -f docker-compose.yml -f docker-compose.local.yml
  APP_URL  := https://localhost
else
  $(error ENV must be 'local' or 'prod' (got '$(ENV)'))
endif

# ── Detect OS ───────────────────────────────────────────────
ifeq ($(OS),Windows_NT)
  PLATFORM := windows
else
  UNAME := $(shell uname -s)
  ifeq ($(UNAME),Darwin)
    PLATFORM := macos
  else
    PLATFORM := linux
  endif
endif

	
# ── Colors ─────────────────────────────────────────────────
RESET  = \033[0m
BOLD   = \033[1m
GREEN  = \033[32m
YELLOW = \033[33m
CYAN   = \033[36m
RED    = \033[31m

.DEFAULT_GOAL := help

# ============================================================
#  HELP
# ============================================================

.PHONY: help
help:
	@echo ""
	@echo "$(BOLD)$(CYAN)$(APP_NAME) — Docker Commands$(RESET)"
	@echo ""
	@echo "  Tier: $(BOLD)$(ENV)$(RESET)   (add ENV=prod to any command for production; default is ENV=local)"
	@echo ""
	@echo "$(BOLD)Development$(RESET)"
	@echo "  make start-anchored-app            Start all services (builds if needed)"
	@echo "  make start-anchored-app-clean      Force rebuild and start all services"
	@echo "  make stop-anchored-app             Stop all services"
	@echo "  make remove-anchored-app           Stop everything and DELETE all local data (local only)"
	@echo "  make restart-anchored-app          Restart all services"
	@echo "  make restart-server                Restart only the backend service"
	@echo "  make restart-frontend              Restart only the client service"
	@echo ""
	@echo "$(BOLD)Logs$(RESET)"
	@echo "  make logs-all                      Tail logs from all services"
	@echo "  make logs-server                   Tail logs from the server"
	@echo "  make logs-frontend                 Tail logs from the client"
	@echo "  make logs-db                       Tail logs from the database"
	@echo ""
	@echo "$(BOLD)HTTPS / production$(RESET)"
	@echo "  make trust-local-cert              Trust Caddy's local certificate (once per machine)"
	@echo "  make deploy ENV=prod               On the server: pull, rebuild and restart (no log tail)"
	@echo "  make config                        Print the merged compose config for the current tier"
	@echo ""
	@echo "$(BOLD)Tests$(RESET)"
	@echo "  make test                          Run frontend (Jest) and backend (NUnit) unit tests"
	@echo ""
	@echo "$(BOLD)Formatting$(RESET)"
	@echo "  make format                        Format frontend (Prettier) and backend (CSharpier)"
	@echo "  make format-check                  Check formatting, like the GitHub workflow"
	
# ============================================================
#  DOCKER — cross-platform startup guard
# ============================================================

# Attempts to start Docker Desktop if not running, then waits
# until the daemon is ready. Behavior varies by platform:
#   macOS   — launches Docker.app via `open`
#   Windows — launches Docker Desktop via `start`
#   Linux   — Docker is daemon-managed; prints a hint if down

.PHONY: docker-start
docker-start: check-env-file
	@if ! docker info > /dev/null 2>&1; then \
	    echo "$(YELLOW)► Docker is not running. Attempting to start it...$(RESET)"; \
	    if [ "$(PLATFORM)" = "macos" ]; then \
	        open -a Docker; \
	    elif [ "$(PLATFORM)" = "windows" ]; then \
	        start "" "C:/Program Files/Docker/Docker/Docker Desktop.exe" 2>/dev/null || \
	        echo "$(YELLOW)  Could not auto-start Docker Desktop. Please start it manually.$(RESET)"; \
	    else \
	        echo "$(YELLOW)  Linux detected. Try: sudo systemctl start docker$(RESET)"; \
	        echo "$(RED)✖ Please start the Docker daemon and re-run the command.$(RESET)"; \
	        exit 1; \
	    fi; \
	    echo "$(YELLOW)► Waiting for Docker to be ready (max $(DOCKER_TIMEOUT)s)...$(RESET)"; \
	    elapsed=0; \
	    while ! docker info > /dev/null 2>&1; do \
	        if [ $$elapsed -ge $(DOCKER_TIMEOUT) ]; then \
	            echo "$(RED)✖ Docker did not start within $(DOCKER_TIMEOUT)s. Please start it manually.$(RESET)"; \
	            exit 1; \
	        fi; \
	        sleep 2; \
	        elapsed=$$((elapsed + 2)); \
	        printf "$(YELLOW).$(RESET)"; \
	    done; \
	    echo ""; \
	    echo "$(GREEN)✔ Docker is ready.$(RESET)"; \
	else \
	    echo "$(GREEN)✔ Docker is already running.$(RESET)"; \
	fi
    
    
# Stops early with a clear message instead of a compose error about unset variables.
.PHONY: check-env-file
check-env-file:
	@if [ ! -f "$(ENV_FILE)" ]; then \
	    echo "$(RED)✖ $(ENV_FILE) not found. Copy $(ENV_FILE).example to $(ENV_FILE) and fill it in.$(RESET)"; \
	    exit 1; \
	fi
	@if ! grep -qE '^SITE_ADDRESS=.+' "$(ENV_FILE)"; then \
	    echo "$(RED)✖ SITE_ADDRESS is missing in $(ENV_FILE). Add: SITE_ADDRESS=localhost (local) or your domain (prod).$(RESET)"; \
	    exit 1; \
	fi
	@echo "$(CYAN)► Tier: $(ENV) ($(ENV_FILE))$(RESET)"

# ============================================================
#  DEVELOPMENT
# ============================================================

.PHONY: start-anchored-app
start-anchored-app: docker-start
	@echo "$(CYAN)► Rebuilding and starting all services...$(RESET)"
	@$(COMPOSE) up -d --build
	@echo ""
	@echo "$(GREEN)✔ Services rebuilt and up.$(RESET)"
	@echo ""
	@echo "  Anchored App  →  $(APP_URL)"
	@echo ""
	@$(COMPOSE) logs -f --tail=100 server
	
.PHONY: start-anchored-app-clean
start-anchored-app-clean: docker-start
	@echo "$(CYAN)► Rebuilding and starting all services with clean build...$(RESET)"
	@$(COMPOSE) build --no-cache && $(COMPOSE) up -d
	@echo ""
	@echo "$(GREEN)✔ Services rebuilt and up.$(RESET)"
	@echo ""
	@echo "  Anchored App  →  $(APP_URL)"
	@echo ""
	@$(COMPOSE) logs -f --tail=100 server
	
.PHONY: stop-anchored-app
stop-anchored-app: docker-start
	@echo "$(CYAN)► Stopping all services...$(RESET)"
	@$(COMPOSE) down
	@echo "$(GREEN)✔ All services stopped.$(RESET)"
	
.PHONY: nuke-anchored-app
nuke-anchored-app: docker-start
	@if [ "$(ENV)" = "prod" ]; then \
	    echo "$(RED)✖ nuke-anchored-app is local only: it would delete the production database.$(RESET)"; \
        exit 1; \
    fi
	@echo "$(CYAN)► Stopping all services and deleting their data...$(RESET)"
	@$(COMPOSE) down -v
	@echo "$(GREEN)✔ All services stopped.$(RESET)"
	@echo "$(GREEN)✔ All volumes removed.$(RESET)"

.PHONY: restart-anchored-app
restart-anchored-app: docker-start
	@echo "$(CYAN)► Restarting all services...$(RESET)"
	@$(COMPOSE) restart
	@echo "$(GREEN)✔ All services restarted.$(RESET)"

.PHONY: restart-server
restart-server: docker-start
	@echo "$(CYAN)► Restarting Server...$(RESET)"
	@$(COMPOSE) restart server
	@echo "$(GREEN)✔ Server restarted.$(RESET)"

.PHONY: restart-frontend
restart-frontend: docker-start
	@echo "$(CYAN)► Restarting client...$(RESET)"
	@$(COMPOSE) restart frontend
	@echo "$(GREEN)✔ Client restarted.$(RESET)"
	
# ============================================================
#  LOGS
# ============================================================

.PHONY: logs-all
logs-all: docker-start
	@$(COMPOSE) logs -f --tail=100

.PHONY: logs-server
logs-server: docker-start
	@$(COMPOSE) logs -f --tail=100 server

.PHONY: logs-frontend
logs-frontend: docker-start
	@$(COMPOSE) logs -f --tail=100 frontend

.PHONY: logs-db
logs-db: docker-start
	@$(COMPOSE) logs -f --tail=100 db
# ============================================================
#  TESTS
# ============================================================

.PHONY: test test-frontend test-backend
test: test-frontend test-backend ## Run all unit tests

test-frontend: ## Jest tests (frontend)
	cd frontend && npm test

test-backend: ## NUnit tests (backend)
	dotnet test backend/anchored.slnx

# ============================================================
#  HTTPS / PRODUCTION
# ============================================================

# Production: pull the latest code, rebuild and restart in the background.
.PHONY: deploy
deploy: docker-start
	@if [ "$(ENV)" != "prod" ]; then echo "$(RED)✖ deploy is for the server: make deploy ENV=prod$(RESET)"; exit 1; fi
	git pull --ff-only
	$(COMPOSE) up -d --build
	@echo "$(GREEN)✔ Deployed → $(APP_URL)$(RESET)"

# Shows exactly what will run (merged files + variables). Useful to check a tier before starting it.
# Careful: the output includes secrets from the env file.
.PHONY: config
config: check-env-file
	@$(COMPOSE) config

# Local HTTPS: export Caddy's local root certificate and trust it, so https://localhost has no warning.
# Run once per machine, after the stack has started at least once (Caddy creates the certificate then).
.PHONY: trust-local-cert
trust-local-cert: docker-start
	@$(COMPOSE) cp caddy:/data/caddy/pki/authorities/local/root.crt ./caddy-root.crt
	@if [ "$(PLATFORM)" = "macos" ]; then \
	    sudo security add-trusted-cert -d -r trustRoot -k /Library/Keychains/System.keychain caddy-root.crt; \
	elif [ "$(PLATFORM)" = "windows" ]; then \
	    certutil -user -addstore Root caddy-root.crt; \
	else \
	    sudo cp caddy-root.crt /usr/local/share/ca-certificates/caddy-local.crt && sudo update-ca-certificates; \
	fi
	@echo "$(GREEN)✔ Trusted. Restart your browser, then open https://localhost$(RESET)"


# ============================================================
#  FORMATTING (same checks as the GitHub "Formatting" workflow)
# ============================================================

.PHONY: format format-check
format: ## Format frontend (Prettier) and backend (CSharpier)
	cd frontend && npm run format
	cd backend && dotnet tool restore && dotnet csharpier format .

format-check: ## Check formatting without changing files
	cd frontend && npm run format:check
	cd backend && dotnet tool restore && dotnet csharpier check .