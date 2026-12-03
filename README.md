# anchored-support-ai-platform
Clinician-connected AI conversation platform proof of concept for Anchored Support Services.
## Local demo setup (real API + fictional demo accounts)

The patient, therapist, and administrator are fictional seeded accounts. Authentication, chat messages, red-flag analysis, alerts, and database persistence run through the real backend; frontend mock mode is disabled.

1. Copy `.env.example` to `.env` in the repository root.
2. Set `OPENAI_API_KEY` to your OpenAI API key. Keep the key in `.env`; do not put it in frontend variables or commit it.
3. Keep `OPENAI_MODEL=gpt-6-luna` unless you intentionally want to select another model available to your API project. `gpt-6-luna` is a valid model identifier.
4. Start the application from the repository root with `docker compose up --build`.
5. Open `http://localhost` and sign in with one of the demo accounts listed in `.env`.

The backend reads `OPENAI_API_KEY` and `OPENAI_MODEL` from Docker Compose environment variables. The browser never receives the API key. If the provider call fails, the chat reports an error instead of saving a fabricated AI response. If LLM red-flag analysis fails, the backend logs the failure and does not claim that an AI detection occurred. Phrase rules remain independently evaluated by their configured phrase matcher.

For a clean local database reset, stop the stack and remove the `pgdata` volume only if you are comfortable losing all local test data: `docker compose down -v`. Then rebuild with `docker compose up --build`.
