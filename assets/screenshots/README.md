# Application screenshots

The screenshots show the current SealForge Rev. 12 application components from
SealForge 1.1.2 (`main` commit `0be3a333`, 30 December 2026), in dark and light
themes:

- `dashboard-dark.webp`, `dashboard-light.webp`
- `jobs-dark.webp`, `jobs-light.webp`
- `tokens-dark.webp`, `tokens-light.webp`
- `tokens-add-dark.webp`, `tokens-add-light.webp`
- `realms-dark.webp`, `realms-light.webp`
- `permissions-dark.webp`, `permissions-light.webp`

Each site language uses the set for its interface language: the default
English set lives in this directory, and localized sets live in language
subdirectories (`<lang>/…`, for example `tr/`). Localized sets are rendered
from the matching application UI resources in both themes.

They were rendered with bUnit from the compiled application components and
static fixture data, using the application's own layout, styles and fonts.

The account, jobs, token, certificate, realm, permission and health information
are fictional in-memory fixture data. No application database, authenticated
session, signing worker, token, private key or actual signing was used. The
screenshots are examples of the interface, not evidence of signing, verification
or hardware compatibility. The test-runner version footer is hidden.
