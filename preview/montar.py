#!/usr/bin/env python3
"""Monta o preview (artifact) a partir de docs/: troca o banco por dados de demonstração e põe uma faixa 'preview'."""
import pathlib, shutil
R = pathlib.Path(__file__).resolve().parent; D = R.parent / "docs"; S = R / "site"
if S.exists(): shutil.rmtree(S)
shutil.copytree(D, S)
import json, subprocess
B = "https://fygpyjdbigrndpeyolwi.supabase.co"
get = lambda q: json.loads(subprocess.run(["curl", "-s", B + "/rest/v1/" + q], capture_output=True, text=True).stdout)
vs = get("viagens?select=*&order=inicio")
for v in vs:  # no preview a foto vem do arquivo local (a do banco é protegida)
    for k in ("foto", "foto_casal"):
        if v["dados"].get(k, {}).get("caminho", "").endswith("fundo-casal.jpg"): v["dados"][k] = {"url": "fundo-casal.jpg"}
for v in vs:  # capas remotas não carregam dentro do preview: baixa e serve como arquivo
    c = v["dados"].get("capa") or {}
    if c.get("url", "").startswith("https://"):
        nome = "capa-" + v["id"][:8] + ".jpg"
        subprocess.run(["curl", "-s", "-L", "-o", str(S / nome), c["url"]])
        v["dados"]["capa"] = {**c, "url": nome}
dados = {"viagens": vs, "membros": [], "convites": [], "itens": get("itens?select=*")}
(S / "vendor" / "supabase.js").write_text("window.__DADOS__=" + json.dumps(dados, ensure_ascii=False) + ";\n" + (R / "demo.js").read_text(encoding="utf-8"), encoding="utf-8")
foto = R / "fundo-casal.jpg"
if foto.exists(): shutil.copy(foto, S / "fundo-casal.jpg")
h = (S / "index.html").read_text(encoding="utf-8")
h = h.replace("<body>", '<body>\n<div style="position:fixed;z-index:99;left:50%;transform:translateX(-50%);bottom:calc(70px + env(safe-area-inset-bottom));background:#ffd84d;color:#1a1205;font:600 12px Inter,sans-serif;padding:3px 10px;border-radius:999px;pointer-events:none">Preview · cópia dos dados reais (nada aqui é salvo)</div>', 1)
(S / "index.html").write_text(h, encoding="utf-8")
print("preview pronto em", S)
