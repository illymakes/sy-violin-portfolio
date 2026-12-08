# Plain HTML correction — validation

Prepared December 7, 2026.

## Basis and scope

The first foundation patch had already been applied by the owner. This correction is incremental against that delivered version: it removes the Node/Eleventy source and restores normal root HTML files, JSON content, browser CMS hydration, and a small Hostinger PHP metadata wrapper. It follows the HTML + JSON + PHP-head approach inspected in the other portfolio, `illymakes/sy-pr-porfolio`, at commit `853f7d4e8454a0ce255a89e85e8f73fe90f89923`.

The original violin site was compared with the uploaded HTML archive and repository commit `c1d5190eaf22e231756c9d8dd9c9159a02189710`. The five HTML pages, CSS and JavaScript matched. Public page paths, existing design/copy, contact integrations and verification file are retained.

No live site, remote branch, account setting, DNS record or real inquiry was changed during preparation.

## Checks completed

| Area | Result |
| --- | --- |
| Seven JSON content files, referenced images and safe links | Passed |
| Five HTML pages, titles/headings/alt text, script order and local resources | Passed |
| Pages CMS and GitHub Actions YAML | Parsed successfully |
| Node/Eleventy source files and npm workflow steps removed | Confirmed |
| Production file packaging and packaged-site validation | Passed; only the public allowlist included |
| Preview packaging with a temporary test token | Passed; secret only in the generated server gate |
| Production server `.htaccess` preservation | No replacement included in production output |
| PHP syntax | Passed on PHP 8.4.28 |
| PHP HTTP/metadata behavior | 84 checks passed |
| Browser pages at desktop and mobile widths | All five pages passed at both sizes |
| Focused browser behavior checks | 26 checks passed |

The workflow uses GitHub's Ubuntu 24.04 runner, with its existing Python and PHP runtimes; it does not install project packages. See the [official runner software inventory](https://github.com/actions/runner-images/blob/main/images/ubuntu/Ubuntu2404-Readme.md). The tools under `tools/` are intended for that runner; the owner does not need to run them locally.

## Browser behavior verified

Chromium 158 checked all five pages at 1440 × 1000 and 390 × 844. There were no JavaScript page errors, horizontal overflows or missing local images. Bootstrap Icons loaded from the included local font files, including when HTML was opened from disk.

Checks covered CMS text, image and list updates; media empty/populated states; SVG logo display; optional fields cleared by CMS; menu behavior; preserving typed form values and an open menu during delayed content loading; and falling back to saved HTML when JSON cannot load. Rich text rejected scripts, event handlers and embedded external resources.

Direct `file://` opening was verified without JSON fetching. The saved HTML remained usable with JavaScript disabled. Local and unknown hosts could not send forms, even if an HTML environment attribute was changed. Production-only analytics and production/preview-only Turnstile initialization were checked through intercepted requests.

Form checks covered native validation, the missing-security-token response, mocked success/error responses, feedback text, form reset and a fresh Turnstile reset. Two form requests were intercepted locally; **zero real messages or other external requests were sent**. Google Fonts were blocked during QA, so screenshots used fallback fonts. The existing font configuration remains unchanged.

## PHP behavior verified

An isolated PHP fixture outside the project tested the five pages and home alias, current CMS metadata and JSON-LD, unchanged HTML bodies, CSS/JS cache versions, escaped hostile metadata, missing/broken JSON fallback, and valid/invalid hostnames. Invalid routes, arbitrary page paths and unsupported HTTP methods were rejected. Preview responses contained noindex and private-cache headers. Existing address-country schema information was preserved.

The PHP wrapper updates the document head; it does not render new CMS body copy. Browser JavaScript applies body changes, as on the other portfolio. Without JavaScript, visitors see the saved HTML fallback. Directly opened local files show that same fallback and do not run PHP.

## Patch compatibility

The correction is checked against a working tree containing the first foundation patch, including its added files still uncommitted. It restores root HTML, moves content into `content/`, deletes the superseded package/template files, and includes the binary icon fonts. No reset, dependency installation, or reapplication of the first patch is needed.

## Account-side verification still required

The following depend on the owner's actual services and were not performed here:

- Pages CMS login, collaborator access and a save/deploy round trip.
- GitHub branch protection and the actual hosted Actions execution.
- FTPS destination paths, account scope and certificate validation.
- Production `.htaccess` routing through the PHP wrapper.
- Hostinger enforcement of the preview gate, approved/unapproved Cloudflare Access login, and direct-origin 403 tests.
- DNS/email continuity and HTTPS certificate issuance or renewal.
- Real Formspree/Turnstile delivery and production analytics.

The setup guides include these steps. A Cloudflare login screen alone does not verify origin protection. The local PHP tests do not execute Apache/LiteSpeed `.htaccess` rules; those must be checked on the configured hosting account.
