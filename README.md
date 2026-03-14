# Shannon Yardley — Violin Portfolio

A clean, responsive portfolio website for Shannon Yardley, a professional violinist and session musician based in Buffalo, NY. Built as a freelance project.

**Live site:** [shannonstrings.com](https://shannonstrings.com)

---

## Overview

Static HTML/CSS/JS site with no build tools or frameworks — just handcrafted code. Designed to feel refined and minimal, letting Shannon's work speak for itself.

### Pages

| Page | Description |
|------|-------------|
| `index.html` | Landing page with hero image, short bio, services overview, and contact form |
| `about.html` | Extended biography and professional background |
| `services.html` | Breakdown of offerings: live events and session recording |
| `media.html` | Media gallery (coming soon) |
| `contact.html` | Full contact form with service inquiry fields |

---

## Tech Stack

- **HTML5 / CSS3 / Vanilla JS** — no frameworks
- **[Formspree](https://formspree.io)** — contact form handling
- **[Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/)** — CAPTCHA / spam protection
- **[Google Fonts](https://fonts.google.com)** — typography (Playfair Display + Inter)
- **GitHub Actions** — CI/CD pipeline
- **Hostinger** — hosting via FTP deploy

---

## SEO

The site is optimized for local search (targeting queries like "wedding violinist Buffalo NY", "violin session recording Western New York", etc.).

### On-page
- Keyword-rich `<title>` and `<meta name="description">` on every page
- `<link rel="canonical">` on every page to prevent duplicate content penalties
- Open Graph and Twitter Card tags for rich social sharing previews
- `robots.txt` allowing all crawlers, pointing to the sitemap
- `sitemap.xml` listing all pages with priorities and change frequencies

### Structured data (JSON-LD)
`index.html` includes full Schema.org structured data:
- **`Person`** — name, job title, address (Buffalo, NY), area served, email, social profiles, and a full `hasOfferCatalog` listing each service
- **`LocalBusiness`** — geo coordinates, price range, area served

`services.html` includes `ItemList` + `Service` schema for each individual offering.

These feed directly into Google's Knowledge Panel and local search rankings.

### External tools (not in this repo)
- **[Google Business Profile](https://business.google.com)** — registers the business in Google Maps and the local "map pack"
- **[Google Search Console](https://search.google.com/search-console)** — sitemap submitted for active indexing and performance monitoring
- **[Bing Webmaster Tools](https://www.bing.com/webmasters)** — same sitemap submitted for Bing/DuckDuckGo coverage

---

## Deployment

Pushes to `main` automatically deploy to Hostinger via the [FTP Deploy Action](https://github.com/SamKirkland/FTP-Deploy-Action).

```yaml
# .github/workflows/deploy.yaml
on:
  push:
    branches: [main]
```

FTP credentials are stored as GitHub encrypted repository secrets (`FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD`) and never appear in code.

---

## Project Structure

```
sy-violin-portfolio/
├── index.html
├── about.html
├── services.html
├── media.html
├── contact.html
├── robots.txt
├── sitemap.xml
├── css/
│   └── styles.css
├── js/
│   └── main.js
├── images/
│   └── ...
└── .github/
    └── workflows/
        └── deploy.yaml
```

---

## Local Development

No build step needed — open any `.html` file directly in a browser, or serve locally with any static file server:

```bash
# Python
python -m http.server 8080

# Node (npx)
npx serve .
```

---

*Built by [illymakes](https://github.com/illymakes)*
