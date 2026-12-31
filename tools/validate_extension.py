#!/usr/bin/env python3
"""Validate Clip Wrider packaging: manifest, icons, and required files."""
import json
import os
import struct
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
REQUIRED = [
    "manifest.json",
    "background.js",
    "popup.html",
    "popup.js",
    "popup.css",
    "shared.js",
    "extract.js",
    "vendor/readability.js",
    "vendor/turndown.js",
    "vendor/turndown-plugin-gfm.js",
    "icons/icon16.png",
    "icons/icon32.png",
    "icons/icon48.png",
    "icons/icon128.png",
]
ALLOWED_PERMS = {"activeTab", "scripting", "clipboardWrite", "storage", "contextMenus", "offscreen"}


def png_size(path):
    with open(path, "rb") as fh:
        sig = fh.read(8)
        if sig != b"\x89PNG\r\n\x1a\n":
            raise ValueError(f"{path} is not a PNG")
        length, chunk = struct.unpack(">I4s", fh.read(8))
        if chunk != b"IHDR" or length != 13:
            raise ValueError(f"{path} is missing IHDR")
        width, height = struct.unpack(">II", fh.read(8))
        return width, height


def main():
    errors = []
    for rel in REQUIRED:
        if not os.path.isfile(os.path.join(ROOT, rel)):
            errors.append(f"missing {rel}")

    with open(os.path.join(ROOT, "manifest.json"), encoding="utf-8") as fh:
        manifest = json.load(fh)

    if manifest.get("manifest_version") != 3:
        errors.append("manifest_version must be 3")
    perms = set(manifest.get("permissions") or [])
    extra = perms - ALLOWED_PERMS
    if extra:
        errors.append(f"unexpected permissions {sorted(extra)}")
    if manifest.get("host_permissions"):
        errors.append("Clip Wrider should not request host_permissions")

    icons = manifest.get("icons") or {}
    for size in (16, 32, 48, 128):
        rel = icons.get(str(size))
        if rel != f"icons/icon{size}.png":
            errors.append(f"manifest icons.{size} should be icons/icon{size}.png")
            continue
        path = os.path.join(ROOT, rel)
        if os.path.isfile(path):
            w, h = png_size(path)
            if (w, h) != (size, size):
                errors.append(f"{rel} is {w}x{h}, expected {size}x{size}")

    refs = set(icons.values()) | set((manifest.get("action") or {}).get("default_icon", {}).values() if isinstance((manifest.get("action") or {}).get("default_icon"), dict) else [])
    for ref in refs:
        if not os.path.isfile(os.path.join(ROOT, ref)):
            errors.append(f"manifest references missing {ref}")

    version = manifest.get("version")
    if not version:
        errors.append("manifest version is missing")

    if errors:
        print("validation failed:")
        for err in errors:
            print(" -", err)
        return 1
    print(f"Clip Wrider {version} packaging looks valid")
    return 0


if __name__ == "__main__":
    sys.exit(main())
