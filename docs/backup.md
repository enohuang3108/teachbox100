# 資料庫備份與還原

老師的帳號、題庫、名單、課程、分享連結與贊助名單都在 Neon。出事時照這份做。

## 有哪些備份

| 備份 | 怎麼來 | 留多久 | 什麼時候用 |
|---|---|---|---|
| Neon 內建還原 | 一直開著 | 免費方案 6 小時 | 剛出錯，馬上發現 |
| Google Drive 的 `teachbox100-backup` | GitHub Actions 每天凌晨 3 點多自動跑 | 30 天，自動刪 | 超過 6 小時才發現，或 Neon 出事 |
| `~/teachbox100-backups` | 自己跑 `pnpm db:backup` | 30 天，下次備份時刪 | 改資料庫、上正式站之前先存一份 |
| Neon 手動快照 | 後台自己按，免費方案只能 1 份 | 不會自動刪，30 天內要自己換掉 | 大改之前 |

- **30 天是隱私權說明寫的**（`app/privacy/page.tsx`）。要改，`backup.sh`、`db-backup.mjs` 的 `KEEP_DAYS` 與隱私權說明一起改。
- **不備份**：登入中的紀錄（還原後老師重新登入）；Redis 裡的次數限制、快取與還沒付款的贊助訂單（到期自己刪）。
- **兩把鑰匙不在備份裡，弄丟就救不回來**：`teachbox100 備份鑰匙`（解開 Drive 的檔案）、`DATA_KEY`（解開題庫、名單、課程與分享連結）。都在 1Password。

## 跑指令之前

指令都在 Mac 的「終端機」跑，先打開 Docker Desktop。不要在 Claude Code 裡用 `!` 跑，金鑰會變成空的。

這個 repo 是公開的，1Password 的位置放在根目錄的 `.env.op`（不進 git），沒有的話建一個：

```sh
DATABASE_URL="op://保險庫/項目/password"
DATA_KEY="op://保險庫/項目/password"
```

## 還原演練

上正式站前、換鑰匙後，和每半年做一次，約 5 分鐘。全部在自己電腦的臨時資料庫做，不碰正式資料庫。

1. 到 Google Drive 的 `teachbox100-backup`，下載最新的 `.dump.age`。
2. 跑：

   ```sh
   cd ~/side_project/teachbox100 && op run --env-file .env.op -- pnpm -s db:drill
   ```

   它會解密、還原、數每張表幾筆、確認每一份題庫、名單、課程與分享連結都解得開，再試跑還沒套用的 migration；最後把臨時資料庫與解開的檔案刪掉。
3. 看到「演練成功」後，刪掉下載的檔案，把結果記在下面。

### 演練紀錄

| 日期 | 備份檔 | 結果 |
|---|---|---|
| 2026-12-30 | `2026-12-30-084545.dump.age` | 成功，8 秒。題庫、名單、課程與分享連結全部解得開；`0011_sponsors.sql` 在正式資料的備份上跑得過 |

## 真的要還原時

1. **6 小時內發現**：用 Neon 後台的 Backup & Restore 回到出錯前，不用往下做。
2. 從 Google Drive 下載出錯前那一天，解開：

   ```sh
   scripts/cloud-backup/decrypt.sh ~/Downloads/2027-01-05-031700.dump.age
   ```

3. 在 Neon 建一個**空的**資料庫，連線字串存進 1Password，把 `.env.op` 的 `DATABASE_URL` 換成它，再跑（已經有資料的資料庫會被擋下來，不會蓋掉）：

   ```sh
   op run --env-file .env.op -- pnpm -s db:restore ~/teachbox100-backups/2027-01-05-031700.dump
   op run --env-file .env.op -- pnpm -s db:migrate
   ```

4. 筆數看起來對，再把 Vercel 的 `DATABASE_URL` 換成新的，重新部署。`DATA_KEY` 不能換。
5. 打開網站，登入，看題庫與名單在不在，開一條舊的分享連結。
6. 重跑「第一次設定」第 4 步，之後才會備份新的資料庫。
7. 刪掉 `~/teachbox100-backups` 裡解開的檔案，裡面有老師的信箱。

## 平常

- **自動備份失敗**：GitHub 會寄信。看 [Actions](https://github.com/enohuang3108/teachbox100/actions/workflows/db-backup.yml) 紀錄的最後一行。Google 授權失效，重做「第一次設定」第 3 步的第 5 點；連不上資料庫，重跑第 4 步。
- **排程停了**：公開 repo 60 天沒有任何動靜，GitHub 會停掉排程，到 Actions 頁面重新打開。
- **自己備份一份**：`op run --env-file .env.op -- pnpm -s db:backup`
- **馬上跑一次自動備份**：`gh workflow run db-backup.yml`

## 自動備份怎麼做的

`.github/workflows/db-backup.yml` 跑 `scripts/cloud-backup/backup.sh`：用只能讀的帳號備份 → 還原一次確認沒壞 → 用 `recipient.txt` 的公鑰加密 → 上傳、讀回來核對 → 刪掉超過 30 天的。哪一步失敗就停，舊備份不會動。

- 排程只看 `main` 上的檔案，改了要上 `main` 才生效。
- 執行紀錄是公開的：不要在 `backup.sh` 印出資料內容、筆數或連線資訊，備份檔也不要放進 Actions 的 artifact。
- 公鑰是 age 的新格式（`age1pq` 開頭），Ubuntu 內建的 age 讀不了，所以排程自己裝新版。

## 第一次設定

2026-12-30 做完了。換電腦不用重做；換 Google 帳號、換鑰匙或授權失效才要。

1. 裝工具：`brew install age rclone`

2. 做加密用的鑰匙。私鑰存進 1Password，公鑰放在 repo，可以公開：

   ```sh
   age-keygen 2>/dev/null | op document create - --vault "保險庫" --title "teachbox100 備份鑰匙" --file-name teachbox100-backup.key
   op document get "teachbox100 備份鑰匙" | age-keygen -y > scripts/cloud-backup/recipient.txt
   ```

   換鑰匙時，舊的私鑰先改名，留到舊備份都過期（30 天）再刪。

3. 讓它能存到 Google Drive。權限只到它自己存的檔案，看不到其他的：

   1. 用 Google Cloud 的 `teachbox100` 專案（跟老師登入同一個），啟用 [Google Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com)。
   2. [品牌](https://console.cloud.google.com/auth/branding)：首頁 `https://teachbox100.com`、隱私權 `https://teachbox100.com/privacy`、授權網域 `teachbox100.com`。標誌留空，上傳就要送審。
   3. [目標對象](https://console.cloud.google.com/auth/audience)：選「外部」，按「發布應用程式」。還在「測試中」的話，授權 7 天就失效。
   4. [用戶端](https://console.cloud.google.com/auth/clients)：另外建一個「電腦版應用程式」，名稱 `資料庫備份`。不要用 `TeachBox100 Web` 與 `TeachBox100 Local`，那是老師登入用的。
   5. 貼上用戶端 ID 與密鑰，瀏覽器打開後選要存備份的帳號、按允許。出現「尚未驗證」按「進階」→「前往」：

   ```sh
   read "ID?用戶端 ID：" && read -s "SECRET?用戶端密鑰：" && rclone --config ~/teachbox100-rclone.conf config create gdrive drive client_id="$ID" client_secret="$SECRET" scope=drive.file --no-output
   gh secret set BACKUP_RCLONE_CONF -R enohuang3108/teachbox100 < ~/teachbox100-rclone.conf && rm ~/teachbox100-rclone.conf
   ```

4. 在資料庫開只能讀的帳號 `backup_reader`，連線字串直接存進 GitHub，畫面上不會顯示。它看不到登入中的紀錄；重跑會換新密碼：

   ```sh
   op run --no-masking --env-file .env.op -- scripts/cloud-backup/make-reader.sh | gh secret set BACKUP_DATABASE_URL -R enohuang3108/teachbox100
   ```

   有 `ERROR` 的話，存進去的是空的，修好再跑一次。

5. 排程檔上 `main` 之後跑一次：

   ```sh
   gh workflow run db-backup.yml -R enohuang3108/teachbox100 && sleep 5 && gh run watch -R enohuang3108/teachbox100
   ```
