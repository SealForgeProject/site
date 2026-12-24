# SealForge website

[![CI](https://github.com/SealForgeProject/site/actions/workflows/ci.yml/badge.svg)](https://github.com/SealForgeProject/site/actions/workflows/ci.yml)
[![Website](https://img.shields.io/badge/website-getsealforge.com-2f6f4f)](https://getsealforge.com)
[![License](https://img.shields.io/badge/license-Apache%202.0-2f6f4f)](LICENSE)

The product website is plain HTML, CSS and small preference scripts. There is no
framework, build step, backend, analytics or package dependency in the published
site. All six pages have complete English and Turkish copies.

## Pages

English is the default and stays at the root; other languages live in their
own folders. Turkish is under `tr/`.

- `index.html` — the product overview, quick start, benefits and signing workflow.
- `details.html` — architecture, security boundaries, API integration and deployment.
- `development.html` — source access, licensing, building and contribution.
- `usage.html` — first use, administration, signing jobs and troubleshooting.
- `integrations.html` — CLI quick start, MSBuild, CI/CD, the signing API and prospective platform plugins.
- `brand.html` — the approved identity and its current downloads.
- `tr/` — the Turkish copies of all six pages.

`install` is the stable installer entry point. It is a plain shell wrapper, not
an HTML page: it downloads the latest stable release's `bootstrap.sh` from
GitHub and runs it with the caller's arguments. The wrapper never selects a
prerelease and never executes the moving `main` branch. The bootstrap still
verifies the signed release manifest before opening the TUI. Keep the command
short and stable:

```bash
sudo bash -c "$(curl -fsSL https://getsealforge.com/install)"
```

The primary navigation has five destinations, ordered for normal users first.
The brand kit and the GitHub organisation remain in the footer. Every page
shares the same local fonts, theme control and responsive stylesheet. Content
and navigation work without JavaScript. With storage blocked, the theme control
still works for the current page.

## Languages

English is the default at the root; Turkish is under `tr/`. The top
English/Türkçe links work without JavaScript. With JavaScript, an explicit
`?lang=en|tr` wins, followed by a saved choice; otherwise a direct Turkish URL
stays Turkish, and English entry points negotiate the browser's supported
language (English fallback). Switching preserves the page and URL fragment.
Manual preference is carried through links when storage is blocked.

Adding another language means adding a sibling folder, a catalog and its entry
in the supported-language list in `assets/js/language.js`, plus hreflang and
canonical URLs and the top switch. English remains the default at the root; no
page content is replaced at runtime.

English HTML is the source. Turkish pages are generated, not runtime-replaced
strings. The brand catalogs under `tools/branding/locales/tr/`, the shared
language script and generation tools are maintained separately.
After editing English content at the root, update the Turkish catalog and
regenerate the Turkish pages without rebuilding brand downloads:

```bash
python -c 'import sys; from pathlib import Path; sys.path.insert(0, "tools/branding"); import localize; localize.site(Path("/path/to/site"))'
```

Run this from the brand tooling checkout. Missing translations stop generation.
Keep commands, API fields and `{{tokens}}` unchanged. All three supplied font
families contain Turkish glyphs. `tr/integrations.html` currently carries a
direct Turkish equivalent; add the integrations page and menu entries to the
brand catalog before the next full Turkish regeneration so generation does not
overwrite it.

## Source accuracy and access

The product copy is checked against the source at
`3b3d4139c60583293b69f0391ebf40dbd6bf47a6` on the SealForge feature branch,
including its architecture, API, development and operations documentation and
the corresponding implementation. A current source check is required when
changing a behavior, supported format, API field or operating instruction.

The product source carries Apache-2.0. Source links are published on the
development page when they are available; the website and its issue tracker are
separate from source access.

The homepage screenshots use compiled components from the current Rev. 12
application with fictional in-memory data in light and dark themes; see
`assets/screenshots/README.md`. They do not demonstrate real signing or
hardware. Website browser checks do not start the application or access a
database, signing token or worker.

## CLI integration guide

These examples use SealForge CLI 1.1.0. You need a compatible SealForge server
that reports `outputSha256` when a job is `ReadyForDownload`. In **Administration
→ Clients**, create a dedicated API client with `submit`, `status` and `download`
scopes and grant it a Signing Permission. Keep the returned permission UUID as
`assignmentId` and store the API key securely.

### Install and configure

For the NuGet.org release, use the .NET 10 SDK and configure NuGet.org as the
trusted source for `SealForge.Cli`. Install the tool for your user account:

```powershell
dotnet tool install --global SealForge.Cli --version 1.1.0
```

The global tool command is `sealforge`. Make sure your .NET tools directory is on
`PATH`. For a standalone installation, use `sealforge.exe` (Windows x64) from an
approved source. It does not require .NET.

For a repository-local tool, define `$NuGetConfig` before running the example.
Set it to the path to your approved NuGet configuration, for example
`$NuGetConfig = "C:\path\to\approved-NuGet.config"`. Run from the repository root.
The example creates a manifest only if none exists. It keeps any existing tools
and restores the pinned version if `SealForge.Cli` is already registered.

```powershell
if (-not (Test-Path '.config/dotnet-tools.json') -and -not (Test-Path 'dotnet-tools.json')) {
  dotnet new tool-manifest --output .config
  if ($LASTEXITCODE -ne 0) { throw 'Could not create the .NET tool manifest.' }
}
$tools = dotnet tool list --local
if ($LASTEXITCODE -ne 0) { throw 'Could not list local .NET tools.' }
if ($tools | Select-String -Quiet '^\s*sealforge\.cli\s+') {
  dotnet tool restore --configfile "$NuGetConfig"
  if ($LASTEXITCODE -ne 0) { throw 'Could not restore local .NET tools.' }
} else {
  dotnet tool install SealForge.Cli --local --version 1.1.0 --configfile "$NuGetConfig"
  if ($LASTEXITCODE -ne 0) { throw 'Could not install SealForge CLI.' }
}
```

On Windows, run `sealforge configure` once, or use `.\sealforge.exe configure`
or `dotnet tool run sealforge configure` for the other distributions. Enter the
HTTPS server root without `/api/v1`, enter the API key at the hidden prompt and
select one Signing Permission. The CLI keeps the URL and permission in
`%LOCALAPPDATA%\SealForge\config.json` and the API key in Windows Credential
Manager. Run `configure` again if the server or permission changes. If
configuration or permission selection fails, stop before signing.
If rollback also fails, verify the stored profile before retrying.

Use the environment variables under [CI and Jenkins](#ci-and-jenkins) for
non-Windows or headless builds.

### Sign a file

Run one command per file, after the build and before packaging. Start with a copy
of your artifact. For the global tool:

```powershell
sealforge sign "MyApp.exe" --in-place
```

For the standalone executable:

```powershell
.\sealforge.exe sign "MyApp.exe" --in-place
```

For the local tool, run from the repository root or a directory where the .NET
SDK can find the manifest:

```powershell
dotnet tool run sealforge sign "MyApp.exe" --in-place
```

The CLI waits for the job, verifies the downloaded file against the server's
`outputSha256` and then replaces the input at the same path. This checks the
output's integrity; it does not perform a separate local certificate-chain
validation. The default timeout is 15 minutes. Use `--timeout` to change it or
`--correlation-id` to label a submission.

For `.nupkg` files, choose one of these commands. The default signs only the
package. The other two also sign selected inner files.

```powershell
.\sealforge.exe sign "Package.nupkg" --in-place
```

```powershell
.\sealforge.exe sign "Package.nupkg" --in-place --inner-extensions .dll,.exe
```

```powershell
.\sealforge.exe sign "Package.nupkg" --in-place --inner-entry "lib/net10.0/A.dll" --inner-entry "tools/B.exe"
```

Use either extension or exact-entry selection. Entry paths are case-sensitive
and use forward slashes. Server policy controls entry limits and approvals.

### MSBuild

Keep your existing signing target's name, order, conditions, file selection
and packaging dependencies. Replace its signing command. In
`Directory.Build.targets` or the project file, select the local tool or set
`SealForgeExe` to the trusted full path of the standalone executable:

```xml
<PropertyGroup>
  <SealForgeCommand Condition="'$(SealForgeExe)' == ''">dotnet tool run sealforge</SealForgeCommand>
  <SealForgeCommand Condition="'$(SealForgeExe)' != ''">"$(SealForgeExe)"</SealForgeCommand>
</PropertyGroup>
```

In the existing target:

```xml
<Exec Command='$(SealForgeCommand) sign "$(TargetPath)" --in-place'
      WorkingDirectory="$(MSBuildProjectDirectory)" />
```

Sign each output in only one phase. Let failures stop the build before
packaging: leave `IgnoreExitCode` and `ContinueOnError` disabled. Keep credentials
and the credential file path out of project files and MSBuild properties.

### CI and Jenkins

Use a dedicated client on a trusted release agent. Set all three variables:

| Variable | Value |
|---|---|
| `SEALFORGE_URL` | HTTPS server root without `/api/v1`, a query or a fragment |
| `SEALFORGE_ASSIGNMENT_ID` | Non-zero signing permission UUID, not a certificate thumbprint |
| `SEALFORGE_API_KEY_FILE` | Path to a readable, protected file containing only the single-line API key |

If any variable is set, all three must be valid. The Windows profile is not
used in that case. Keep production credentials out of pull-request builds,
arguments, project files, manifests, logs and archives.

In Jenkins, use a normal pipeline stage with a **Secret file** credential. On a
Windows agent, install or restore the local tool with the approved NuGet
configuration first, and place this stage after building `MyApp.exe`:

```groovy
stage('Sign release') {
  steps {
    withEnv([
      'SEALFORGE_URL=https://sealforge.example.com',
      'SEALFORGE_ASSIGNMENT_ID=00000000-0000-0000-0000-000000000001'
    ]) {
      withCredentials([file(credentialsId: 'sealforge-release-key',
                            variable: 'SEALFORGE_API_KEY_FILE')]) {
        bat 'dotnet tool run sealforge sign "MyApp.exe" --in-place'
      }
    }
  }
}
```

Replace the sample server, permission ID and credential ID with your own. If
you use the standalone executable, call it by its trusted full path and skip
tool restore. Package only after the signing stage succeeds.

### Troubleshooting

| Exit code | Meaning |
|---|---|
| `0` | The verified output replaced the input |
| `2` | Usage or configuration error |
| `3` | Authentication or signing permission error |
| `4` | API, transport, response or ambiguous submission error |
| `5` | The job failed, was rejected, was cancelled or expired |
| `6` | Local file or output integrity error; see below |
| `7` | Timeout |
| `130` | User cancellation |

If `outputSha256` is missing, the file stays unchanged. If the CLI fails to
write the success message after replacement, it can return `6` even though the
file has already changed. Before retrying, check the file and the printed
`jobId`, if available. Timeout or cancellation may leave a server job running.
Do not automatically resubmit or retry the entire signing stage.

## Identity assets

`assets/brand/` contains the approved SealForge Rev. 12 identity exports.
Seal + Forge explains the name. Manrope 600 carries brand/display text, Inter
carries body copy, and IBM Plex Mono carries code, hashes and step numbers.
Logo lettering is outlined. Do not independently redraw, recolor or regenerate
the website copies. The retired Rev. 11 icon alias is not part of the current
set; the signature preview keeps its URL and uses the Rev. 12 logo and style.

`assets/downloads/sealforge-downloads.json` is the current download catalogue.
The artwork, complete corporate set, stationery and digital ZIPs, brand-guide PDF
and letterhead PDF contain approved identity materials, not production sources.
Every ZIP includes the relevant English and Turkish outputs. Existing English
PDF links stay valid; Turkish adds `sealforge-brand-guidelines-tr.pdf` and
`sealforge-letterhead-tr.pdf`. Turkish pages link to their localized PDFs,
social image and email signature. Logos/icons are shared across languages.

Keep their manifests, font notices and required font files. Current icon/social
aliases under `assets/img/` are also retained. Website cleanup does not authorize
editing the product repository or regenerating its corporate documents.

Download archives and PDFs in `assets/downloads/` are built from the approved
Rev. 12 package. `sealforge-downloads.json` records their current sizes and
SHA-256 values; the retired Rev. 11 `icon-16.svg` alias is removed.

## Local checks

Playwright and Chromium are verification tools only. Use an existing installation
and set their paths; do not install them into the published directory.

```bash
node --check assets/js/site.js
node --check assets/js/language.js
node --check tests/site.test.cjs
NODE_PATH=/path/to/playwright/node_modules \
CHROMIUM_PATH=/path/to/chrome \
python tools/test-local.py --evidence /path/to/evidence
# Same environment, focused negotiation/switching check:
python tools/test-local.py --evidence /path/to/language-evidence --test tests/language.test.cjs
# Lightbox, theme and accessibility interaction checks:
python tools/test-local.py --evidence /path/to/finalization-evidence --test tests/finalization.test.cjs
# Copy-control and clipboard checks:
python tools/test-local.py --evidence /path/to/copy-evidence --test tests/copy-polish.test.cjs
```

The helper chooses an available loopback port, serves this repository, runs the
real browser matrix and closes its own server in `finally`. The matrix exercises
all maintained pages at 320, 390, 768, 1440 and 1920 pixels in both themes and
both languages (120 cases). It
checks navigation, required content sections, visible artwork, real loaded
fonts, document/header overflow, text contrast, links and anchors, download
bytes/checksums, no-JavaScript content and blocked-storage behavior. It records
JSON evidence, not screenshots.

To verify the real public deployment without local asset interception:

```bash
SITE_URL=https://getsealforge.com/ \
SITE_EVIDENCE=/path/to/live-evidence \
NODE_PATH=/path/to/playwright/node_modules \
CHROMIUM_PATH=/path/to/chrome \
node tests/site.test.cjs
```

## Contact

- General: `hello [at] getsealforge [dot] com`
- Security reports: `security [at] getsealforge [dot] com`

Report a vulnerability privately; never include PINs, private keys or production
audit data.

## Repositories

- Website: <https://github.com/SealForgeProject/site>
- Application: <https://github.com/SealForgeProject/sealforge>

## Profiles

- GitHub: <https://github.com/SealForgeProject>
- LinkedIn: <https://www.linkedin.com/company/SealForgeProject>
- YouTube: <https://www.youtube.com/@SealForgeProject>

The footer links to all three with `rel="me"`. LinkedIn is case-sensitive and
belongs on the company page, not a personal profile.

## Custom domain

The site is published at `https://getsealforge.com/`; the root `CNAME` file
sets the custom domain. DNS points the apex at GitHub Pages:

- Apex `getsealforge.com`: A records `185.199.108.153`, `185.199.109.153`,
  `185.199.110.153`, `185.199.111.153` (and the matching AAAA records if you
  use IPv6).
- `www`: CNAME to the Pages host shown in the GitHub repository settings.

After DNS changes, keep **Enforce HTTPS** enabled and verify the custom domain
serves the site.

## Publication

GitHub Pages deploys through GitHub Actions. The `CI` workflow runs the browser
tests on every push and pull request. Pushes to `main` upload the repository
root as the Pages artifact and deploy only after the `site tests` job succeeds.
GitHub Pages serves the uploaded artifact directly without processing the HTML.
Push only the intended website changes, verify the
remote commit, require a successful Pages deployment for that exact SHA, then
compare public HTML/assets/downloads with committed bytes and run the HTTPS
browser matrix. An older successful deployment does not verify a new push.

The canonical origin is `https://getsealforge.com/`. Keep page canonical/OG
URLs, social metadata and the email-signature image URL on that domain.
