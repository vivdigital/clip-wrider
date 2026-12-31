#!/usr/bin/env python3
"""Build a Chrome Web Store / unpacked zip of Clip Wrider."""
import os
import zipfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT = os.path.join(ROOT, "clip-wrider.zip")
INCLUDE = [
    "manifest.json",
    "background.js",
    "popup.html",
    "popup.js",
    "review-prompt.js",
    "report.js",
    "popup.css",
    "shared.js",
    "extract.js",
    "offscreen.html",
    "offscreen.js",
    "vendor/readability.js",
    "vendor/turndown.js",
    "vendor/turndown-plugin-gfm.js",
    "vendor/readability-LICENSE.md",
    "vendor/turndown-LICENSE",
    "vendor/turndown-plugin-gfm-LICENSE",
    "README.md",
    "LICENSE",
    "CHANGELOG.md",
    "icons/icon16.png",
    "icons/icon32.png",
    "icons/icon48.png",
    "icons/icon128.png",
]


def main():
    if os.path.exists(OUT):
        os.remove(OUT)
    with zipfile.ZipFile(OUT, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for rel in INCLUDE:
            path = os.path.join(ROOT, rel)
            if not os.path.isfile(path):
                raise SystemExit(f"missing {rel}")
            zf.write(path, rel)
    print("wrote", OUT)


if __name__ == "__main__":
    main()
