#!/usr/bin/env python3
"""把 API 生的部件圖切成皮影偶的零件，算出每片在全身圖裡的位置。

用法：python3 scripts/quest-art/build.py <資料夾> [--hat] [--fit-body] [--draw-blink] [--face-at=水平,垂直,寬] [--eyes=細,開]
資料夾裡要有：
  base.png   全身圖（<角色>/base.txt 的 prompt，透明底）
  parts.png  部件圖（<角色>/parts.txt 的 prompt，用 base.png 當參考圖）
              由左到右：身體、（--hat 時）帽子、張眼的頭或臉、閉眼的頭或臉
輸出到同一個資料夾：
  body.png、open.png、closed.png（closed 跟 open 同尺寸，只換眼睛那一塊，眨眼才不會整顆頭跳一下）
  layout.js（window.LAYOUT：每片在全身圖座標裡的 x、y、寬、高）
--hat：部件圖多一片帽子（史萊姆的鍋子），存成 hat.png，身體壓扁時它不跟著變形。
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from scipy import ndimage


def flat(img):
    """透明底壓到白底，給比對用"""
    a = img[:, :, 3:4] / 255.0
    return cv2.cvtColor((img[:, :, :3] * a + 255 * (1 - a)).astype(np.uint8), cv2.COLOR_BGR2GRAY)


def pieces(sheet, count):
    """部件圖切成 count 組：先把遮罩膨脹，臉上分開的眉毛、眼睛、嘴巴才會併成同一組"""
    mask = sheet[:, :, 3] > 20
    grown = ndimage.binary_dilation(mask, iterations=14)
    labels, count = ndimage.label(grown)
    sizes = ndimage.sum(mask, labels, range(1, count + 1))
    keep = np.argsort(sizes)[::-1][:count] + 1
    out = []
    for label in keep:
        ys, xs = np.where((labels == label) & mask)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        piece = sheet[y0:y1, x0:x1].copy()
        piece[~((labels[y0:y1, x0:x1] == label) & mask[y0:y1, x0:x1])] = 0
        out.append((x0, piece))
    return [p for _, p in sorted(out, key=lambda item: item[0])]


def locate(base, piece):
    """在全身圖裡找這片的位置與縮放（部件圖通常比全身圖小一到兩倍）：先粗找再細找"""
    target = flat(base)

    def search(scales):
        best = None
        for scale in scales:
            resized = cv2.resize(piece, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
            if resized.shape[0] > target.shape[0] or resized.shape[1] > target.shape[1]:
                continue
            mask = (resized[:, :, 3] > 128).astype(np.uint8) * 255
            score = cv2.matchTemplate(target, flat(resized), cv2.TM_CCORR_NORMED, mask=mask)
            _, value, _, loc = cv2.minMaxLoc(score)
            if best is None or value > best[0]:
                best = (value, float(scale), loc)
        return best

    rough = search(np.arange(0.8, 2.8, 0.06))
    return search(np.arange(rough[1] - 0.06, rough[1] + 0.06, 0.01))


def blink_patch(open_, closed):
    """閉眼那片先對齊張眼那片，再只把差最多的那一塊（眼睛）貼到張眼的圖上"""
    pad = 40
    canvas = cv2.copyMakeBorder(closed, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=0)
    score = cv2.matchTemplate(flat(canvas), flat(open_), cv2.TM_SQDIFF)
    _, _, (dx, dy), _ = cv2.minMaxLoc(score)
    h, w = open_.shape[:2]
    aligned = canvas[dy : dy + h, dx : dx + w]
    if aligned.shape[:2] != (h, w):
        aligned = cv2.resize(aligned, (w, h))
    diff = np.abs(open_.astype(int) - aligned.astype(int)).max(axis=2) > 60
    diff = ndimage.binary_opening(diff, iterations=2)
    labels, count = ndimage.label(ndimage.binary_dilation(diff, iterations=8))
    sizes = ndimage.sum(diff, labels, range(1, count + 1))
    # 兩隻眼睛可能分成兩塊：取最大的兩塊
    result = open_.copy()
    for label in np.argsort(sizes)[::-1][:2] + 1:
        ys, xs = np.where(labels == label)
        y0, y1, x0, x1 = max(0, ys.min() - 4), ys.max() + 5, max(0, xs.min() - 4), xs.max() + 5
        result[y0:y1, x0:x1] = aligned[y0:y1, x0:x1]
    return result


def draw_blink(open_):
    """臉是透明底上的眉毛、眼睛、嘴巴（史萊姆）：API 畫的閉眼常常少一隻，改成自己畫。
    眉毛（彩度高的那條）下緣以下、最靠近眉毛的兩塊深色就是眼睛：擦掉，在眼睛下半畫一條弧線"""
    hsv = cv2.cvtColor(open_[:, :, :3], cv2.COLOR_BGR2HSV)
    solid = open_[:, :, 3] > 128
    brow = (hsv[:, :, 0] > 80) & (hsv[:, :, 0] < 115) & (hsv[:, :, 1] > 90) & (hsv[:, :, 2] > 90) & solid
    dark = (hsv[:, :, 2] < 90) & solid
    rows = np.where(brow.any(axis=1))[0]
    if not len(rows):
        return draw_blink_round(open_)
    line = rows.max() + 1  # 眉毛下緣
    # 眉毛底下那條深色外框也算眉毛，往下多讓一點
    edge = line + max(4, int(open_.shape[0] * 0.03))
    below = dark.copy()
    below[:edge] = False
    labels, count = ndimage.label(below)
    boxes = ndimage.find_objects(labels)
    # 眼睛：頂端最靠近眉毛、又不是橫跨整張臉的細線（嘴巴）
    eyes = sorted(
        (i + 1 for i, b in enumerate(boxes) if (b[1].stop - b[1].start) < open_.shape[1] * 0.3),
        key=lambda i: boxes[i - 1][0].start,
    )[:2]
    result = open_.copy()
    thickness = max(3, int(open_.shape[0] * 0.025))
    # 眉毛下緣那條深色外框有多粗：量沒有眼睛的那些欄，取中位數
    eye_cols = set()
    for i in eyes:
        eye_cols.update(range(boxes[i - 1][1].start - 6, boxes[i - 1][1].stop + 6))
    runs = []
    for x in range(open_.shape[1]):
        teal = np.where(brow[:, x])[0]
        if x in eye_cols or not len(teal):
            continue
        y = teal.max() + 1
        start = y
        while y < open_.shape[0] and dark[y, x]:
            y += 1
        if y > start:
            runs.append(y - start)
    underline = int(np.median(runs)) + 2 if runs else thickness
    for i in eyes:
        b = boxes[i - 1]
        # 每一欄從眉毛下緣那條深色外框底下開始，往下到眼睛底部全部擦掉（含反鋸齒的邊）
        for x in range(max(0, b[1].start - 6), min(open_.shape[1], b[1].stop + 6)):
            teal = np.where(brow[:, x])[0]
            y = (teal.max() + 1 if len(teal) else 0) + underline
            result[y : b[0].stop + 3, x] = 0
        cx, cy = (b[1].start + b[1].stop) // 2, (b[0].start + b[0].stop) // 2
        rx, ry = (b[1].stop - b[1].start) // 2, max(2, (b[0].stop - b[0].start) // 4)
        cv2.ellipse(result, (cx, cy), (rx, ry), 0, 10, 170, (40, 20, 50, 255), thickness, cv2.LINE_AA)
    return result


def draw_blink_round(open_):
    """沒有眉毛的圓眼睛：最上面的兩塊（眼白、眼珠、反光併成一塊）就是眼睛，整塊擦掉，在眼睛中線畫一條往下彎的弧"""
    solid = open_[:, :, 3] > 40
    labels, count = ndimage.label(ndimage.binary_closing(solid, iterations=3))
    boxes = ndimage.find_objects(labels)
    eyes = sorted(range(1, count + 1), key=lambda i: boxes[i - 1][0].start)[:2]
    result = open_.copy()
    thickness = max(3, int(open_.shape[0] * 0.03))
    for i in eyes:
        b = boxes[i - 1]
        result[ndimage.binary_dilation(labels == i, iterations=2)] = 0
        cx, cy = (b[1].start + b[1].stop) // 2, (b[0].start + b[0].stop) // 2
        rx, ry = (b[1].stop - b[1].start) // 2 - thickness, max(3, (b[0].stop - b[0].start) // 5)
        cv2.ellipse(result, (cx, cy), (rx, ry), 0, 10, 170, (40, 20, 50, 255), thickness, cv2.LINE_AA)
    return result


def split_two(piece):
    """透明底上的兩隻眼睛（或兩條閉眼弧線）：取最大的兩塊，由左到右"""
    labels, count = ndimage.label(piece[:, :, 3] > 20)
    sizes = ndimage.sum(piece[:, :, 3] > 20, labels, range(1, count + 1))
    keep = sorted((np.argsort(sizes)[::-1][:2] + 1), key=lambda i: ndimage.find_objects(labels)[i - 1][1].start)
    out = []
    for i in keep:
        b = ndimage.find_objects(labels)[i - 1]
        crop = piece[b].copy()
        crop[labels[b] != i] = 0
        out.append((crop, (b[1].start + b[1].stop) / 2, (b[0].start + b[0].stop) / 2))
    return out


def adjust_eyes(open_, closed, thin, gap):
    """眼睛變細（寬度乘 thin）、兩眼拉開（每隻往外移 gap×臉寬的一半）。閉眼的弧線跟著擺到新的眼睛中心，
    寬度縮成跟原本眼睛差不多，兩片輸出同一張畫布，layout 共用同一個框"""
    eyes = split_two(open_)
    arcs = split_two(closed)
    h, w = open_.shape[:2]
    pad = int(w * gap) + 4
    W, H = w + pad * 2, h + 8
    out_open = np.zeros((H, W, 4), np.uint8)
    out_closed = np.zeros((H, W, 4), np.uint8)

    def paste(canvas, img, cx, cy):
        y0, x0 = int(round(cy - img.shape[0] / 2)), int(round(cx - img.shape[1] / 2))
        region = canvas[y0 : y0 + img.shape[0], x0 : x0 + img.shape[1]]
        mask = img[:, :, 3:4] / 255.0
        region[:] = (img * mask + region * (1 - mask)).astype(np.uint8)

    for side, ((eye, ex, ey), (arc, _, _)) in enumerate(zip(eyes, arcs)):
        direction = -1 if side == 0 else 1
        cx, cy = pad + ex + direction * w * gap / 2, 4 + ey
        # 只縮寬度會把上下的半圓壓扁：改成等比例縮小，再把中間那一列往上下拉長回原本的高度
        # （膠囊兩側是直線，中間拉長不會變形，上下的半圓保持原樣）
        small = cv2.resize(eye, (max(2, round(eye.shape[1] * thin)), max(2, round(eye.shape[0] * thin))), interpolation=cv2.INTER_AREA)
        mid = small.shape[0] // 2
        extra = eye.shape[0] - small.shape[0]
        slim = np.concatenate([small[:mid], np.repeat(small[mid : mid + 1], extra, axis=0), small[mid:]])
        paste(out_open, slim, cx, cy)
        k = eye.shape[1] * 1.3 / arc.shape[1]
        arc = cv2.resize(arc, (round(arc.shape[1] * k), max(2, round(arc.shape[0] * k))), interpolation=cv2.INTER_AREA)
        paste(out_closed, arc, cx, cy + eye.shape[0] * 0.15)
    return out_open, out_closed


def main():
    folder = Path(sys.argv[1])
    base = cv2.imread(str(folder / "base.png"), cv2.IMREAD_UNCHANGED)
    hat = "--hat" in sys.argv
    sheet = pieces(cv2.imread(str(folder / "parts.png"), cv2.IMREAD_UNCHANGED), 4 if hat else 3)
    body, open_, closed = sheet[0], sheet[-2], sheet[-1]
    layout = {"size": [base.shape[1], base.shape[0]]}
    face_at = next((a.split("=", 1)[1] for a in sys.argv if a.startswith("--face-at=")), None)
    named = ([] if face_at else [("open", open_)]) + ([("hat", sheet[1])] if hat else []) + [("body", body)]
    for name, piece in named:
        h, w = piece.shape[:2]
        if name == "body" and "--fit-body" in sys.argv:
            # API 畫部件圖時身體常跟臉不同比例，而且少了臉跟帽子不好比對：
            # 改用全身圖的外框對齊——寬度撐滿、底部貼齊（適合身體最寬、最低的角色，例如史萊姆）
            ys, xs = np.where(base[:, :, 3] > 20)
            scale = (xs.max() - xs.min() + 1) / w
            layout[name] = {"x": int(xs.min()), "y": int(ys.max() + 1 - round(h * scale)), "w": round(w * scale), "h": round(h * scale), "match": "fit"}
            continue
        score, scale, (x, y) = locate(base, piece)
        layout[name] = {"x": x, "y": y, "w": round(w * scale), "h": round(h * scale), "match": round(score, 3)}
    if face_at:
        # 臉跟全身圖畫得不一樣（例如換了眼睛），比對不到：照身體框的比例放。
        # --face-at=水平,垂直,寬：臉中心在身體框的幾成位置，臉寬是身體寬的幾成；閉眼那片同中心
        fx, fy, fw = map(float, face_at.split(","))
        B = layout["body"]
        scale = fw * B["w"] / open_.shape[1]
        cx, cy = B["x"] + fx * B["w"], B["y"] + fy * B["h"]
        # 閉眼的弧線常畫得比眼睛分得開：縮到跟張眼差不多寬（稍寬一點），眨眼才不會像眼睛往外跳
        closed_scale = open_.shape[1] * scale * 1.1 / closed.shape[1]
        for name, piece, k in (("open", open_, scale), ("closed", closed, closed_scale)):
            w, h = round(piece.shape[1] * k), round(piece.shape[0] * k)
            layout[name] = {"x": round(cx - w / 2), "y": round(cy - h / 2), "w": w, "h": h, "match": "placed"}
        # --eyes=細,開：眼睛寬度乘「細」、兩眼各往外移「開」×臉寬的一半；閉眼弧線跟著擺
        eyes_opt = next((a.split("=", 1)[1] for a in sys.argv if a.startswith("--eyes=")), None)
        if eyes_opt:
            thin, gap = map(float, eyes_opt.split(","))
            grow = scale * (open_.shape[1] * gap + 8) / 2
            open_, closed = adjust_eyes(open_, closed, thin, gap)
            box = layout["open"]
            box.update(x=round(box["x"] - grow), w=round(open_.shape[1] * scale), h=round(open_.shape[0] * scale))
            layout["closed"] = dict(box)
        cv2.imwrite(str(folder / "open.png"), open_)
        cv2.imwrite(str(folder / "closed.png"), closed)
    else:
        layout["closed"] = layout["open"]
        cv2.imwrite(str(folder / "open.png"), open_)
        cv2.imwrite(str(folder / "closed.png"), draw_blink(open_) if "--draw-blink" in sys.argv else blink_patch(open_, closed))
    if hat:
        cv2.imwrite(str(folder / "hat.png"), sheet[1])
    cv2.imwrite(str(folder / "body.png"), body)
    (folder / "layout.js").write_text("window.LAYOUT = " + json.dumps(layout) + ";\n")
    print(json.dumps(layout))


if __name__ == "__main__":
    main()
