#!/usr/bin/env python3
"""Monta o preview (artifact) a partir de docs/: troca o banco por dados de demonstração e põe uma faixa 'preview'."""
import pathlib, shutil
R = pathlib.Path(__file__).resolve().parent; D = R.parent / "docs"; S = R / "site"
if S.exists(): shutil.rmtree(S)
shutil.copytree(D, S)
shutil.copy(R / "demo.js", S / "vendor" / "supabase.js")
foto = R / "fundo-casal.jpg"
if foto.exists(): shutil.copy(foto, S / "fundo-casal.jpg")
h = (S / "index.html").read_text(encoding="utf-8")
h = h.replace("<body>", '<body>\n<div style="position:fixed;z-index:99;left:50%;transform:translateX(-50%);bottom:calc(70px + env(safe-area-inset-bottom));background:#ffd84d;color:#1a1205;font:600 12px Inter,sans-serif;padding:3px 10px;border-radius:999px;pointer-events:none">Preview · dados de exemplo</div>', 1)
(S / "index.html").write_text(h, encoding="utf-8")
print("preview pronto em", S)
