from pathlib import Path
import re

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Inches, Pt, RGBColor

import sys

ROOT = Path(__file__).resolve().parents[1]
SOURCE_NAME = sys.argv[1] if len(sys.argv) > 1 else "MANUAL_USUARIO.md"
OUTPUT_NAME = sys.argv[2] if len(sys.argv) > 2 else "MANUAL_USUARIO.docx"
SOURCE = ROOT / SOURCE_NAME
OUTPUT = ROOT / OUTPUT_NAME

NAVY = RGBColor(32, 59, 92)
BLUE = RGBColor(49, 93, 134)
INK = RGBColor(39, 56, 74)
MUTED = RGBColor(100, 116, 139)


def add_inline(paragraph, text):
    for part in re.split(r"(\*\*.*?\*\*|`.*?`)", text):
        if not part:
            continue
        if part.startswith("**") and part.endswith("**"):
            run = paragraph.add_run(part[2:-2])
            run.bold = True
        elif part.startswith("`") and part.endswith("`"):
            run = paragraph.add_run(part[1:-1])
            run.font.name = "Consolas"
            run.font.size = Pt(8)
            run.font.color.rgb = BLUE
        else:
            paragraph.add_run(part)


def render_table(document, rows):
    table = document.add_table(rows=1, cols=len(rows[0]))
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    for index, value in enumerate(rows[0]):
        cell = table.rows[0].cells[index]
        cell.text = value
        for run in cell.paragraphs[0].runs:
            run.bold = True
            run.font.color.rgb = NAVY
    for row in rows[1:]:
        cells = table.add_row().cells
        for index, value in enumerate(row):
            cells[index].text = ""
            add_inline(cells[index].paragraphs[0], value)
    document.add_paragraph()


def main():
    if not SOURCE.exists():
        raise SystemExit(f"No existe {SOURCE}")

    document = Document()
    section = document.sections[0]
    section.top_margin = Inches(0.65)
    section.bottom_margin = Inches(0.65)
    section.left_margin = Inches(0.75)
    section.right_margin = Inches(0.75)

    styles = document.styles
    styles["Normal"].font.name = "Aptos"
    styles["Normal"].font.size = Pt(9.5)
    styles["Normal"].font.color.rgb = INK

    for name, size, color in (
        ("Title", 28, NAVY),
        ("Heading 1", 17, NAVY),
        ("Heading 2", 12.5, BLUE),
        ("Heading 3", 10.5, BLUE),
    ):
        style = styles[name]
        style.font.name = "Aptos Display"
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = color

    title = document.add_paragraph(style="Title")
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    title_text = "MANUAL EXTRA\nCRÉDITOS NOTA Y ANCLAJE" if SOURCE_NAME == "MANUAL_EXTRA_NOTA.md" else "MANUAL DE USUARIO\nNEXO NOTARIAL"
    title.add_run(title_text)

    subtitle = document.add_paragraph()
    subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = subtitle.add_run("Gestión documental extraprotocolar")
    run.font.size = Pt(14)
    run.font.color.rgb = MUTED
    document.add_page_break()

    lines = SOURCE.read_text(encoding="utf-8").splitlines()
    index = 0
    table_buffer = None
    while index < len(lines):
        line = lines[index].rstrip()

        if line.startswith("# "):
            document.add_heading(line[2:].strip(), level=1)
        elif line.startswith("## "):
            document.add_heading(line[3:].strip(), level=2)
        elif line.startswith("### "):
            document.add_heading(line[4:].strip(), level=3)
        elif re.match(r"^!\[.*?\]\((.*?)\)$", line):
            match = re.match(r"^!\[.*?\]\((.*?)\)$", line)
            image_path = (ROOT / match.group(1)).resolve()
            if image_path.exists():
                paragraph = document.add_paragraph()
                paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
                run = paragraph.add_run()
                run.add_picture(str(image_path), width=Inches(6.65))
        elif line.startswith("|"):
            table_buffer = []
            while index < len(lines) and lines[index].startswith("|"):
                row = [cell.strip() for cell in lines[index].strip("|").split("|")]
                if not all(set(cell) <= {"-", ":"} for cell in row):
                    table_buffer.append(row)
                index += 1
            render_table(document, table_buffer)
            continue
        elif line.startswith("```"):
            code_lines = []
            index += 1
            while index < len(lines) and not lines[index].startswith("```"):
                code_lines.append(lines[index])
                index += 1
            paragraph = document.add_paragraph()
            run = paragraph.add_run("\n".join(code_lines))
            run.font.name = "Consolas"
            run.font.size = Pt(8)
        elif line.startswith("- ") or line.startswith("* "):
            paragraph = document.add_paragraph(style="List Bullet")
            add_inline(paragraph, line[2:].strip())
        elif re.match(r"^\d+\.\s", line):
            paragraph = document.add_paragraph(style="List Number")
            add_inline(paragraph, re.sub(r"^\d+\.\s", "", line))
        elif line.startswith("> "):
            paragraph = document.add_paragraph()
            run = paragraph.add_run(line[2:])
            run.italic = True
            run.font.color.rgb = MUTED
        elif line:
            paragraph = document.add_paragraph()
            add_inline(paragraph, line)

        index += 1

    document.save(OUTPUT)
    print(OUTPUT)


if __name__ == "__main__":
    main()
