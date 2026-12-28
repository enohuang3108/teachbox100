# 大富翁實體骰子

產生資產：

```sh
blender --background --factory-startup --threads 1 --python design/monopoly/create_dice.py
```

- `monopoly-dice.blend`：可編輯模型與剛體場景。
- `public/3d_model/monopoly-die.glb`：唯一的六面模型，對面合計為 7。
- `public/3d_model/monopoly-dice-throws.json`：60fps 的剛體軌跡，一顆 8 種、兩顆 10 種丟法，附第一下落地的時間。重烘：在暫存資料夾 `npm i @dimforge/rapier3d-compat@0.21.0`，再跑 `node design/monopoly/throw-dice.mjs <那個資料夾>`（約 30 秒，種子固定）。改檔案內容時換檔名，service worker 會快取。
- 遊戲隨機點數仍由原有規則產生。拋出前旋轉編號模型，使目標面對齊軌跡最後朝上的實體面；整段播放不改貼圖、不換面、不修改途中旋轉。
- 網頁播放軌跡（`lib/monopoly/dice-throw.ts`），從骰子躺著的地方拋起，不連續兩次同一種丟法；第一下落地才響擲骰聲（`dice-land.mp3`，是 `dice.mp3` 裁掉開頭 0.27 秒空白）。動畫完成後才走棋或揭曉卡片結果。降低動態效果偏好直接顯示落定姿態；WebGL／資產載入失敗顯示對應骰面並繼續流程。

自動驗證：`pnpm test lib/monopoly`。實際物理與投影驗收範圍見 `docs/testing.md`。
