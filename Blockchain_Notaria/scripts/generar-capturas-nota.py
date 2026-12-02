from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "capturas-nota"
OUT.mkdir(parents=True, exist_ok=True)

NAVY = "#203B5C"
BLUE = "#315D86"
WHITE = "#FFFFFF"
INK = "#27384A"
PALE = "#EFF5F7"
GREEN = "#287044"
AMBER = "#8D672A"
RED = "#A43D3D"
GRAY = "#64748B"


def font(size, bold=False):
    candidates = [
        "C:/Windows/Fonts/segoeui.ttf",
        "C:/Windows/Fonts/segoeuib.ttf" if bold else "C:/Windows/Fonts/segoeui.ttf",
        "C:/Windows/Fonts/consola.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def terminal_capture(name, title, lines):
    image = Image.new("RGB", (1120, 680), "#F4F7FA")
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((40, 35, 1080, 645), radius=14, fill="#172033", outline="#2F3D55", width=2)
    draw.ellipse((70, 62, 82, 74), fill="#FF605C")
    draw.ellipse((92, 62, 104, 74), fill="#FFBD44")
    draw.ellipse((114, 62, 126, 74), fill="#00CA4E")
    draw.text((150, 55), title, fill=WHITE, font=font(17, True))
    y = 105
    for line in lines:
        color = WHITE
        if line.startswith("✓"):
            color = "#7CE7A5"
        elif line.startswith("!"):
            color = "#FFD166"
        elif line.startswith("Error"):
            color = "#FF8A8A"
        elif line.startswith("PS>"):
            color = "#89CFF0"
        draw.text((72, y), line, fill=color, font=font(16))
        y += 31
    image.save(OUT / name)


def flow_capture(name, title, steps):
    image = Image.new("RGB", (1120, 680), WHITE)
    draw = ImageDraw.Draw(image)
    draw.rectangle((0, 0, 1120, 84), fill=NAVY)
    draw.text((42, 28), title, fill=WHITE, font=font(26, True))

    positions = [(75, 140), (390, 140), (705, 140), (390, 410)]
    colors = [BLUE, GREEN, AMBER, RED]
    for index, ((x, y), step) in enumerate(zip(positions, steps)):
        if index < len(steps) - 1:
            next_x, next_y = positions[index + 1]
            draw.line((x + 270, y + 70, next_x - 20, y + 70), fill=GRAY, width=4)
        color = colors[index]
        draw.rounded_rectangle((x, y, x + 270, y + 170), radius=12, fill=PALE, outline=color, width=3)
        draw.ellipse((x + 18, y + 18, x + 58, y + 58), fill=color)
        draw.text((x + 31, y + 20), str(index + 1), fill=WHITE, font=font(20, True))
        draw.text((x + 70, y + 28), step[0], fill=INK, font=font(18, True))
        words = step[1].split()
        line = ""
        text_y = y + 78
        for word in words:
            candidate = f"{line} {word}".strip()
            if draw.textlength(candidate, font=font(15)) > 230:
                draw.text((x + 18, text_y), line, fill=GRAY, font=font(15))
                line = word
                text_y += 22
            else:
                line = candidate
        if line:
            draw.text((x + 18, text_y), line, fill=GRAY, font=font(15))
    image.save(OUT / name)


terminal_capture(
    "01-status-inicial.png",
    "PowerShell - blockchain:credits -- status",
    [
        "PS> npm run blockchain:credits -- status",
        "Red/chainId: 31337",
        "Dirección firmante: 0xf39F...92266",
        "Registro: 0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512",
        "Token NOTA: 0x5FbDB2315678afecb367f032d93F642f64180aa3",
        "Tesorería: 0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
        "Costo por registro: 1.0 NOTA",
        "Saldo: 10.0 NOTA",
        "Allowance: 3.0 NOTA",
        "Registros disponibles: 3",
        "✓ NOTARIO_ROLE: sí",
        "✓ Propietaria del token: sí",
    ],
)

flow_capture(
    "02-flujo-creditos.png",
    "Flujo completo de créditos NOTA",
    [
        ("Emitir", "El propietario crea NOTA en la wallet firmante."),
        ("Aprobar", "La wallet fija un límite absoluto en el contrato."),
        ("Registrar", "La API verifica antes de gastar gas."),
        ("Cobrar", "El registro consume NOTA hacia la tesorería."),
    ],
)

terminal_capture(
    "03-resultado-pendiente-y-reintento.png",
    "PowerShell y API - prueba de humo",
    [
        "✓ Documentos 1, 2 y 3: ANCHORED",
        "✓ Bloques observados: 5, 6 y 7",
        "! Documento 4: PENDING / NO_CREDITS",
        "✓ Sin transacción enviada",
        "PS> npm run blockchain:credits -- approve 10",
        "✓ Fija allowance absoluto: 10.0 NOTA",
        "✓ Documento 4 reintentado: ANCHORED",
        "✓ Bloque observado: 9",
        "✓ Nueva versión: ANCHORED en bloque 10",
        "✓ Verificación pública: integrityConfirmed=true",
        "✓ Huella manipulada: integrityConfirmed=false",
    ],
)
