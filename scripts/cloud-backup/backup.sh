#!/usr/bin/env bash
# 備份 → 還原一次確認沒壞 → 加密 → 上傳 Google Drive → 刪掉超過 30 天的。哪一步失敗就停，舊備份不會動。
# 執行紀錄是公開的：不要印資料內容、筆數、連線資訊。
set -euo pipefail
cd "$(dirname "$0")"
: "${DATABASE_URL:?缺 DATABASE_URL}" "${RCLONE_CONF:?缺 RCLONE_CONF}"
export RCLONE_CONF
# 連不上時的錯誤訊息會帶主機名稱，先叫 GitHub 遮掉
if [[ -n "${GITHUB_ACTIONS:-}" && "$DATABASE_URL" =~ ://([^:]+):([^@]+)@([^:/?]+) ]]; then
  printf '::add-mask::%s\n' "${BASH_REMATCH[2]}" "${BASH_REMATCH[3]}" "${BASH_REMATCH[3]/-pooler./.}"
fi

KEEP_DAYS=30 # 跟網站的隱私權說明一致，改了兩邊一起改
FOLDER=gdrive:teachbox100-backup
RCLONE=rclone/rclone:1.76.1
CHECK="backup-check-$$"
[[ "$(cat recipient.txt 2>/dev/null)" == age1* ]] || { echo "recipient.txt 還沒放加密用的公鑰，見 docs/backup.md 第 2 步"; exit 1; }

umask 077
tmp=$(mktemp -d)
trap 'docker rm -f "$CHECK" >/dev/null 2>&1 || true; rm -rf "$tmp"' EXIT

# 連線池（-pooler）不能用來備份，換成直接連線
export TARGET="${DATABASE_URL/-pooler./.}"
pg() { docker run --rm -i -e TARGET "postgres:$1" sh -c "$2"; }
rclone() { docker run --rm -i -e RCLONE_CONF --entrypoint sh "$RCLONE" -c 'umask 077; printf "%s\n" "$RCLONE_CONF" > /tmp/r.conf; exec rclone --config /tmp/r.conf "$@"' sh "$@"; }
COUNT="select format('select %L, count(*) from public.%I', tablename, tablename) from pg_tables where schemaname = 'public' order by tablename \\gexec"

docker pull -q postgres:18 >/dev/null
version=$(pg 18 'psql "$TARGET" -Atqc "show server_version_num"' < /dev/null)
major=$((version / 10000))
echo "資料庫是 Postgres $major"
docker pull -q "postgres:$major" >/dev/null
docker pull -q "$RCLONE" >/dev/null
echo "$COUNT" | pg "$major" 'psql "$TARGET" -v ON_ERROR_STOP=1 -Atq -F " "' > "$tmp/before"

# 登入中的紀錄不備份：拿到檔案的人不能冒用，還原後老師重新登入就好
pg "$major" 'pg_dump --format=custom --schema=public --no-owner --no-privileges --exclude-table-data=public.session --exclude-table-data=public.verification --dbname="$TARGET"' < /dev/null > "$tmp/db.dump"

echo "還原一次，確認備份沒壞"
docker run -d --rm --name "$CHECK" --network none --tmpfs /check -e PGDATA=/check/data -e POSTGRES_HOST_AUTH_METHOD=trust "postgres:$major" >/dev/null
# 第一次啟動會先用 socket 開一次再重開；走 TCP 才是真的好了
for i in $(seq 60); do
  docker exec "$CHECK" pg_isready -q -h 127.0.0.1 -U postgres && break
  [[ $i == 60 ]] && { echo "臨時的資料庫開不起來"; exit 1; }
  sleep 0.5
done
docker exec "$CHECK" psql -U postgres -qc "drop schema public"
docker exec -i "$CHECK" pg_restore --no-owner --no-privileges --exit-on-error --single-transaction -U postgres -d postgres < "$tmp/db.dump" 2> /dev/null ||
  { echo "備份檔還原不回來。錯誤可能帶到資料內容，這裡不印；在自己的電腦跑 pnpm db:backup 看原因"; exit 1; }
echo "$COUNT" | docker exec -i "$CHECK" psql -U postgres -v ON_ERROR_STOP=1 -Atq -F " " > "$tmp/after"
# 筆數可能差一點（備份途中老師還在存），整張不見或變空才算壞
awk 'FILENAME == ARGV[1] { got[$1] = $2; seen[$1] = 1; next }
  { total += $2; if (!seen[$1] || ($2 > 0 && got[$1] == 0 && $1 != "session" && $1 != "verification")) { print "備份裡少了 " $1; bad = 1 } }
  END { if (!total) { print "資料庫是空的"; bad = 1 } exit bad }' "$tmp/after" "$tmp/before"

# CST-8 就是臺灣時間，不靠系統有沒有裝時區資料
name="$(TZ=CST-8 date +%Y-%m-%d-%H%M%S).dump.age"
age -R recipient.txt -o "$tmp/$name" "$tmp/db.dump"
size=$(wc -c < "$tmp/$name" | tr -d ' ')
echo "上傳 $name"
rclone rcat --size "$size" "$FOLDER/$name" < "$tmp/$name"
[[ "$(rclone cat "$FOLDER/$name" < /dev/null | sha256sum)" == "$(sha256sum < "$tmp/$name")" ]] || { echo "上傳的檔案跟原本的不一樣"; exit 1; }

# 看檔名的日期，只刪這支程式存的；不進垃圾桶，不然還會多留 30 天
oldest=$(TZ=CST-8 date -d "$KEEP_DAYS days ago" +%Y-%m-%d)
rclone lsf --files-only "$FOLDER" < /dev/null > "$tmp/list"
while read -r file; do
  [[ "$file" =~ ^([0-9]{4}-[0-9]{2}-[0-9]{2})-[0-9]{6}\.dump\.age$ ]] || continue
  [[ "${BASH_REMATCH[1]}" > "$oldest" ]] && continue
  echo "刪掉舊的 $file"
  rclone deletefile --drive-use-trash=false "$FOLDER/$file" < /dev/null
done < "$tmp/list"
echo "完成"
