# Merge notes

This project combines the newer base project with the account-management additions from
`anchored-support-ai-platform-feature-jordi-user-and-therapist-access`.

## Merge decisions

- Kept the base project's newer therapist endpoints and therapist portal. They include the
  current alerts, review, and conversation workflows; the older therapist endpoint from the
  feature snapshot would have removed those capabilities.
- Kept the base project's existing `GET /api/admins/users` and
  `PUT /api/admins/patients/{patientId}/therapist` routes. The feature snapshot duplicated
  these routes in `AdminUserEndpoints`, which would cause route ambiguity.
- Added the feature's account creation and account profile update operations as
  `POST /api/admins/users` and `PUT /api/admins/users/{userId}` in
  `AdminAccountEndpoints.cs`, using the base project's existing DTOs and role model.
- Preserved the base project's newer knowledge-base, monitoring, alerts, and red-flag
  implementation rather than overwriting those files with older feature-branch versions.
- Excluded local IDE metadata, build outputs, dependencies, and `.env.development.local`
  from the merged archive.

## Verification limits

The frontend build could not be completed because dependency installation did not finish
within the available execution window; the partial install lacked `vite/client` and Node
type definitions. The .NET SDK is not installed in this environment, so the backend could
not be compiled here. Run the normal frontend and backend build commands locally before
merging into your Git branch.
