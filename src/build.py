#!/usr/bin/env python3
"""Monta o app Nós no Mundo em dist/ (versão, chave pública e ícones)."""
import math, pathlib, shutil, time
from PIL import Image, ImageDraw, ImageFont
AQUI = pathlib.Path(__file__).resolve().parent
DIST = AQUI.parent / "docs"
V = time.strftime("%Y%m%d%H%M%S")
CHAVE = (AQUI / "chave_publica.txt").read_text().strip() if (AQUI / "chave_publica.txt").exists() else "__PUBLISHABLE_KEY__"

def icone(tam, margem=0.0):
    S = tam * 4
    im = Image.new("RGB", (S, S), (15, 27, 45)); d = ImageDraw.Draw(im)
    R = S * (0.36 - margem); cx = cy = S / 2
    for i in range(int(R), 0, -2):  # globo em degradê pôr do sol
        t = i / R; c = (int(255 - 40 * (1 - t)), int(122 + 60 * (1 - t)), int(89 + 18 * (1 - t)))
        d.ellipse([cx - i, cy - i, cx + i, cy + i], fill=c)
    linha = (214, 96, 72)  # meridiano e paralelos suaves
    d.ellipse([cx - R * 0.42, cy - R, cx + R * 0.42, cy + R], outline=linha, width=int(S * 0.008))
    for f in (-0.5, 0, 0.5):
        y = cy + f * R; w = math.sqrt(max(R * R - (f * R) ** 2, 0))
        d.line([cx - w, y, cx + w, y], fill=linha, width=int(S * 0.008))
    # rota tracejada com dois pontos (nós dois)
    pts = [(cx - R * 1.25 + j * R * 0.1, cy + R * 0.95 - math.sin(j / 25 * math.pi) * R * 1.9) for j in range(26)]
    for j in range(0, 25, 2): d.line([pts[j], pts[j + 1]], fill=(244, 233, 220), width=int(S * 0.018))
    for (x, y) in (pts[0], pts[-1]):
        r = S * 0.035; d.ellipse([x - r, y - r, x + r, y + r], fill=(62, 199, 184), outline=(244, 233, 220), width=int(S * 0.01))
    return im.resize((tam, tam), Image.LANCZOS)

def main():
    if DIST.exists(): shutil.rmtree(DIST)
    DIST.mkdir()
    for n in ["index.html", "app.js", "dados.js", "estilo.css", "sw.js", "manifest.webmanifest"]:
        t = (AQUI / n).read_text(encoding="utf-8").replace("__V__", V).replace("__PUBLISHABLE_KEY__", CHAVE)
        (DIST / n).write_text(t, encoding="utf-8")
    shutil.copytree(AQUI / "vendor", DIST / "vendor")
    for t, nome, m in [(180, "icone-180.png", 0), (192, "icone-192.png", 0), (512, "icone-512.png", 0), (512, "icone-mask-512.png", 0.08), (32, "favicon-32.png", -0.06)]:
        icone(t, m).save(DIST / nome)
    (DIST / ".nojekyll").write_text("")
    print("pronto", V)

if __name__ == "__main__":
    main()
