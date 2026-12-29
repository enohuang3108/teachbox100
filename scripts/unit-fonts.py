#!/usr/bin/env python3
# /// script
# dependencies = ["fonttools", "brotli", "pillow"]
# ///
"""產生單元頁（首頁以外）用的小字型：

  public/fonts/unit/first.woff2           每個單元一打開就看得到的字（scripts/fonts/first-view.txt），font-display: block、不 preload
  components/templates/generated/unit-text.woff2   其餘介面、說明與示範題庫的字
  components/templates/generated/unit-text.css     兩個檔的 @font-face
  components/templates/generated/unit-font.ts      首屏字型的網址

完整字型（@fontsource-variable/chiron-goround-tc）一頁要抓 13–17 片、2–3.5 MB，在學校電子白板的網路上
跟遊戲的程式搶頻寬，字還會先用系統字再跳成圓體。這兩個檔另外取名 TeachBox Text，排在完整字型前面：
範圍內的字用小檔，老師自訂題目裡的其他字照舊用完整字型。

改了單元頁的介面文字、說明（lib/seo-content.ts）或示範題庫就重跑：

  node scripts/fonts/collect-first-view.mjs <dev server 的 port>   # 首屏的字有變才要
  uv run scripts/unit-fonts.py
"""
import hashlib
import importlib.util
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "components/templates/generated"
PUBLIC = ROOT / "public/fonts/unit"

# 字型切片、合併的做法跟首頁一樣，直接借 home-assets.py 的
spec = importlib.util.spec_from_file_location("home_assets", ROOT / "scripts/home-assets.py")
home = importlib.util.module_from_spec(spec)
spec.loader.exec_module(home)

# 單元頁畫面上的字來自這些地方。首頁的檔案、測試、stories、OG 圖、sitemap 不算
SOURCES = ["app/**/*.ts", "app/**/*.tsx", "components/**/*.ts", "components/**/*.tsx", "components/**/*.js", "lib/**/*.ts"]
SKIP = ("lib/curriculum-banks", "components/home/", "app/page.tsx", "app/home.config.ts", "opengraph-image", "app/sitemap", "app/llms", "app/sentry", "preview-", "/generated/")


def source_text():
    # 官方題庫的名稱列在共享題庫裡
    yield " ".join(bank["title"] for bank in json.loads((ROOT / "content/banks/catalog.json").read_text())["banks"])
    # 首頁資料夾裡只有主題的名稱會出現在設定頁
    yield (ROOT / "components/home/theme-key.ts").read_text()
    for pattern in SOURCES:
        for path in sorted(ROOT.glob(pattern)):
            name = str(path.relative_to(ROOT))
            if any(skip in name for skip in SKIP) or ".test." in name or ".stories." in name:
                continue
            # JSX 的 {/* 註解 */} 也不會出現在畫面上
            yield re.sub(r"\{/\*.*?\*/\}", "", path.read_text(), flags=re.S)


def face_block(family, url, codes):
    """首屏那檔用 block：字型到之前文字空著，到了直接出現圓體，不會先畫系統字再跳（不 preload，見 UnitFont.tsx）"""
    return home.face(family, url, codes).replace("font-display: swap", "font-display: block")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    PUBLIC.mkdir(parents=True, exist_ok=True)
    first_text = (ROOT / "scripts/fonts/first-view.txt").read_text()
    first = home.font(home.chars(first_text), PUBLIC / "first.woff2")
    everything = home.chars("".join(source_text()))
    # 留一個 A，合併才找得到英數那片當底
    rest = home.font((everything - first) | {ord("A")}, OUT / "unit-text.woff2") - first

    # service worker 對 /fonts/ 是存過就不再問，內容變了網址一定要跟著變
    url = f"/fonts/unit/first.woff2?v={hashlib.md5((PUBLIC / 'first.woff2').read_bytes()).hexdigest()[:8]}"
    covered = "".join(chr(c) for c in sorted(first | rest) if c > 126)
    (OUT / "unit-font.ts").write_text(
        "// scripts/unit-fonts.py 產生，不要手改\n"
        f'export const UNIT_FIRST_FONT = "{url}";\n'
        "/** 兩個小字型收了哪些字（英數標點以外）；3D 畫布只替這以外的字載完整字型（lib/canvas-font.ts） */\n"
        f'export const UNIT_CHARS = "{covered}";\n'
    )
    name = "TeachBox Text"
    (OUT / "unit-text.css").write_text(
        "/* scripts/unit-fonts.py 產生，不要手改。\n"
        "   DOM 的字先用這兩個小檔（TeachBox Text），沒有的字才落到完整字型（styles/globals.css 的 --font-sans） */\n"
        + home.face(name, "./unit-text.woff2", rest)
        + face_block(name, url, first)
        + "/* 給 3D 畫布用：document.fonts.load 會把同名字型裡範圍有重疊的檔全部抓下來（包括完整字型的大切片），所以要另外取名 */\n"
        + home.face("TeachBox Unit", "./unit-text.woff2", rest)
        + face_block("TeachBox Unit", url, first)
    )


if __name__ == "__main__":
    main()
