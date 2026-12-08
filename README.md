# Shannon Yardley — Violin Portfolio

The portfolio and booking website for Shannon Yardley, a violinist and session musician based in Buffalo, New York.

**Public website:** [shannonstrings.com](https://shannonstrings.com)

**Repository:** [illymakes/sy-violin-portfolio](https://github.com/illymakes/sy-violin-portfolio)

This is a regular HTML, CSS and JavaScript website. **No Node.js, npm, package manager or local build is required.** Pages CMS edits JSON content in GitHub, and GitHub Actions copies the website files to the appropriate Hostinger destination. It follows the same HTML + JSON approach as the other Shannon portfolio.

## Branches and publishing

| Branch | Purpose | Destination |
| --- | --- | --- |
| `dev` | Code changes in VS Code | Local review and automated checks |
| `preview` | Client content edits and review | `https://preview.shannonstrings.com` |
| `main` | Approved public content | `https://shannonstrings.com` |

Select **preview** in Pages CMS. Saving commits the content to that branch and triggers its deployment once configured. Review the private preview, then merge a pull request from `preview` into `main` to publish. Sync `preview` into `dev` before further code work so client edits are preserved.

The remote branches, CMS connection, Hostinger destination and account settings still need the owner's configuration. Follow [SETUP.md](docs/SETUP.md) and [CLOUDFLARE_SETUP.md](docs/CLOUDFLARE_SETUP.md). The repository is public; preview website authentication does not hide source or content committed to GitHub.

## Local editing

Edit the five root HTML files, `css/styles.css`, `js/`, or `content/*.json` in VS Code.

- Double-click `index.html` to check the saved HTML layout, images and Bootstrap Icons. This works without installing anything.
- If you already use VS Code Live Server, use it as usual to see the JSON content load too.
- The hosted preview is the complete CMS review environment, including the server-rendered SEO metadata and protected login.

Browsers restrict JSON loading from `file://`, so opening an HTML file directly displays the copy saved in that HTML file. It does not show later CMS edits from the JSON files. Local forms never send messages; deployed preview forms are live and labeled accordingly.

## How content is served

Each HTML page includes a complete fallback layout and the original copy. On a web server, `js/site-cms.js` reads the matching JSON files and updates the visible content. Rich text is reconstructed with an allowlist of ordinary formatting tags and safe links; arbitrary embeds and scripts are not accepted.

On Hostinger, a small `render-page.php` wrapper reads the current JSON and updates the page title, description, canonical link, social tags and structured data before serving the page. It also versions CSS and JavaScript URLs. **The wrapper updates the head; CMS body changes load in the browser.** With JavaScript disabled or unavailable, visitors see the saved HTML fallback. If that fallback must change too, edit the corresponding HTML alongside the JSON.

The wrapper uses PHP already provided by the hosting account. It needs no Composer packages and no PHP installation on your computer. The one-time production routing snippet is explained in the setup guide; preview routing is included automatically in its protected configuration.

| Page | Content file | Editable content |
| --- | --- | --- |
| Home | `content/home.json` | Hero image/crop, introduction, headings, SEO |
| About | `content/about.json` | Portrait, biography, button, SEO |
| Services | `content/services.json` | Ordered services, images, descriptions, availability, SEO |
| Media | `content/media.json` | Coming-soon copy or watch/listen cards, SEO |
| Contact | `content/contact.json` | Headings, form labels, success message, SEO |
| Shared layout | `content/site.json` | Logos, contact details, social links, footer |

The services feed the home cards, services page, inquiry choices and structured data. Media entries use ordinary links with optional thumbnails. The Coming Soon screen stays until entries are added. Existing public integration IDs live in `content/integrations.json`; private credentials never belong there or in Pages CMS.

## Design and assets

- Existing layout, public page addresses, copy and imagery preserved.
- Bootstrap Icons 1.13.2 stored in `vendor/bootstrap-icons/`, including its font files and license. The Bootstrap framework is not loaded.
- Original Cormorant Garamond and Montserrat fonts through Google Fonts.
- Formspree inquiries with Cloudflare Turnstile; confirm the account-side settings before publishing.
- Analytics initialize only on the production hostname.

## Deployment

`.github/workflows/site.yml` checks changes on `dev`, `preview`, and `main`, and pull requests into `preview`/`main`. Only pushes to `preview` or `main` can deploy. Each uses its own GitHub environment and FTP credentials, and requires that environment's `DEPLOY_ENABLED` variable to be `true`.

The small scripts under `tools/` run **on GitHub's runner** using its existing Python standard library. They validate content and copy an explicit list of public files into `deploy/`; they do not compile the site or install dependencies. You do not need to run them locally or install Python. PHP syntax is checked on the runner too.

Only `deploy/` is sent over FTPS. Source documentation, workflows, CMS configuration and internal scripts are excluded. Production preserves the hosting-managed `.htaccess`. Preview creates its own protected `.htaccess` with the secret supplied by GitHub; this generated file must not be committed or shared as an artifact. Do not use a second Hostinger Git deployment against the same folders.

## Preview login and caching

Keep Porkbun as the registrar and Hostinger as the web host. Cloudflare supplies DNS/proxying and the approved-email login for `preview.shannonstrings.com`. Pages CMS keeps its own separate editing login.

Preview access uses Cloudflare Access plus an origin-header gate, a separate document root, noindex headers, and cache bypass. Production keeps its public canonical URLs, robots file, sitemap and Google verification file. The wrapper versions CSS/JS. Use a new image filename when replacing production imagery, or purge the image cache. Purge existing HTML caches when switching the deployment system and disable Hostinger's automatic cache for preview.

## Important files

| Path | Purpose |
| --- | --- |
| Root `*.html` files | Normal editable pages and fallback copy |
| `content/*.json` | CMS content and public integration identifiers |
| `.pages.yml` | Pages CMS fields and image library |
| `js/site-cms.js` | Browser content updates and rich-text sanitizing |
| `js/main.js` | Menu, forms and environment-aware integrations |
| `render-page.php` | Current SEO metadata on Hostinger |
| `ops/cms-routing.htaccess` | One-time production routing snippet |
| `ops/preview-access/` | Initial gate and protected preview routing template |
| `tools/` | GitHub Actions validation and file packaging |
| `docs/` | Owner setup, Cloudflare configuration and verification notes |

Built by [Illymakes](https://github.com/illymakes).
