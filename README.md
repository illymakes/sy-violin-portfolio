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
