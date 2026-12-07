/**
 * This build is connected to the real backend. Mock API/auth/chat transports are
 * intentionally disabled so demo identities are authenticated and persisted by PostgreSQL.
 */
export const USE_MOCKS =
  import.meta.env.DEV && import.meta.env.VITE_MOCK_AUTH === "true";
