#!/usr/bin/env python3
"""Subset the Allo variable font to the glyphs the site actually uses.

Dev-time script; needs `fonttools[woff]` and `brotli` (e.g.
`uv run --with 'fonttools[woff]' --with brotli python scripts/subset-font.py`).
Outputs src/assets/fonts/AlloVariable-subset.woff2, pins the unused ROND axis
at its default (50), and verifies every in-font source codepoint survived.
"""
import glob
import os
import sys

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_FONT = os.path.join(
    ROOT, "node_modules/allo-font/fonts/webfonts/AlloVariable.woff2"
)
OUT_FONT = os.path.join(ROOT, "src/assets/fonts/AlloVariable-subset.woff2")


def source_codepoints():
    # ASCII + Latin-1 cover dynamic server/API content (titles, names) on top of
    # every literal glyph in source files and index.html.
    cps = set(range(0x20, 0x7F)) | set(range(0xA0, 0x100))
    patterns = ("src/**/*.ts", "src/**/*.tsx", "src/**/*.css")
    for pattern in patterns:
        for path in glob.glob(os.path.join(ROOT, pattern), recursive=True):
            with open(path, encoding="utf-8") as fh:
                cps.update(ord(ch) for ch in fh.read())
    with open(os.path.join(ROOT, "index.html"), encoding="utf-8") as fh:
        cps.update(ord(ch) for ch in fh.read())
    return cps


def main():
    if not os.path.exists(SRC_FONT):
        sys.exit(f"Missing source font: {SRC_FONT}. Run npm install first.")
    font = TTFont(SRC_FONT)
    cmap = set()
    for table in font["cmap"].tables:
        cmap.update(table.cmap.keys())

    wanted = source_codepoints()
    supported = sorted(cp for cp in wanted if cp in cmap)
    missing = sorted(cp for cp in wanted if cp >= 0x20 and cp not in cmap and cp < 0x0900)

    # ROND is never set anywhere in CSS/JS; pin at the font's default 50.
    instanced = instantiateVariableFont(font, {"ROND": 50}, inplace=False)
    instanced.flavor = None
    tmp = "/tmp/allo-variable-rond50.ttf"
    instanced.save(tmp)

    from fontTools.subset import Subsetter, Options  # noqa: E402

    subsetter = Subsetter(options=Options(layout_features="*", flavor="woff2"))
    subsetter.populate(unicodes=supported)
    subsetter.subset(instanced)
    os.makedirs(os.path.dirname(OUT_FONT), exist_ok=True)
    instanced.flavor = "woff2"
    instanced.save(OUT_FONT)

    check = TTFont(OUT_FONT)
    out_cmap = set()
    for table in check["cmap"].tables:
        out_cmap.update(table.cmap.keys())
    lost = [cp for cp in supported if cp not in out_cmap]
    if lost:
        sys.exit("Subset lost required codepoints: " + ", ".join(hex(c) for c in lost))

    print(
        f"subset-font: {len(supported)} codepoints, "
        f"{os.path.getsize(OUT_FONT) / 1024:.0f} KB -> {OUT_FONT}"
    )
    if missing:
        print(
            "note: fallback (Noto/system) covers: "
            + ", ".join(f"U+{c:04X}" for c in missing)
        )


if __name__ == "__main__":
    main()
