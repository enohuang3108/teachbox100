"""compare.mjs 拍的兩個資料夾左右拼成一張，印出像素差（0–255，取三色最大）。

  python3 scripts/launcher/compare.py <three.js 版> <自己的引擎> <輸出> [只比哪些開頭...]

另外把每 12 張拼成一頁 sheet-N.jpg，一次看完；數字小不代表一樣，拼圖還是要打開看。
"""
import glob
import os
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image

a, b, out, *only = sys.argv[1:]
os.makedirs(out, exist_ok=True)


def one(path):
    name = os.path.basename(path)
    if not os.path.exists(f"{b}/{name}"):
        return f"缺 {name}", None
    left, right = (Image.open(p).convert("RGB") for p in (path, f"{b}/{name}"))
    if left.size != right.size:
        return f"大小不同 {name} {left.size} {right.size}", None
    d = np.abs(np.asarray(left).astype(np.int16) - np.asarray(right).astype(np.int16)).max(2)
    pair = Image.new("RGB", (left.width * 2 + 8, left.height), "red")
    pair.paste(left, (0, 0))
    pair.paste(right, (left.width + 8, 0))
    target = f"{out}/{name[:-4]}.jpg"
    pair.save(target, quality=88)
    return f"{name:28s} 平均 {d.mean():6.3f}  >8: {100 * (d > 8).mean():6.3f}%  >32: {100 * (d > 32).mean():6.3f}%", target


paths = [p for p in sorted(glob.glob(f"{a}/*.png")) if not only or os.path.basename(p).startswith(tuple(only))]
with ThreadPoolExecutor(6) as pool:
    results = list(pool.map(one, paths))
for text, _ in results:
    print(text)
pairs = [p for _, p in results if p]
for n in range(0, len(pairs), 12):
    images = [Image.open(p) for p in pairs[n : n + 12]]
    images = [i.resize((950, round(i.height * 950 / i.width))) for i in images]
    row = max(i.height for i in images) + 8
    sheet = Image.new("RGB", (1908, row * ((len(images) + 1) // 2)), "white")
    for k, i in enumerate(images):
        sheet.paste(i, ((k % 2) * 958, k // 2 * row))
    sheet.save(f"{out}/sheet-{n // 12 + 1}.jpg", quality=85)
