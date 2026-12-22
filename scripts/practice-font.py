#!/usr/bin/env python3
# /// script
# dependencies = ["fonttools", "brotli", "pillow"]
# ///
"""教學單元的 3D 裡寫的字（價格牌、鐘面、木牌…）用的小字型：public/fonts/unit/scene.woff2，只有 900 一種粗細。

字的清單在 components/practice-lite/canvas-font.ts 的 SCENE_TEXT，改了就重跑：

  uv run scripts/practice-font.py
"""
import hashlib
import importlib.util
import re
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public/fonts/unit/scene.woff2"

spec = importlib.util.spec_from_file_location("home_assets", ROOT / "scripts/home-assets.py")
home = importlib.util.module_from_spec(spec)
spec.loader.exec_module(home)

text = re.search(r'SCENE_TEXT = "(.*?)"', (ROOT / "components/practice-lite/canvas-font.ts").read_text())[1]
# 留一個 A，合併才找得到英數那片當底
missing = set(map(ord, text)) - home.font({ord(c) for c in text} | {ord("A")}, OUT)
assert not missing, f"字型裡沒有：{''.join(map(chr, missing))}"
font = TTFont(OUT)
instancer.instantiateVariableFont(font, {"wght": 900}, inplace=True)
font.flavor = "woff2"
font.save(OUT)
# service worker 對 /fonts/ 是存過就不再問，內容變了網址一定要跟著變
generated = ROOT / "components/practice-lite/generated"
generated.mkdir(exist_ok=True)
url = f"/fonts/unit/scene.woff2?v={hashlib.md5(OUT.read_bytes()).hexdigest()[:8]}"
(generated / "font.ts").write_text(f'// scripts/practice-font.py 產生，不要手改\nexport const SCENE_FONT = "{url}";\n')
print(f"{OUT.name} {len(text)} 字、{OUT.stat().st_size / 1024:.1f} KB")
