# Contributing to the SealForge website

The website uses plain HTML, CSS and small preference scripts. It has no build
step, backend, analytics or package dependency.

## Pages

English pages live at the root and have Turkish counterparts under `tr/`:

- `index.html` — product overview, benefits and signing workflow.
- `usage.html` — first use, administration, signing jobs and troubleshooting.
- `integrations.html` — CLI quick start, build tools, CI/CD and the signing API.
- `details.html` — architecture, security, API integration and deployment.
- `development.html` — source access, licensing, building and contribution.
- `brand.html` — approved identity and downloads.

The primary navigation has five destinations. The brand kit and GitHub
organisation are linked in the footer. Pages share local fonts, theme controls
and a responsive stylesheet. Content and navigation work without JavaScript.
With storage blocked, the theme control still works for the current page.

Keep the `/install` endpoint stable. The `install` wrapper selects the latest
stable release's bootstrap, which verifies the signed release manifest.

## Languages

The English/Türkçe links work without JavaScript. With JavaScript, an explicit
`?lang=en|tr` wins, followed by a saved choice. Otherwise, a direct Turkish URL
stays Turkish and English entry points negotiate the browser's language
(English fallback). Switching preserves the page and URL fragment. Links
carry the choice when storage is blocked.

To add a language, add a sibling folder, a translation catalog and an entry in
the supported-language list in `assets/js/language.js`. Update the canonical
and hreflang URLs and the language switch. English remains the default.

English HTML is the source for Turkish pages. Update the Turkish catalog under
`tools/branding/locales/tr/` in the separate brand tooling checkout. From that
checkout, generate the Turkish pages without rebuilding brand downloads:

```bash
python -c 'import sys; from pathlib import Path; sys.path.insert(0, "tools/branding"); import localize; localize.site(Path("/path/to/site"))'
```

Missing translations stop generation. Keep commands, API fields and
`{{tokens}}` unchanged. `tr/integrations.html` currently carries a direct Turkish
equivalent. Add the page and menu entries to the brand catalog before the next
full Turkish regeneration so generation does not overwrite it.

## Product copy and screenshots

Check current product source or documentation when changing descriptions of
behavior, supported formats, API fields or operating instructions. Link product
documentation to the [project repository](https://github.com/SealForgeProject/sealforge)
and CLI documentation to the
[CLI repository](https://github.com/SealForgeProject/cli).

Homepage screenshots use compiled Rev. 12 components with fictional data in
both themes. Each site language references the screenshot set for its
interface language: the default set lives in `assets/screenshots/`, localized
sets in `assets/screenshots/<lang>/`; inner-page hero illustrations are
language-neutral SVG artwork in `assets/img/hero/`. See
[screenshot sources](assets/screenshots/README.md). Website
browser checks do not start the application or use a database, worker or token.
The homepage quick start carries a shields.io Docker Hub badge for the
`sealforge/web` image; the integrations CLI section carries a NuGet badge for
the `sealforge` package. Both link to the corresponding GitHub releases.

## Identity assets

`assets/brand/` contains the approved Rev. 12 identity exports. Manrope 600
carries brand and display text, Inter carries body copy, and IBM Plex Mono
carries code, hashes and step numbers. All three include Turkish glyphs. Keep
the outlined lettering, asset manifests, font files and notices. Do not
independently redraw, recolor or regenerate the website copies.

`assets/downloads/sealforge-downloads.json` records sizes and SHA-256 values
for the approved downloads. ZIPs include the relevant English and Turkish
outputs. Keep the existing PDF links. Turkish pages use their localized PDFs,
social image and email signature; logos and icons are shared.

Keep the current icon and social aliases under `assets/img/` and preserve the
email signature preview URL. The retired Rev. 11 icon alias stays removed.

## Local checks

Use an existing installation of Playwright and Chromium for verification.
Keep those tools outside the published directory.

```bash
node --check assets/js/site.js
node --check assets/js/language.js
node --check tests/site.test.cjs
export NODE_PATH=/path/to/playwright/node_modules
export CHROMIUM_PATH=/path/to/chrome
for test in site language finalization copy-polish; do
  python3 tools/test-local.py --evidence "/path/to/evidence/$test" --test "tests/$test.test.cjs"
done
```

The helper serves the checkout on an available loopback port. The site matrix
checks six pages in two languages and themes across five viewport widths
(120 cases). It verifies layout, contrast, fonts, links, anchors, downloads,
language and theme behavior. It records JSON evidence.

For the public deployment, set `SITE_URL` to its HTTPS base URL:

```bash
SITE_URL=https://getsealforge.com/ \
SITE_EVIDENCE=/path/to/live-evidence \
node tests/site.test.cjs
```

## Publication

GitHub Pages deploys through GitHub Actions. The `CI` workflow runs browser
tests on pushes and pull requests. A `main` push deploys only after the
`site tests` job succeeds. Verify the pushed SHA, the Pages deployment for
that SHA, and the live files and browser behavior.

Keep canonical links, Open Graph metadata and the email-signature image URL
on `https://getsealforge.com/`. The root `CNAME` records the canonical domain.
For DNS updates, use the GitHub Pages apex addresses and point `www` at the
Pages host shown in the repository settings. Verify HTTPS on the custom domain.

Keep the footer links to the GitHub organisation, LinkedIn company page and
YouTube channel with `rel="me"`. LinkedIn's URL is case-sensitive.

## Commit messages and pull requests

Commit messages and pull request titles follow
[Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):

```text
type(scope): lowercase imperative summary
```

Use `feat`, `fix`, `docs`, `refactor`, `test`, `ci`, `build`, `chore`, `perf` or
`revert`. `scope` is optional and names the affected area, such as `web`, `tui`,
`cli`, `site`, `msbuild` or `deps`. Keep the summary in English, lowercase and
imperative, without a trailing period, and add a body when the change needs
context. Mark a breaking change with `!` after the type or scope, or with a
`BREAKING CHANGE:` footer. Release commits use `chore(release): <version>`.

Pull requests are squash-merged and the pull request title becomes the commit
subject, so the title follows the same format. Do not put tracking or work-item
numbers in commit messages or pull request titles.

## Contact

- General: `hello [at] getsealforge [dot] com`
- Security reports: `security [at] getsealforge [dot] com`

Report vulnerabilities privately. Keep PINs, private keys and production audit
data out of reports.
