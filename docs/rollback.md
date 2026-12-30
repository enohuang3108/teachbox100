# 新版上線後要退回舊版

適用：2026-12-30 之後的版本（題庫有「只有自己／有連結的人／公開」）退回更早的版本。

舊版不認得「有連結的人」，也不知道有「先不要給別人看」的題庫。直接退回去，**作者還沒公開的草稿會馬上被看到**。順序不能反過來。

1. 先備份：

   ```sh
   op run --env-file .env.op -- pnpm -s db:backup
   ```

2. 到 Neon 的 SQL Editor 跑這一行，把這兩種題庫先關掉：

   ```sql
   update bank_shares set open = false, choice = 'private' where published is not null or choice = 'link';
   ```

   代價：這些題庫的連結與代碼會停用，已經加入的人留著最後一版。老師之後要自己重新打開。

3. 由使用者在 Vercel 後台的 Deployments 找到要退回的那一版，換成正式版。
4. 打開 `/my/shared` 與一條課程連結，確認正常。快取最久一小時內會換掉。

資料庫的更新檔（`db/migrations`）不用退，舊版用不到新的欄位。課程的分享連結不受影響。
