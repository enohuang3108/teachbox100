# 每天自動備份資料庫

每天凌晨 3 點多，GitHub Actions（`.github/workflows/db-backup.yml`）把 Neon 資料庫備份、還原一次確認沒壞、加密，再存到 Google Drive 的 `teachbox100-backup` 資料夾。超過 30 天的自動刪掉。失敗時 GitHub 會寄信。

這個 repo 是公開的，執行紀錄誰都看得到：不要在 `backup.sh` 印出資料內容、筆數或連線資訊。備份檔只存到 Google Drive，不要放進 Actions 的 artifact。公開 repo 60 天沒有任何動靜，GitHub 會停掉排程，到 Actions 頁面可以重新打開。

## 第一次設定

在 Mac 的「終端機」跑，先打開 Docker Desktop。不要在 Claude Code 裡用 `!` 跑，金鑰會變成空的。

1. 裝工具：`brew install age rclone`

2. 做一把加密用的鑰匙。私鑰存進 1Password，公鑰放在 `recipient.txt`，可以公開：

   ```sh
   age-keygen 2>/dev/null | op document create - --vault "Uncle Huang" --title "teachbox100 備份鑰匙" --file-name teachbox100-backup.key
   op document get "teachbox100 備份鑰匙" --vault "Uncle Huang" | age-keygen -y > scripts/cloud-backup/recipient.txt
   ```

   **私鑰弄丟，所有備份都打不開。**

3. 讓它能存到你的 Google Drive（只看得到它自己存的檔案，看不到你其他的）：

   1. 到 [Google Cloud](https://console.cloud.google.com/projectcreate) 開一個新專案，例如 `teachbox100-backup`。
   2. 打開 [Google Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com)，按「啟用」。
   3. 到 [Google 驗證平台](https://console.cloud.google.com/auth/overview) 填應用程式名稱與信箱，對象選「外部」；再到「目標對象」按「發布應用程式」。**沒發布的話，授權 7 天就會失效。**
   4. 到 [用戶端](https://console.cloud.google.com/auth/clients) 建立 OAuth 用戶端，類型選「電腦版應用程式」，畫面先留著。
   5. 跑下面這段，貼上剛才的用戶端 ID 與密鑰。瀏覽器會打開，登入後按允許；出現「未經驗證」是正常的，那是你自己的程式：

   ```sh
   cd ~
   read "ID?用戶端 ID：" && read -s "SECRET?用戶端密鑰：" && rclone --config ~/teachbox100-rclone.conf config create gdrive drive client_id="$ID" client_secret="$SECRET" scope=drive.file --no-output
   gh secret set BACKUP_RCLONE_CONF -R enohuang3108/teachbox100 < ~/teachbox100-rclone.conf && rm ~/teachbox100-rclone.conf
   ```

4. 在資料庫開一個只能讀的帳號，連線字串直接存進 GitHub，不會顯示出來：

   ```sh
   DATABASE_URL="op://Uncle Huang/hdkfwp6wmebxvfdz57zotmca3i/password" op run --no-masking -- scripts/cloud-backup/make-reader.sh | gh secret set BACKUP_DATABASE_URL -R enohuang3108/teachbox100
   ```

5. 排程檔要在 `main` 才會生效。推上去之後跑一次看看：

   ```sh
   gh workflow run db-backup.yml -R enohuang3108/teachbox100 && sleep 5 && gh run watch -R enohuang3108/teachbox100
   ```

   成功後，Google Drive 會多一個 `teachbox100-backup` 資料夾，裡面有今天的檔案。

## 要還原時

6 小時內發現的問題，先用 Neon 後台的 Backup & Restore，比較快。

1. 從 Google Drive 下載要的那一天，例如 `2027-01-05-031700.dump.age`。
2. 解開：`scripts/cloud-backup/decrypt.sh ~/Downloads/2027-01-05-031700.dump.age`
3. 在 Neon 建一個**空的**資料庫，把它的連線字串存進 1Password，再跑（不會動到原本的資料庫）：

   ```sh
   DATABASE_URL="op://…新的那筆…" op run -- pnpm -s db:restore ~/teachbox100-backups/2027-01-05-031700.dump
   ```

4. 看過筆數沒問題，再把 Vercel 的 `DATABASE_URL` 換成新的，重新部署。`DATA_KEY` 要跟以前同一把，不然題庫與名單讀不出來。
5. 對新的資料庫重跑一次「第一次設定」的第 4 步，之後的備份才會備到它。

每半年照第 1–3 步練習一次。
