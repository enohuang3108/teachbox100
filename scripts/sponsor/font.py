#!/usr/bin/env python3
# /// script
# dependencies = ["fonttools", "brotli", "pillow"]
# ///
"""產生贊助頁與感謝頁專用的小字型：畫面上固定的字都在裡面，字型到之前文字先空著，不會先畫系統字再跳成圓體。
贊助者自己取的名字不在裡面，照舊用完整字型。改了這兩頁或頂列的文字就重跑：

  uv run scripts/sponsor/font.py
"""
import hashlib
import importlib.util
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
FONT = ROOT / "public/fonts/unit/sponsor.woff2"  # 這個資料夾的檔案網址帶內容的 hash、永久快取（next.config.js）

spec = importlib.util.spec_from_file_location("home_assets", ROOT / "scripts/home-assets.py")
home = importlib.util.module_from_spec(spec)
spec.loader.exec_module(home)

SOURCES = ["app/sponsor/**/*.tsx", "components/sponsor/*.tsx", "lib/sponsor.ts", "components/molecules/AppChrome.tsx", "components/molecules/OpenShareLinkButton.tsx", "components/atoms/FeedbackButton.tsx"]


def main():
    text = "".join(chr(c) for c in range(32, 127))
    for pattern in SOURCES:
        for path in sorted(ROOT.glob(pattern)):
            # 註解不會出現在畫面上
            text += re.sub(r"/\*.*?\*/|(?<!:)//[^\n]*", "", path.read_text(), flags=re.S)
    codes = home.font(home.chars(text), FONT)
    url = f"/fonts/unit/sponsor.woff2?v={hashlib.md5(FONT.read_bytes()).hexdigest()[:8]}"
    css = home.face("TeachBox Text", url, codes).replace("font-display: swap", "font-display: block")
    (ROOT / "components/sponsor/generated/font.css").write_text("/* scripts/sponsor/font.py 產生，不要手改 */\n" + css)
    print(f"{len(codes)} 個字，{FONT.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
