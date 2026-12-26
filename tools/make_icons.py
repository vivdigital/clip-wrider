#!/usr/bin/env python3
"""Render the Clip Wrider Option A (Unified Wrider Scanner Hardware) icons from icons/icon.svg.

Uses the same Chrome rasterizer that produced the approved Option A PNGs for the
sibling Wrider extensions, so edges and glow match the family.
    pip install playwright && python3 tools/make_icons.py
"""
import base64
import io
import os
import shutil

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SVG = os.path.join(ROOT, "icons", "icon.svg")
SIZES = (16, 32, 48, 128)


def chrome_path():
    for name in ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser"):
        found = shutil.which(name)
        if found:
            return found
    return None


def main():
    svg = open(SVG, "rb").read()
    url = "data:image/svg+xml;base64," + base64.b64encode(svg).decode()
    with sync_playwright() as p:
        exe = chrome_path()
        browser = p.chromium.launch(executable_path=exe) if exe else p.chromium.launch()
        for size in SIZES:
            page = browser.new_page(viewport={"width": size, "height": size}, device_scale_factor=1)
            page.set_content(
                '<html><body style="margin:0;background:transparent">'
                f'<img src="{url}" width="{size}" height="{size}" style="display:block"></body></html>'
            )
            page.wait_for_timeout(150)
            png = page.screenshot(omit_background=True, clip={"x": 0, "y": 0, "width": size, "height": size})
            im = Image.open(io.BytesIO(png)).convert("RGBA")
            assert im.size == (size, size), im.size
            im.save(os.path.join(ROOT, "icons", f"icon{size}.png"), format="PNG", optimize=True, icc_profile=None)
            page.close()
        browser.close()
    print("icons written")


if __name__ == "__main__":
    main()
