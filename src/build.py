#!/usr/bin/env python3
"""Monta o app Nós no Mundo em dist/ (versão, chave pública e ícones)."""
import math, pathlib, shutil, time
from PIL import Image, ImageDraw, ImageFont
AQUI = pathlib.Path(__file__).resolve().parent
DIST = AQUI.parent / "docs"
V = time.strftime("%Y%m%d%H%M%S")
CHAVE = (AQUI / "chave_publica.txt").read_text().strip() if (AQUI / "chave_publica.txt").exists() else "__PUBLISHABLE_KEY__"

def icones():
    """Gera os ícones a partir do logo.svg (renderizado no Chromium)."""
    import subprocess, json
    tarefas = [(180, "icone-180.png", 0), (192, "icone-192.png", 0), (512, "icone-512.png", 0), (512, "icone-mask-512.png", 0.12), (32, "favicon-32.png", 0)]
    js = """
const {chromium}=require('playwright');const fs=require('fs');const t=JSON.parse(process.argv[1]);
(async()=>{const b=await chromium.launch();const p=await b.newPage();const svg=fs.readFileSync(process.argv[2],'utf8');
for(const [tam,nome,m] of t){await p.setViewportSize({width:tam,height:tam});
await p.setContent(`<body style="margin:0;background:#000"><div style="width:${tam}px;height:${tam}px;display:grid;place-items:center">
<img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" style="width:${Math.round(tam*(1-2*m))}px;height:${Math.round(tam*(1-2*m))}px"></div></body>`);
await p.screenshot({path:process.argv[3]+'/'+nome});}await b.close()})();"""
    subprocess.run(["node", "-e", js, json.dumps(tarefas), str(AQUI / "logo.svg"), str(DIST)], check=True)

def main():
    if DIST.exists(): shutil.rmtree(DIST)
    DIST.mkdir()
    for n in ["index.html", "app.js", "dados.js", "estilo.css", "sw.js", "manifest.webmanifest"]:
        t = (AQUI / n).read_text(encoding="utf-8").replace("__V__", V).replace("__PUBLISHABLE_KEY__", CHAVE)
        (DIST / n).write_text(t, encoding="utf-8")
    shutil.copytree(AQUI / "vendor", DIST / "vendor")
    shutil.copy(AQUI / "logo.svg", DIST / "logo.svg")
    icones()
    (DIST / ".nojekyll").write_text("")
    print("pronto", V)

if __name__ == "__main__":
    main()
