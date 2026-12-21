# 打怪闖關的怪物模型

遊戲讀 `public/3d_model/quest/<key>.glb`（key 見 `components/quest/foes.ts`）。造型規則與給 codex 的說明在 `brief.md`。

## 怎麼做出來的

1. codex（`gpt-6.3-astra`）照 `brief.md` 先生一張概念圖，再替每隻寫一支 Blender 腳本。參考圖（使用者給的石像、山豬，與 Pinterest 參考牆）是別人的作品，只借語彙，不放進 repo。
2. 外面跑 Blender 5.2（codex 的 sandbox 裡 Blender 會崩）：

```bash
blender -b --factory-startup -P mushroom.py -- out/mushroom.glb out/mushroom.png
```

3. 收尾減面、維持平滑再匯出（小怪 5000 面、石像巨人 12000 面）：

```bash
blender -b --factory-startup -P finish.py -- out/mushroom.glb ../../../public/3d_model/quest/mushroom.glb 5000
```

改造型就改腳本、重跑 2、3 步；渲染圖丟回給 codex 對照概念圖修。

## 遊戲怎麼用模型

- 材質照 Base Color 換成接近平塗的材質；名字是 `glow` 的保持發光（石頭類的眼睛、胸口核心）。
- 物件照名字動：`wing_L`／`wing_R` 會拍，石像巨人的 `arm_R` 會舉拳砸地、`plate` 在護盾破掉時掉下來、`core` 過關時升空炸開。
