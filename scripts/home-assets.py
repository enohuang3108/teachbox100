#!/usr/bin/env python3
# /// script
# dependencies = ["fonttools", "brotli", "pillow"]
# ///
"""產生首頁專用的小檔（public/fonts/home/open.woff2，其他都在 components/home/generated/）：

  hero.woff2           捲動前看得到的字，preload。要小：Chrome 等預載的字型到了才第一次上畫面
  open.woff2           四座島的文字與 3D 裡的字
  home-text.woff2      首頁其餘的字
  home-text.css        兩個檔的 @font-face。沒收進來的字會自動用完整字型
  open-font.ts         hero.woff2 的網址，HomeStage 拿去 preload
  monopoly-atlas.webp  大富翁那座島用到的 25 張圖，拼成一張

改了首頁、首頁彈窗、單元標題或四站標語的文字，或棋盤上的圖，就重跑一次：

  uv run scripts/home-assets.py
"""
import hashlib
import re
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables import otTables
from fontTools.varLib import instancer
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "components/home/generated"
PUBLIC = ROOT / "public/fonts/home"
FONT = ROOT / "node_modules/@fontsource-variable/chiron-goround-tc"
# 首頁畫面上的字來自這些檔案。漏列也不會壞，只是那個字要多抓一片完整字型（e2e/home.spec.ts 會擋）
TEXT_SOURCES = [
    "app/page.tsx",
    "components/home/HomePage.tsx",
    "app/home.config.ts",
    "components/home/stage.ts",
    "components/home/HomeStage.tsx",
    "components/home/HomeCatalog.tsx",
    "components/home/FindToolsLink.tsx",
    "components/home/RenamedNotice.tsx",
    "components/home/theme.ts",
    "components/home/islands/scene.js",
    "components/home/islands/models.js",
    "components/molecules/AppChrome.tsx",
    "components/molecules/AccountMenu.tsx",
    "components/molecules/AccountDialogs.tsx",
    "components/molecules/OpenShareLinkButton.tsx",
    "components/atoms/FeedbackButton.tsx",
    "components/atoms/OfflineGuideDialog.tsx",
    "components/atoms/shadcn/dialog.tsx",
]


# 捲動前看得到的字（HomeStage 的開場、AppChrome 的按鈕）。漏了會晚一點出現
HERO_TEXT = "教學箱子遊戲開始，知識留下。城堡戰、全線通車、教學大富翁⋯⋯投影到教室前面，全班一起玩。完全免費。使用分享連結使用回饋回饋春天夏天秋天冬天找教具支持專案我的教材"
# 四座島一捲到就看得到的字。漏了也只是改由 home-text.woff2 補上，晚一點出現
OPEN_TEXT = (
    "遊戲開始，知識留下使用分享連結使用回饋春天夏天秋天冬天峽谷午夜找教具城堡戰全線通車教學大富翁抽籤"
    "答對就開砲，打垮對方的城堡火車開過來了，快鋪鐵軌！最多 20 人同樂的教學大富翁轉盤、扭蛋機、一番賞、爬格子、骰子，五種抽法"
)


def chars(text):
    text = re.sub(r"/\*.*?\*/|(?<!:)//[^\n]*", "", text, flags=re.S)  # 註解不會出現在畫面上
    return {ord(c) for c in text if ord(c) > 126} | set(range(32, 127))


def unit_names():
    """單元說明（intro、guide）很長，首頁的目錄只顯示標題；四站的標語在 OPEN_TEXT"""
    found = re.findall(r'\btitle:\s*"(.*?)"', (ROOT / "app/pages.config.ts").read_text())
    assert len(found) > 20, "pages.config.ts 的寫法變了，抓不到標題"
    return "".join(found)


def unicode_range(css):
    for part in css.split(","):
        lo, _, hi = part.strip()[2:].partition("-")
        yield int(lo, 16), int(hi or lo, 16)


def halt_lookups(piece):
    gpos = piece["GPOS"].table if "GPOS" in piece else None
    if not gpos or not gpos.FeatureList:
        return []
    used = {i for r in gpos.FeatureList.FeatureRecord if r.FeatureTag == "halt" for i in r.Feature.LookupListIndex}
    return [gpos.LookupList.Lookup[i] for i in sorted(used)]


def add_halt(base, lookups):
    """半形標點（halt）也要帶過來，瀏覽器靠它把「」，這種連續標點擠緊"""
    gpos = base["GPOS"].table
    assert not halt_lookups(base), "英數那片自己也有 halt，要改成合併"
    record = otTables.FeatureRecord()
    record.FeatureTag, record.Feature = "halt", otTables.Feature()
    record.Feature.FeatureParams = None
    start = len(gpos.LookupList.Lookup)
    record.Feature.LookupListIndex = list(range(start, start + len(lookups)))
    gpos.LookupList.Lookup += lookups
    gpos.FeatureList.FeatureRecord.insert(0, record)  # 規格要照字母排，halt 在 kern 前面
    for script in (r.Script for r in gpos.ScriptList.ScriptRecord):
        for lang in [script.DefaultLangSys, *(r.LangSys for r in script.LangSysRecord)]:
            if lang:
                lang.FeatureIndex = [0, *(i + 1 for i in lang.FeatureIndex)]


def font(need, out):
    """完整字型分成一百多片，每片取需要的字，再全部併進有英數標點的那一片"""
    need, pieces = set(need), []
    faces = re.findall(r"@font-face \{.*?\}", (FONT / "index.css").read_text(), re.S)
    for face in reversed(faces):  # 範圍重疊時後面宣告的優先，跟瀏覽器一樣
        ranges = list(unicode_range(re.search(r"unicode-range: (.*?);", face)[1]))
        path = FONT / re.search(r"url\(\./(.*?)\)", face)[1]
        wanted = {c for c in need if any(lo <= c <= hi for lo, hi in ranges)}
        if not wanted:
            continue
        piece = TTFont(path)
        wanted &= set(piece.getBestCmap())
        if not wanted:
            continue
        options = subset.Options(drop_tables=["HVAR", "VVAR", "vhea", "vmtx", "BASE", "STAT"], layout_features=["kern", "liga", "ccmp", "locl", "halt"])
        sub = subset.Subsetter(options)
        sub.populate(unicodes=wanted)
        sub.subset(piece)
        need -= wanted
        pieces.append(piece)

    pieces.sort(key=lambda p: ord("A") not in p.getBestCmap())
    base, cmap = pieces[0], dict(pieces[0].getBestCmap())
    halt = []
    glyf, gvar, hmtx = base["glyf"], base["gvar"], base["hmtx"]
    for n, piece in enumerate(pieces[1:]):
        assert piece["fvar"].axes[0].maxValue == base["fvar"].axes[0].maxValue
        assert piece["head"].unitsPerEm == base["head"].unitsPerEm
        new = {g: f"p{n}.{i}" for i, g in enumerate(piece.getGlyphOrder())}
        for old, name in new.items():
            glyph = piece["glyf"][old]
            if glyph.isComposite():
                for part in glyph.components:
                    part.glyphName = new[part.glyphName]
            glyf[name] = glyph
            hmtx[name] = piece["hmtx"][old]
            gvar.variations[name] = piece["gvar"].variations.get(old, [])
        for lookup in halt_lookups(piece):
            for table in lookup.SubTable:
                coverage = getattr(table, "ExtSubTable", table).Coverage
                coverage.glyphs = [new[g] for g in coverage.glyphs]
            halt.append(lookup)
        cmap |= {c: new[g] for c, g in piece.getBestCmap().items()}
    base.setGlyphOrder(glyf.glyphOrder)
    add_halt(base, halt)
    for table in base["cmap"].tables:
        table.cmap = {c: g for c, g in cmap.items() if c <= 0xFFFF or table.format == 12}
    instancer.instantiateVariableFont(base, {"wght": (400, 900)}, inplace=True)  # 首頁沒有用到比 400 細的字
    base.flavor = "woff2"
    base.save(out)
    print(f"{out.name} {len(cmap)} 字、{out.stat().st_size // 1024} KB；字型裡沒有的字元：{''.join(map(chr, sorted(need)))!r}")
    return set(cmap)


def face(family, url, codes=None):
    limit = f"  unicode-range: {','.join(f'U+{c:X}' for c in sorted(codes))};\n" if codes else ""
    return (
        f'@font-face {{\n  font-family: "{family}";\n  src: url("{url}") format("woff2-variations");\n'
        f"  font-weight: 200 900;\n  font-style: normal;\n  font-display: swap;\n{limit}}}\n"
    )


def fonts():
    glyphs = re.search(r'GLYPHS = "(.*?)"', (ROOT / "components/home/islands/scene.js").read_text())[1]
    hero = font(chars(HERO_TEXT), PUBLIC / "hero.woff2")
    # 留一個 A，合併才找得到英數那片當底
    opening = font((chars((ROOT / "components/home/stage.ts").read_text()) | chars(OPEN_TEXT + glyphs)) - hero | {ord("A")}, PUBLIC / "open.woff2") - hero
    topics = " ".join(re.findall(r'^    name: "(.*?)"', (ROOT / "lib/topics.ts").read_text(), re.M))  # 教具格子下面的主題頁連結
    everything = chars(unit_names() + topics) | chars("".join((ROOT / f).read_text() for f in TEXT_SOURCES))
    rest = font((everything - opening - hero) | {ord("A")}, OUT / "home-text.woff2") - opening - hero

    # service worker 對 /fonts/ 是存過就不再問，內容變了網址一定要跟著變
    url, hero_url = (f"/fonts/home/{f}?v={hashlib.md5((PUBLIC / f).read_bytes()).hexdigest()[:8]}" for f in ("open.woff2", "hero.woff2"))
    (OUT / "open-font.ts").write_text(f'// scripts/home-assets.py 產生，不要手改\nexport const HERO_FONT = "{hero_url}";\n')
    name = "TeachBox Text"
    (OUT / "home-text.css").write_text(
        "/* scripts/home-assets.py 產生，不要手改。\n"
        "   DOM 的字先用這兩個小檔（TeachBox Text），沒有的字才落到完整字型（styles/globals.css 的 --font-sans） */\n"
        + face(name, "./home-text.woff2", rest)
        + face(name, url, opening)
        + face(name, hero_url, hero)
        + "/* 給 3D 貼圖用：document.fonts.load 會把同名字型裡範圍有重疊的檔全部抓下來，所以要另外取名 */\n"
        + face("TeachBox Home", url, opening)
        + face("TeachBox Home", hero_url, hero)
    )


def atlas():
    """順序與格子大小讀 models.js 的 ATLAS，兩邊不會對不上"""
    js = (ROOT / "components/home/islands/models.js").read_text()
    cols, cell = (int(re.search(rf"{name} = (\d+)", js)[1]) for name in ("ATLAS_COLS", "ATLAS_CELL"))
    files = re.search(r"const ATLAS = `(.*?)`", js, re.S)[1].split()
    sheet = Image.new("RGBA", (cols * cell, -(-len(files) // cols) * cell))
    for i, name in enumerate(files):
        pic = Image.open(ROOT / f"public/images/monopoly/{name}.webp").convert("RGBA")
        sheet.paste(pic.resize((cell, cell), Image.LANCZOS), (i % cols * cell, i // cols * cell))
    sheet.save(OUT / "monopoly-atlas.webp", quality=74, method=6)
    print(f"合圖 {len(files)} 張、{(OUT / 'monopoly-atlas.webp').stat().st_size // 1024} KB")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    PUBLIC.mkdir(parents=True, exist_ok=True)
    fonts()
    atlas()
