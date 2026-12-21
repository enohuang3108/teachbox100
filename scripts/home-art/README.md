# 首頁開場那角浮島（home-plinth.glb）

構圖、軌道、骰子與開場鏡頭（HeroCamera）由 codex（gpt-6.3-astra）用 Blender 做；
地面、城堡、火車、山洞在 three.js 裡換成浮島原本的積木零件（`components/home/islands/models.js` 的 `plinth`）。

- `plinth.py`：Blender 腳本，一次建模、匯出 `public/3d_model/home-plinth.glb`、渲染預覽到 `preview/`（不進版控）
  `blender -b --factory-startup -P scripts/home-art/plinth.py`
- `concept.png`：codex 用生圖畫的目標構圖（第二輪）
- `prompts/`：三輪給 codex 的 brief，依序 resume 同一個 session

codex 的 sandbox 裡跑不了 Blender（啟動就崩潰），所以是 codex 寫腳本、我們在外面跑，再把渲染圖回給它。
改完 glb 要重產靜態圖：`node scripts/home-stills.mjs http://localhost:<port>`。
