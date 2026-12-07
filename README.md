# Anchored Support Services: AI Conversation Platform

Clinician-connected AI conversation platform, a proof of concept for Anchored Support Services.
Patients chat with an AI assistant between sessions; therapists review conversations and red-flag alerts;
administrators manage accounts, red-flag rules, the knowledge base and AI spending.

**Synthetic data only.** This proof of concept must not hold real patient information.


- [Development](#development)
- [Production deployment](#production-deployment)
- [How configuration works](#how-configuration-works)
- [Tests and formatting](#tests-and-formatting)
- [Troubleshooting](#troubleshooting)

---

## Development

### What you need

| Tool | Version | Used for |
|---|---|---|
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) | Compose v2.24+ | Running the whole app |
| `make` | any | The commands below (preinstalled on macOS/Linux; Windows: Git Bash or WSL) |
| [Node.js](https://nodejs.org/) | 24 | Frontend tests, formatting, `npm run dev` |
| [.NET SDK](https://dotnet.microsoft.com/download) | 10 | Backend tests, formatting, migrations, running the API from an IDE |
| OpenAI API key | | AI replies and AI red-flag checks (a separate key from production's) |

Docker alone is enough to run the app. Node and .NET are only needed for tests, formatting and working on the code.

### First-time setup

```bash
git clone <repo-url> && cd anchored-support-ai-platform
cp .env.example .env              # then set OPENAI_API_KEY in .env
make start-anchored-app           # builds and starts everything, then follows the server log
```

1. Open **https://localhost**. The first time, the browser warns about the certificate: run
   `make trust-local-cert` once (it asks for your password), restart the browser, and the warning is gone.
2. Sign in with a demo account (below).
3. For tests and formatting, install the tools once:
```bash
cd frontend && npm ci && cd ..
cd backend && dotnet tool restore && cd ..
```

### Demo accounts (local only)

| Role | Email | Password |
|---|---|---|
| Admin | admin@anchored.com | Anchor3dAdmin! |
| Therapist | therapist@anchored.com | Anchor3dTherapist! |
| Patient | patient@anchored.com | Anchor3dPatient! |

More test accounts (extra therapists, assigned and unassigned patients) are created with the password
`Anchor3dTest!`. The list is in `backend/anchored/SeedScripts/UserSeeder.cs`. None of these exist in production.

### Everyday commands

| Command | What it does |
|---|---|
| `make start-anchored-app` | Build and start everything, then follow the server log (Ctrl+C stops following, not the app) |
| `make start-anchored-app-clean` | Same, rebuilding without Docker's cache |
| `make stop-anchored-app` | Stop everything (data is kept) |
| `make nuke-anchored-app` | Stop everything and **delete all local data** (database, uploaded files, local certificate). Local only |
| `make restart-server` / `make restart-frontend` | Restart one service |
| `make logs-server` / `logs-frontend` / `logs-db` / `logs-all` | Follow logs |
| `make test` | Unit tests (Jest + NUnit) |
| `make test-frontend` | Jest unit tests|
| `make test-backend` | NUnit unit tests |
| `make format` / `make format-check` | Format code / check it like CI does |
| `make help` | List all commands |

### Optional: Frontend with hot reload

You don't need this to run or test the app. `make start-anchored-app` already serves the frontend at
https://localhost, and `npm test` runs the frontend tests without it.

The Docker frontend is a built copy, so it only shows your changes after
`make start-anchored-app` rebuilds it. With Vite's dev server, changes show in the browser as soon as you save:

```bash
make start-anchored-app        # the API runs in Docker on localhost:8080
cd frontend && npm run dev     # open http://localhost:5173 (Vite forwards /api and /hubs to :8080)
```

**Without the backend** (UI work only): create `frontend/.env.development.local` containing `VITE_MOCK_AUTH=true`,
then restart `npm run dev`. The app uses fake data: any password works, and the email picks the role
(`admin@…`, `patient@…`, anything else = therapist). Sending chat messages still needs the real backend.
Mock mode only works under `npm run dev`, never in a Docker or production build.

### Optional: run the API outside Docker (for debugging)

Docker already runs the API, so this is only for breakpoints or debugging. Stop the Docker copy first; both use port 8080:

```bash
docker compose -f docker-compose.yml -f docker-compose.local.yml stop server
```

Then start the API from your IDE (Rider, Visual Studio, VS Code with C# Dev Kit) by running the `anchored` project,
or from a terminal:

```bash
cd backend/anchored && dotnet run
```

It finds the Docker database through `appsettings.Development.json`. It doesn't read `.env`, so give it the
OpenAI key once with user-secrets (stored on your machine, outside the repo):

```bash
cd backend/anchored
dotnet user-secrets init
dotnet user-secrets set "OpenAI:ApiKey" "sk-..."
```
### Database

- **Migrations apply automatically** when the API starts.
- **After changing a model**, add a migration (first install the tool once: `dotnet tool install --global dotnet-ef`):
  ```bash
  cd backend/anchored && dotnet ef migrations add DescribeTheChange
  ```
- **Optional: look inside the database** with any Postgres client (Rider/DataGrip, pgAdmin, TablePlus,
  VS Code's PostgreSQL extension, or `psql`): host `localhost`, port `5432`, database/user/password from `.env`.
- **Start over with an empty database** (deletes all local data, including uploaded knowledge-base files):
  ```bash
  make nuke-anchored-app
  make start-anchored-app
  make trust-local-cert     # the local HTTPS certificate is recreated too
  ```
 
---

## Production deployment

### What you need

- **A Linux server with Docker,** e.g. a 2 GB VPS (DigitalOcean, Hetzner, Lightsail) running Ubuntu.
- **A domain** (or subdomain) whose DNS **A record** points at the server's IP.
- **Ports 80 and 443 open** to the internet. Caddy needs both to get the HTTPS certificate.
- **A production OpenAI API key** in its own OpenAI project, with a **monthly budget limit set in the OpenAI dashboard**
  as a hard stop on top of the app's own $50 budget tracking.

### First deploy

1. **Prepare the server** (Ubuntu):
```bash
curl -fsSL https://get.docker.com | sudo sh
sudo apt install -y git make
sudo ufw allow OpenSSH && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable
```
Log in with SSH keys, not passwords.
2. **Get the code and create the production settings:**
```bash
git clone <repo-url> && cd anchored-support-ai-platform
cp .env.prod.example .env.prod
nano .env.prod          # fill in every value; generate passwords with: openssl rand -base64 24
chmod 600 .env.prod     # only your user can read it
```
Every value must be new: never reuse the local or demo passwords.
3. **Start it:**
```bash
make start-anchored-app ENV=prod
```
On first start, the API creates the database tables and **one admin account** from `SEED_ADMIN_EMAIL` /
`SEED_ADMIN_PASSWORD`, and Caddy requests the certificate (allow a minute).
4. **Check it** at `https://your-domain`:
    - Sign in as the admin and **change the admin password**.
    - Create a therapist and a patient (Users → Add user), assign them, send a chat message, trigger a red flag.
    - Check Monitoring shows the AI spending.

### Updating

```bash
make deploy ENV=prod      # git pull, rebuild, restart (migrations run automatically)
make logs-server ENV=prod # watch the startup
```

### Backups

Run nightly (e.g. with `cron`) and copy the files **off the server**. Test a restore once.

```bash
# Database
docker compose -f docker-compose.yml --env-file .env.prod exec -T db \
  sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > "db-$(date +%F).sql.gz"
 
# Uploaded knowledge-base files (the volume name starts with the project folder name)
docker run --rm -v anchored-support-ai-platform_kb-files:/data -v "$PWD":/backup alpine \
  tar czf "/backup/kb-files-$(date +%F).tgz" -C /data .
 
# Restore the database
gunzip -c db-YYYY-MM-DD.sql.gz | docker compose -f docker-compose.yml --env-file .env.prod exec -T db \
  sh -c 'psql -U "$POSTGRES_USER" "$POSTGRES_DB"'
```

### Before go-live

- [ ] Synthetic data only (real patient data would need HIPAA agreements with OpenAI and the host).
- [ ] `.env.prod` has new, strong values, is `chmod 600`, and is not in git.
- [ ] Admin password changed after the first login; no demo/test accounts exist.
- [ ] OpenAI monthly budget limit set in the OpenAI dashboard.
- [ ] Backups run and a restore was tested.
- [ ] Only ports 22, 80 and 443 are open.

---

## How configuration works

Every `make` command runs against a tier: `local` by default, or `ENV=prod`.

| | Local (`make …`) | Production (`make … ENV=prod`) |
|---|---|---|
| Compose files | `docker-compose.yml` + `docker-compose.local.yml` | `docker-compose.yml` only |
| Settings file | `.env` (from `.env.example`) | `.env.prod` (from `.env.prod.example`, server only) |
| URL | https://localhost | https://your-domain |
| ASP.NET environment | Development (demo + test accounts) | Production (roles + one admin) |
| Published ports | 80/443 (Caddy), 5432 (db), 8080 (API, for `npm run dev`) | 80/443 (Caddy) only |
| HTTPS certificate | Caddy's own local one (`make trust-local-cert`) | Let's Encrypt, renewed automatically |

- **Secrets never go in `appsettings*.json` or git.** Docker passes them to the API as environment variables from the
  settings file (`ConnectionStrings__Default`, `OpenAI__ApiKey`, `Seed__Admin__Password`, …). The browser never
  receives the OpenAI key.
- **`appsettings.json`** holds shared, non-secret settings (AI pricing, limits). **`appsettings.Production.json`**
  only quiets logging. **`appsettings.Development.json`** has the local database and demo accounts for `dotnet run`.
- **`make config`** prints the merged configuration for a tier. The output contains secrets, so don't share it.
- **AI failures are reported, not hidden:** if OpenAI fails, the chat shows an error instead of a made-up reply, and a
  failed AI red-flag check is logged instead of being reported as "no concerns". Phrase rules still run.

---

## Tests and formatting

| | Frontend | Backend |
|---|---|---|
| Unit tests | Jest + Testing Library: `cd frontend && npm test` | NUnit: `dotnet test backend/anchored.slnx` |
| Where tests live | Next to the code: `src/**/Name.test.ts(x)` | `backend/anchored.Tests/` |
| Formatter | Prettier (`frontend/.prettierrc.json`) | CSharpier (`backend/.csharpierrc.json`) |

- `make test`, `make format` and `make format-check` run both sides.
- **GitHub runs both on every pull request** (`.github/workflows/tests.yml` and `format.yml`), as separate checks.
  A formatting failure marks each file on the PR and shows the fix command in the run summary.
- **Frontend tests** can't import code that reads `import.meta.env` (`api/mockMode.ts`): mock the hook or API module
  instead, as `AddUserModal.test.tsx` does. `npm run build` type-checks the tests.
---

## Troubleshooting

| Problem | Fix |
|---|---|
| `SITE_ADDRESS is missing in .env` | Add `SITE_ADDRESS=localhost` and `HSTS_MAX_AGE=0` to `.env` (newer `.env.example` has them). |
| `Bind for 0.0.0.0:80 failed: port is already allocated` | Something else uses port 80. Find it: `docker ps --filter publish=80`; stop it (often an old stack), or on macOS `sudo apachectl stop`. |
| Browser warns about the certificate on https://localhost | Run `make trust-local-cert`, then restart the browser. |
| `npm run dev` logs `ECONNREFUSED /api/...` | The API isn't running on :8080. Start the stack with `make start-anchored-app` (or run the API from an IDE). |
| Everyone is logged out after the server container is rebuilt | Expected for now: the keys that protect login cookies live inside the container. To keep sessions across rebuilds (worth doing before production), store them in Postgres with `PersistKeysToDbContext<AppDbContext>()`. |
| `make test-backend` fails with missing CSharpier/NUnit | Run `cd backend && dotnet tool restore`, and check the .NET 10 SDK is installed (`dotnet --version`). |
| Need a clean local database | `make nuke-anchored-app`, then `make start-anchored-app` and `make trust-local-cert`. |
 