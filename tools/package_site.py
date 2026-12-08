#!/usr/bin/env python3
"""Prepare a file allowlist for GitHub Actions deployment. No dependencies."""

from __future__ import annotations

import argparse
import os
from pathlib import Path
import re
import shutil
import sys


ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "deploy"
PAGE_FILES = ("index.html", "about.html", "services.html", "media.html", "contact.html")
ROOT_FILES = (*PAGE_FILES, "render-page.php", "robots.txt", "sitemap.xml", "google6db97fd7ab73ed77.html")
CONTENT_FILES = ("site.json", "home.json", "about.json", "services.json", "media.json", "contact.json", "integrations.json")
IMAGE_EXTENSIONS = {".avif", ".gif", ".ico", ".jpeg", ".jpg", ".png", ".svg", ".webp"}


def require(condition: bool, message: str) -> None:
    if not condition:
        raise ValueError(message)


def check_destination(environment: str) -> None:
    """Check environment-scoped settings without printing secret values."""
    branch = os.environ.get("DEPLOY_BRANCH", "")
    expected_branch = "main" if environment == "production" else "preview"
    require(branch == expected_branch, "Only main can deploy production, and only preview can deploy preview.")
    settings = {name: os.environ.get(name, "") for name in ("FTP_SERVER", "FTP_USERNAME", "FTP_PASSWORD", "FTP_SERVER_DIR")}
    for name, value in settings.items():
        require(bool(value.strip()), f"{name} is missing from the selected GitHub environment.")
    require(bool(re.fullmatch(r"[A-Za-z0-9.-]+", settings["FTP_SERVER"])), "FTP_SERVER must be the provider hostname, without a scheme, port or path.")
    destination = settings["FTP_SERVER_DIR"]
    require(destination.endswith("/") and not re.search(r"[\x00-\x20\\]", destination) and ".." not in destination.split("/"),
            "FTP_SERVER_DIR must use forward slashes, end in /, and contain no whitespace or parent-directory segments.")


def selected_files() -> list[Path]:
    files = [ROOT / name for name in ROOT_FILES]
    files.extend(ROOT / "content" / name for name in CONTENT_FILES)
    files.extend((ROOT / "css" / "styles.css", ROOT / "js" / "main.js", ROOT / "js" / "site-cms.js"))
    files.extend(ROOT / "vendor" / "bootstrap-icons" / name for name in (
        "bootstrap-icons.min.css", "LICENSE.txt", "fonts/bootstrap-icons.woff", "fonts/bootstrap-icons.woff2"))
    for image in sorted((ROOT / "images").rglob("*")):
        relative = image.relative_to(ROOT / "images")
        if image.is_file() and image.suffix.lower() in IMAGE_EXTENSIONS and not any(part.startswith(".") for part in relative.parts):
            files.append(image)
    for path in files:
        require(path.is_file(), f"Missing website file: {path.relative_to(ROOT)}")
        require(not path.is_symlink() and path.resolve().is_relative_to(ROOT), f"Website file must not be a symlink outside the repository: {path.relative_to(ROOT)}")
    return files


def package(environment: str, check_settings: bool) -> None:
    if check_settings:
        check_destination(environment)

    gate = None
    if environment == "preview":
        token = os.environ.get("PREVIEW_ORIGIN_TOKEN", "")
        require(bool(re.fullmatch(r"[a-f0-9]{64}", token)), "Preview requires PREVIEW_ORIGIN_TOKEN: 64 lowercase hexadecimal characters.")
        template = (ROOT / "ops" / "preview-access" / "preview.htaccess.template").read_text(encoding="utf-8")
        require(template.count("__PREVIEW_ORIGIN_TOKEN__") == 1, "The preview gate template must contain exactly one token placeholder.")
        gate = template.replace("__PREVIEW_ORIGIN_TOKEN__", token)

    files = selected_files()
    require(not OUTPUT.is_symlink(), "Refusing to replace a symlink at deploy/.")
    if OUTPUT.exists():
        shutil.rmtree(OUTPUT)
    OUTPUT.mkdir()
    for source in files:
        destination = OUTPUT / source.relative_to(ROOT)
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, destination)

    if gate is not None:
        (OUTPUT / ".htaccess").write_text(gate, encoding="utf-8")
        (OUTPUT / "robots.txt").write_text("User-agent: *\nDisallow: /\n", encoding="utf-8")
    # Production deliberately leaves the hosting-managed .htaccess untouched.
    # Install the small ops/cms-routing.htaccess snippet once in Hostinger.
    print(f"Prepared {len(files)} website files for {environment}. Only deploy/ is uploaded.")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--environment", choices=("production", "preview"), required=True)
    parser.add_argument("--check-destination", action="store_true", help="Validate the GitHub environment's FTP settings before packaging.")
    args = parser.parse_args()
    try:
        package(args.environment, args.check_destination)
    except (OSError, ValueError) as error:
        print(f"Deployment preparation failed: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
