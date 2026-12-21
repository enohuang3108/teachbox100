# 給 codex 的每一輪

模型：`gpt-6.3-astra`，用 ChatGPT.app 內附的 codex（`/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex`）。
工作資料夾放 `brief.md`、參考圖；codex 只寫腳本，Blender 在外面跑。

```bash
codex exec -m gpt-6.3-astra --sandbox workspace-write --skip-git-repo-check -C <資料夾> "<prompt>" -i <圖> -i <圖> < /dev/null
# 接著修同一個 session：--sandbox 要寫在 resume 前面，不然是唯讀
codex exec -m gpt-6.3-astra --sandbox workspace-write --skip-git-repo-check -C <資料夾> resume <session id> "<prompt>" -i <圖> < /dev/null
```

1. **概念圖＋六支腳本**（附使用者給的石像、山豬參考圖）：讀 brief.md，先生概念設定圖（`concept.webp` 是那一張），再照圖替六隻各寫一支 Blender 5.2 腳本。
2. **平滑表面**：三色平塗照法線分色，切面會碎成色塊 —— 曲面一律高段數＋Subdivision＋shade smooth，硬邊只留給石塊。蘑菇照概念圖重做（寬扁下垂的菌傘、平貼的大斑點）。
3. **眼睛與首頁語彙**（使用者：「眼睛不要水汪汪」「參考首頁的羊、鴨子」「去參考 pinterest」）：眼睛改小實心圓點、沒有反光；造型照 `home-sheep-duck.webp` 的圓鈍身體、小深色臉、細短腳、平塗、細節少。
4. **石頭類的發光眼**：石精與石像巨人的招牌是深色凹槽裡兩顆金黃色發光扁圓眼（材質 `glow`），不算水汪汪；Subdivision 降成 1 級。

每輪之後跑 `finish.py` 減面（小怪 5000、石像巨人 12000），放進遊戲截圖對照。
