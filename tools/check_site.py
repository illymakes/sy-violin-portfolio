#!/usr/bin/env python3
"""Check the plain HTML website and CMS data using Python's standard library.

GitHub Actions runs this check. Authors do not need Python or a local build step.
Use --directory to check a prepared deployment folder instead of the source root.
The HTML contains usable fallback copy, so content text is not compared with JSON.
"""

from __future__ import annotations

import argparse
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys
from urllib.parse import unquote, urlsplit


PAGES = {
    "index.html": "home",
    "about.html": "about",
    "services.html": "services",
    "media.html": "media",
    "contact.html": "contact",
}
SOCIAL_PLATFORMS = {"instagram", "youtube", "tiktok"}
MEDIA_PLATFORMS = SOCIAL_PLATFORMS | {"audio", "video", "link"}
HERO_POSITIONS = {
    "center 40%", "center center", "center top", "center bottom",
    "left center", "right center",
}
LEGACY_PATHS = (
    "package.json", "package-lock.json", ".nvmrc", "eleventy.config.js", "src",
    "scripts/build.mjs", "scripts/check.mjs",
    "scripts/check-deploy.mjs", "scripts/validate-content.mjs",
    "scripts/render-utils.mjs", "tests/content-safety.test.mjs",
)


class SourceHTML(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.title_count = 0
        self.title_text: list[str] = []
        self.in_title = False
        self.main_count = 0
        self.h1_count = 0
        self.h1_text: list[str] = []
        self.in_h1 = False
        self.body: dict[str, str | None] = {}
        self.images: list[dict[str, str | None]] = []
        self.scripts: list[dict[str, str | None]] = []
        self.resources: list[tuple[str, str]] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attributes = dict(attrs)
        if tag == "title":
            self.title_count += 1
            self.in_title = True
        elif tag == "main":
            self.main_count += 1
        elif tag == "h1":
            self.h1_count += 1
            self.in_h1 = True
        elif tag == "body":
            self.body = attributes
        elif tag == "img":
            self.images.append(attributes)
        elif tag == "script":
            self.scripts.append(attributes)
        attribute = {"a": "href", "link": "href", "script": "src", "img": "src"}.get(tag)
        if attribute and attributes.get(attribute):
            self.resources.append((tag, str(attributes[attribute])))

    def handle_endtag(self, tag: str) -> None:
        if tag == "title":
            self.in_title = False
        elif tag == "h1":
            self.in_h1 = False

    def handle_data(self, data: str) -> None:
        if self.in_title:
            self.title_text.append(data)
        if self.in_h1:
            self.h1_text.append(data)


class SiteCheck:
    def __init__(self, root: Path) -> None:
        self.root = root.resolve()
        self.errors: list[str] = []
        self.css_checked: set[Path] = set()

    def error(self, where: str, message: str) -> None:
        self.errors.append(f"{where}: {message}")

    def load_json(self, name: str) -> dict:
        relative = f"content/{name}.json"
        try:
            value = json.loads((self.root / relative).read_text(encoding="utf-8"))
        except (OSError, ValueError) as exc:
            self.error(relative, f"cannot read valid JSON ({type(exc).__name__})")
            return {}
        if not isinstance(value, dict):
            self.error(relative, "must contain a JSON object")
            return {}
        return value

    def strings(self, value: dict, where: str, required: str = "", optional: str = "") -> None:
        for key in required.split():
            if not isinstance(value.get(key), str) or not value[key].strip():
                self.error(f"{where}.{key}", "must contain nonempty text")
        for key in optional.split():
            if value.get(key) is not None and not isinstance(value[key], str):
                self.error(f"{where}.{key}", "must contain text when present")

    def object(self, parent: dict, key: str, where: str) -> dict:
        value = parent.get(key)
        if not isinstance(value, dict):
            self.error(f"{where}.{key}", "must contain an object")
            return {}
        return value

    def objects(self, parent: dict, key: str, where: str) -> list[dict]:
        value = parent.get(key)
        if value is None:
            return []
        if not isinstance(value, list):
            self.error(f"{where}.{key}", "must contain a list")
            return []
        valid = []
        for index, entry in enumerate(value):
            if isinstance(entry, dict):
                valid.append(entry)
            else:
                self.error(f"{where}.{key}[{index}]", "must contain an object")
        return valid

    def choice(self, value: object, choices: set[str], where: str) -> None:
        if value not in (None, "") and (not isinstance(value, str) or value not in choices):
            self.error(where, "is not a supported choice")

    def local_file(self, value: str, source: Path, where: str) -> Path | None:
        """Resolve a web path against its source file without leaving the site root."""
        try:
            path = unquote(urlsplit(value).path, errors="strict")
            if "\\" in path or any(ord(char) < 32 for char in path):
                raise ValueError("invalid path")
            if path.startswith("/"):
                target = self.root / path.lstrip("/")
            else:
                target = source.parent / path
            target = target.resolve()
            target.relative_to(self.root)
            if target.is_dir():
                target = target / "index.html"
            if not target.is_file():
                self.error(where, "references a missing local file")
                return None
            return target
        except (ValueError, OSError):
            self.error(where, "contains an invalid or out-of-site path")
            return None

    def image(self, value: object, where: str) -> None:
        if value in (None, ""):
            return
        if not isinstance(value, str):
            self.error(where, "must contain an image path")
            return
        try:
            parsed = urlsplit(value)
            decoded = unquote(parsed.path, errors="strict")
            if (parsed.scheme or parsed.netloc or parsed.query or parsed.fragment
                    or not decoded.lstrip("/").startswith("images/")
                    or ".." in decoded.split("/") or "\\" in decoded):
                raise ValueError("invalid image path")
        except ValueError:
            self.error(where, "must reference a file within /images")
            return
        target = self.local_file(value, self.root / "index.html", where)
        if target:
            try:
                target.relative_to(self.root / "images")
            except ValueError:
                self.error(where, "must resolve to a file within /images")

    def url(self, value: object, where: str, *, https_only: bool = False) -> None:
        if value in (None, ""):
            return
        if not isinstance(value, str):
            self.error(where, "must contain a URL")
            return
        try:
            if re.search(r"[\x00-\x20\x7f\\]", value) or value.startswith("//"):
                raise ValueError("invalid characters")
            parsed = urlsplit(value)
            if https_only and parsed.scheme != "https":
                raise ValueError("HTTPS required")
            if parsed.scheme:
                if parsed.scheme not in {"http", "https", "mailto", "tel"}:
                    raise ValueError("unsupported scheme")
                if parsed.scheme in {"http", "https"} and not parsed.hostname:
                    raise ValueError("missing host")
                if parsed.scheme in {"mailto", "tel"} and not parsed.path:
                    raise ValueError("missing destination")
            elif not value.startswith("#"):
                self.local_file(value, self.root / "index.html", where)
        except ValueError:
            message = "must be a full HTTPS URL" if https_only else "must be a safe website, mailto, tel, or local URL"
            self.error(where, message)

    def seo(self, page: dict, where: str) -> None:
        seo = self.object(page, "seo", where)
        self.strings(seo, f"{where}.seo", "title description",
                     "image imageAlt ogTitle ogDescription twitterTitle twitterDescription ogType")
        self.image(seo.get("image"), f"{where}.seo.image")
        self.choice(seo.get("ogType"), {"website", "profile"}, f"{where}.seo.ogType")

    def check_content(self) -> None:
        data = {name: self.load_json(name) for name in ("site", "home", "about", "services", "media", "contact", "integrations")}
        site = data["site"]
        self.strings(site, "site", "name jobTitle location email logo compactLogo footerLogo logoAlt favicon headerButtonText contactSidebarHeading",
                     "footerDescription contactLocationPrefix contactAvailability")
        if not isinstance(site.get("email"), str) or not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", site["email"]):
            self.error("site.email", "must contain an email address")
        for key in ("logo", "compactLogo", "footerLogo", "favicon"):
            self.image(site.get(key), f"site.{key}")
        for index, social in enumerate(self.objects(site, "socialLinks", "site")):
            at = f"site.socialLinks[{index}]"
            self.strings(social, at, "label platform url")
            self.choice(social.get("platform"), SOCIAL_PLATFORMS, f"{at}.platform")
            self.url(social.get("url"), f"{at}.url", https_only=True)

        for name in ("home", "about", "services", "media", "contact"):
            self.seo(data[name], name)
        home = data["home"]
        self.strings(home, "home", "introduction servicesEyebrow servicesTitle")
        hero = self.object(home, "hero", "home")
        self.strings(hero, "home.hero", "image imageAlt eyebrow title", "position")
        self.image(hero.get("image"), "home.hero.image")
        self.choice(hero.get("position"), HERO_POSITIONS, "home.hero.position")

        about = data["about"]
        self.strings(about, "about", "photo photoAlt greeting highlightedName body buttonText buttonUrl", "photoCaption location")
        self.image(about.get("photo"), "about.photo")
        self.url(about.get("buttonUrl"), "about.buttonUrl")

        services = data["services"]
        self.strings(services, "services", "title buttonText buttonUrl", "introduction availabilityLabel")
        self.url(services.get("buttonUrl"), "services.buttonUrl")
        service_ids = set()
        for index, service in enumerate(self.objects(services, "items", "services")):
            at = f"services.items[{index}]"
            self.strings(service, at, "name inquiryValue image imageAlt description", "cardSubtitle")
            identifier = service.get("inquiryValue")
            if not isinstance(identifier, str) or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", identifier):
                self.error(f"{at}.inquiryValue", "must use lowercase letters, numbers and single hyphens")
            elif identifier == "other" or identifier in service_ids:
                self.error(f"{at}.inquiryValue", "must be unique and cannot use the reserved ID other")
            else:
                service_ids.add(identifier)
            self.image(service.get("image"), f"{at}.image")
            offerings = service.get("availableFor")
            if offerings is not None and (not isinstance(offerings, list) or not all(isinstance(item, str) for item in offerings)):
                self.error(f"{at}.availableFor", "must contain a list of text items")

        media = data["media"]
        self.strings(media, "media", "title emptyTitle emptyMessage", "description placeholderImage")
        self.image(media.get("placeholderImage"), "media.placeholderImage")
        for index, item in enumerate(self.objects(media, "items", "media")):
            at = f"media.items[{index}]"
            self.strings(item, at, "title url", "description thumbnail thumbnailAlt platform linkText")
            self.image(item.get("thumbnail"), f"{at}.thumbnail")
            self.url(item.get("url"), f"{at}.url", https_only=True)
            self.choice(item.get("platform"), MEDIA_PLATFORMS, f"{at}.platform")

        self.strings(data["contact"], "contact", "title formEyebrow formTitle submitLabel successMessage", "introduction")
        integrations = data["integrations"]
        for key, pattern in (("formspreeId", r"[a-zA-Z0-9]+"), ("turnstileSiteKey", r"[a-zA-Z0-9_-]+")):
            if not isinstance(integrations.get(key), str) or not re.fullmatch(pattern, integrations[key]):
                self.error(f"integrations.{key}", "is missing or invalid")
        analytics = integrations.get("analyticsId")
        if analytics not in (None, "") and (not isinstance(analytics, str) or not re.fullmatch(r"G-[A-Z0-9]+", analytics)):
            self.error("integrations.analyticsId", "must be a GA4 measurement ID or empty")

    def resource(self, value: str, source: Path, where: str) -> Path | None:
        try:
            parsed = urlsplit(value)
        except ValueError:
            self.error(where, "contains an invalid resource URL")
            return None
        if parsed.scheme in {"http", "https", "mailto", "tel", "data"} or parsed.netloc or value.startswith("#"):
            return None
        if parsed.scheme:
            self.error(where, "contains an unsupported resource URL scheme")
            return None
        return self.local_file(value, source, where)

    def check_css(self, source: Path) -> None:
        if source in self.css_checked:
            return
        self.css_checked.add(source)
        text = source.read_text(encoding="utf-8")
        for match in re.finditer(r"url\(\s*(['\"]?)(.*?)\1\s*\)", text, re.DOTALL):
            target = self.resource(match.group(2).strip(), source, str(source.relative_to(self.root)))
            if target and target.suffix.lower() == ".css":
                self.check_css(target)

    def check_html(self) -> None:
        for filename, page_key in PAGES.items():
            source = self.root / filename
            try:
                text = source.read_text(encoding="utf-8")
            except OSError:
                self.error(filename, "is missing")
                continue
            parsed = SourceHTML()
            parsed.feed(text)
            if parsed.title_count != 1 or not "".join(parsed.title_text).strip():
                self.error(filename, "must have one nonempty title")
            if parsed.main_count != 1:
                self.error(filename, "must have one main element")
            if parsed.h1_count != 1 or not "".join(parsed.h1_text).strip():
                self.error(filename, "must have one nonempty main heading")
            if parsed.body.get("data-page") != page_key:
                self.error(filename, "has the wrong data-page value for CMS hydration")
            if parsed.body.get("data-environment") != "local":
                self.error(filename, "source must default to the local environment")
            for index, attributes in enumerate(parsed.images):
                if "alt" not in attributes:
                    self.error(f"{filename}:image[{index}]", "needs an alt attribute, empty for decorative images")
            script_paths = []
            for attributes in parsed.scripts:
                src = attributes.get("src")
                if not src:
                    continue
                path = urlsplit(src).path.lstrip("/")
                script_paths.append(path)
                if path in {"js/site-cms.js", "js/main.js"} and "defer" not in attributes:
                    self.error(filename, "CMS and main scripts must use defer")
                if "googletagmanager.com" in src or "challenges.cloudflare.com/turnstile" in src:
                    self.error(filename, "analytics and Turnstile must be loaded by the hosted-environment logic")
            if (script_paths.count("js/site-cms.js") != 1 or script_paths.count("js/main.js") != 1
                    or script_paths.index("js/site-cms.js") > script_paths.index("js/main.js")):
                self.error(filename, "must load site-cms.js once before main.js")
            for tag, value in parsed.resources:
                target = self.resource(value, source, f"{filename}:{tag}")
                if target and target.suffix.lower() == ".css":
                    self.check_css(target)

    def run(self) -> bool:
        if not self.root.is_dir():
            self.error(str(self.root), "is not a directory")
            return False
        for relative in LEGACY_PATHS:
            if (self.root / relative).exists():
                self.error(relative, "is a leftover from the superseded Node/Eleventy setup; remove it")
        for relative in (
            "render-page.php", "css/styles.css", "js/site-cms.js", "js/main.js",
            "vendor/bootstrap-icons/bootstrap-icons.min.css",
            "vendor/bootstrap-icons/fonts/bootstrap-icons.woff2",
            "google6db97fd7ab73ed77.html",
        ):
            if not (self.root / relative).is_file():
                self.error(relative, "required website file is missing")
        self.check_content()
        self.check_html()
        return not self.errors


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--directory", type=Path, default=Path(__file__).resolve().parents[1],
                        help="website or deployment directory to check (default: repository root)")
    args = parser.parse_args()
    check = SiteCheck(args.directory)
    try:
        passed = check.run()
    except (OSError, UnicodeError, ValueError) as exc:
        check.error("Website files", f"could not complete validation ({type(exc).__name__})")
        passed = False
    if not passed:
        print("Website check failed:", file=sys.stderr)
        for error in check.errors:
            print(f"- {error}", file=sys.stderr)
        return 1
    print("Verified seven JSON files and five HTML pages: content, images, local links, icons, hydration markers, and plain-site layout.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
