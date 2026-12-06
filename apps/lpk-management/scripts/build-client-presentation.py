#!/usr/bin/env python3
"""Build a 12-slide editable PPTX from docs/CLIENT-PRESENTATION.md.

Requires: python -m pip install python-pptx
Run from repository root:
  python apps/lpk-management/scripts/build-client-presentation.py
Output defaults to apps/lpk-management/dist/LPK-Management-Client-Presentation.pptx.
The deck intentionally keeps all official institution identity fields blank.
"""
from __future__ import annotations

import argparse
import re
from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.text import MSO_ANCHOR
from pptx.util import Inches, Pt

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "docs" / "CLIENT-PRESENTATION.md"
DEFAULT_OUTPUT = ROOT / "dist" / "LPK-Management-Client-Presentation.pptx"
GREEN = RGBColor(23, 107, 80)
INK = RGBColor(35, 48, 45)
MUTED = RGBColor(104, 117, 112)
PALE = RGBColor(239, 246, 242)
WHITE = RGBColor(255, 255, 255)


def parse_slides(markdown: str) -> list[tuple[str, list[str]]]:
    slides: list[tuple[str, list[str]]] = []
    title = None
    body: list[str] = []
    for raw in markdown.splitlines():
        line = raw.strip()
        match = re.match(r"^## Slide\s+\d+\s+[—-]\s+(.+)$", line)
        if match:
            if title is not None:
                slides.append((title, body))
            title, body = match.group(1).strip(), []
            continue
        if title is None or not line or line == "---" or line.startswith(">"):
            continue
        if line.startswith("**") and line.endswith("**"):
            body.append(line.strip("*").strip())
        elif re.match(r"^(?:-|\d+\.)\s+", line):
            body.append(re.sub(r"^(?:-|\d+\.)\s+", "• ", line))
        elif line.startswith("**") or line.startswith("*"):
            body.append(line.replace("**", "").replace("*", "").strip())
    if title is not None:
        slides.append((title, body))
    if len(slides) != 12:
        raise ValueError(f"Expected 12 source slides, found {len(slides)}")
    return slides


def add_text(slide, text: str, x, y, w, h, size: int, color, bold=False):
    shape = slide.shapes.add_textbox(x, y, w, h)
    frame = shape.text_frame
    frame.clear()
    frame.word_wrap = True
    frame.margin_left = Inches(0.04)
    frame.margin_right = Inches(0.04)
    frame.margin_top = Inches(0.03)
    frame.margin_bottom = Inches(0.03)
    p = frame.paragraphs[0]
    p.text = text
    p.font.name = "Aptos"
    p.font.size = Pt(size)
    p.font.bold = bold
    p.font.color.rgb = color
    return shape


def build(output: Path) -> None:
    slides = parse_slides(SOURCE.read_text(encoding="utf-8"))
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]

    for index, (title, bullets) in enumerate(slides, start=1):
        slide = prs.slides.add_slide(blank)
        slide.background.fill.solid()
        slide.background.fill.fore_color.rgb = WHITE

        band = slide.shapes.add_shape(
            1, Inches(0), Inches(0), prs.slide_width, Inches(0.18)
        )
        band.fill.solid()
        band.fill.fore_color.rgb = GREEN
        band.line.fill.background()

        add_text(slide, f"{index:02d}  /  12", Inches(0.65), Inches(0.48),
                 Inches(1.3), Inches(0.3), 11, MUTED, True)
        add_text(slide, title, Inches(0.65), Inches(0.95),
                 Inches(12.0), Inches(0.78), 27, GREEN, True)

        panel = slide.shapes.add_shape(
            1, Inches(0.65), Inches(1.95), Inches(12.0), Inches(4.75)
        )
        panel.fill.solid()
        panel.fill.fore_color.rgb = PALE
        panel.line.fill.background()

        tf_shape = slide.shapes.add_textbox(
            Inches(1.0), Inches(2.2), Inches(11.25), Inches(4.25)
        )
        tf = tf_shape.text_frame
        tf.clear()
        tf.word_wrap = True
        tf.vertical_anchor = MSO_ANCHOR.TOP
        tf.margin_left = Inches(0.08)
        tf.margin_right = Inches(0.08)
        tf.margin_top = Inches(0.06)
        tf.margin_bottom = Inches(0.06)

        visible = bullets[:8]
        if not visible:
            visible = ["Materi dan alur demonstrasi dibahas bersama calon klien."]
        for item_index, item in enumerate(visible):
            p = tf.paragraphs[0] if item_index == 0 else tf.add_paragraph()
            p.text = item.replace("**", "").replace(chr(96), "")
            p.font.name = "Aptos"
            p.font.size = Pt(19 if len(visible) <= 5 else 16)
            p.font.color.rgb = INK
            p.space_after = Pt(13)
            p.level = 0

        add_text(slide, "NUSATECH SOLUTION  •  LPK MANAGEMENT  •  DEMO — NOT PRODUCTION READY",
                 Inches(0.68), Inches(7.05), Inches(10.8), Inches(0.2),
                 8, MUTED, True)

    output.parent.mkdir(parents=True, exist_ok=True)
    prs.save(output)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()
    build(args.output.resolve())
    print(f"Created: {args.output.resolve()}")


if __name__ == "__main__":
    main()
