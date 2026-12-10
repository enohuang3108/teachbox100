# 打怪闖關的皮影偶怪物

圖用 API 生，動作交給程式。每隻怪物一個資料夾，裡面放：

- `base.txt`：全身圖的 prompt。
- `parts.txt`：部件圖的 prompt。由左到右是身體、（有帽子時）帽子、張眼的頭或臉、閉眼的頭或臉。
- `base.webp`、`parts.webp`：這次實際生出來、遊戲在用的那兩張（API 每次生的都不一樣，留著才能從同一張重切）。

遊戲讀的零件在 `public/images/quest/<角色>/`，位置與動作在 `lib/quest/puppet.ts`（`LAYOUTS` 抄 build.py 印出的 layout）。

## 做新的角色

1. 開 `scripts/quest-art/<新角色>/`，抄史萊姆的 `base.txt`、`parts.txt` 改外型描述。畫風靠「參考圖」統一：全身圖一律帶 `orc/base.webp` 當 `--ref`，prompt 裡寫明「照參考圖的畫風、不要畫獸人本身」。
2. 照下面「重建一隻」跑 1–3 步（都用最低畫質），開 rig.html 看。
3. 臉跟全身圖畫得不一樣（換眼睛）就用 `--face-at`；眼睛粗細、間距用 `--eyes`；頭上戴東西就在部件圖多畫一片帽子並加 `--hat`。
4. 不要用程式擦圖上的東西（氣泡、眉毛）：會留痕跡。要拿掉就寫進 `parts.txt` 讓 API 重畫。
5. 零件轉成 webp 放 `public/images/quest/<角色>/`，layout 抄進 `lib/quest/puppet.ts` 的 `LAYOUTS`，在 `MOTION` 加一組待命幅度。

## 重建一隻

全部用最低畫質就夠了（`/api-image` 預設就是最低畫質）。

```bash
S=~/.claude/skills/api-image/scripts/gen.py
OUT=/path/to/work/slime   # 工作資料夾，不放進 repo

# 1. 全身圖。史萊姆拿獸人的全身圖當畫風參考，獸人不用參考圖
python3 $S -f scripts/quest-art/slime/base.txt --ref scripts/quest-art/orc/base.webp -o $OUT/base --transparent

# 2. 部件圖：拿剛生的全身圖當參考
python3 $S -f scripts/quest-art/slime/parts.txt --ref $OUT/base.png -o $OUT/parts --transparent --size 1536x1024

# 3. 切零件、算位置，輸出 body/open/closed(/hat).png 與 layout.js
python3 scripts/quest-art/build.py $OUT --hat --fit-body --face-at=0.7,0.48,0.15 --eyes=0.72,0.3   # 史萊姆
python3 scripts/quest-art/build.py $OUT                                 # 獸人

# 不想重生、只要從留下的圖重切：
#   python3 -c "from PIL import Image; [Image.open(f'scripts/quest-art/slime/{n}.webp').save(f'$OUT/{n}.png') for n in ('base','parts')]"

# 4. 看待命動作與擊飛（單隻）
cp scripts/quest-art/rig.html scripts/quest-art/rig.js $OUT/ && open "$OUT/rig.html"
```

兩隻並排預覽：在一個資料夾放 `preview.html`、`rig.js`，旁邊放 `orc/`、`slime/` 兩個輸出資料夾，打開 `preview.html`。點角色或按鈕擊飛，空白鍵兩隻一起飛。

動作都寫在 `rig.js`：`MOTION` 是待命的幅度（史萊姆調成跟獸人差不多），`knockPose` 是擊飛的時間軸（縮一下 → 轉著飛進遠方 → 停一下 → 從原地長回來），帽子會被打掉、自己飛得更高。

## 每隻用的選項

| 怪物 | build.py 選項 | 原因 |
|---|---|---|
| 獸人 `orc/` | 不加 | 頭與身體用影像比對就對得準；閉眼那片 API 畫得好，只貼眼睛那一塊 |
| 史萊姆 `slime/` | `--hat --fit-body --face-at=0.7,0.48,0.15 --eyes=0.72,0.3` | 鍋子另外一片，身體壓扁時鍋子不變形；API 畫身體的比例跟臉不同，改用全身圖外框對齊；部件圖的眼睛（膠囊形、無反光、無嘴巴）跟全身圖不一樣、比對不到，照身體框的比例放；生出來的眼睛偏粗、偏近，用 `--eyes=細,開` 調（寬度乘 0.72、兩眼各往外拉臉寬的 15%） |

史萊姆的全身圖（`base.txt`）只用來定身體形狀與畫風：氣泡、眉毛、嘴巴都在部件圖（`parts.txt`）裡拿掉，不要用程式擦，擦過會留痕跡。

API 畫的閉眼如果少一隻或歪掉，加 `--draw-blink` 改由程式擦掉眼睛、畫閉眼弧線（有眉毛、沒眉毛的臉都可以）。

## 看到這些就重生一次

- 部件圖零件互相黏在一起，或多出文字標籤。
- `build.py` 印出的 `match` 低於 0.9，代表零件位置可能沒對準，要開 rig.html 確認。
  臉單獨一片（透明底上只有五官）時分數本來就低，大約 0.7，只要畫面上的位置對就沒問題。
